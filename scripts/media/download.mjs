#!/usr/bin/env node
/**
 * 작품별 고화질 이미지를 로컬 보관함(기본 ~/Documents/Archive/Database/Fanatic-Museum/<slug>/)에 내려받습니다.
 * 위치는 FANATIC_MEDIA_DIR 환경 변수로 바꿀 수 있습니다.
 *
 * - 전체 용량 한도(기본 200GB)를 넘기지 않습니다.
 * - 작품을 돌아가며 한 페이지씩 받아서, 큰 작품이 용량을 독차지하지 않게 합니다.
 * - 일반 등급만 받고, 선정적 태그와 저해상도 이미지는 거릅니다.
 * - 이미지마다 출처를 manifest.jsonl에 남깁니다.
 * - 중간에 멈춰도 다시 실행하면 이어서 받습니다.
 * - 받은 목록과 진행 기록은 보관함 밖(record-dir.mjs)에 두어, 보관함을 옮겨도 다시 받지 않습니다.
 * - 받은 목록이 갑자기 사라졌으면 받지 않고 멈춥니다. 일부러 비웠으면 --accept-ledger로 한 번 실행합니다.
 *
 * 받은 이미지는 저작권자에게 권리가 있으므로 개인 보관용입니다. 저장소와 배포본에는 넣지 않습니다.
 *
 * 사용: node scripts/media/download.mjs [--limit-gb 200] [--only fate,saekano] [--dry-run] [--accept-ledger]
 */
import {
  constants,
  createReadStream,
  createWriteStream,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import {
  mkdir,
  readFile,
  readdir,
  writeFile,
  appendFile,
  copyFile,
  stat,
  rename,
  rm,
  statfs,
} from 'node:fs/promises';
import { homedir, uptime } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { notify } from './alert.mjs';
import {
  appendLedger as appendLedgerFile,
  lostLedgers,
  readLedger,
  shouldRescan,
} from './ledger.mjs';
import { linkExisting } from './link-existing.mjs';
import { RECORD_DIR as RECORD } from './record-dir.mjs';
import { MIN_FREE_BYTES, parseSetting, waitForFreeSpace } from './disk-space.mjs';
import { WALLHAVEN_PAGES, wallhavenItems, wallhavenUrl } from './wallhaven.mjs';
import {
  OFFLINE_ALERT_MS,
  RESTART_QUIET_MS,
  describeRestart,
  formatGap,
  restartReason,
  shouldAnnounceRestart,
  sleptFor,
} from './run-state.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MEDIA =
  process.env.FANATIC_MEDIA_DIR ??
  join(homedir(), 'Documents', 'Archive', 'Database', 'Fanatic-Museum');
const STATE_FILE = join(RECORD, '.download-state.json');
// 멈춤·다시 시작 알림용 실행 기록과, 등록 스크립트(install·pause·uninstall)가 남기는 수동 정지 표시
const RUN_FILE = join(RECORD, '.download-run.json');
const STOP_REQUEST_FILE = join(RECORD, '.download-stop-requested');
// 모음마다 받은 목록이 몇 줄이었는지. 한쪽 폴더가 통째로 사라져도 알 수 있게 두 곳에 적습니다.
const COUNT_FILES = [RECORD, MEDIA].map((dir) => join(dir, '.ledger-counts.json'));
// 드라이런 기록은 실제 다운로드 로그(진행 알림이 읽는 파일)와 나눠 씁니다.
const LOG_FILE = join(
  MEDIA,
  process.argv.includes('--dry-run') ? 'download.dry-run.log' : 'download.log',
);
const UA = 'FanaticMuseumArchiver/1.0 (personal archive)';
// 일부 쇼핑몰은 일반 브라우저 이름으로만 응답합니다.
const BROWSER_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';

const args = process.argv.slice(2);
const argValue = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const LIMIT_BYTES = Number(argValue('--limit-gb') ?? 200) * 1000 ** 3;
const ONLY = argValue('--only')?.split(',');
const DRY_RUN = args.includes('--dry-run');
const ACCEPT_LEDGER = args.includes('--accept-ledger');

const PAGE_SIZE = 40;
// 해상도·점수 하한 없이 되도록 모두 받습니다(점수 높은 순서로 받고, 전체 용량 한도로 멈춥니다).
const MIN_LONG_EDGE = 0;
const MIN_SCORE = 0;
const REQUEST_GAP_MS = 1100;
const FILE_CONCURRENCY = 4;
const BLOCKED_TAGS = new Set([
  'animated',
  'animated_gif',
  'loli',
  'shota',
  'nude',
  'naked',
  'nipples',
  'underwear',
  'panties',
  'pantsu',
  'pantyshot',
  'upskirt',
  'bra',
  'lingerie',
  'bikini',
  'swimsuit',
  'cleavage',
  'breasts',
  'large_breasts',
  'ass',
  'bondage',
  'bdsm',
  'blood',
  'guro',
  'violence',
  'see_through',
  'wet_clothes',
  'bathing',
  'onsen',
  'naked_towel',
  'cameltoe',
  'erect_nipples',
  'no_bra',
  'bottomless',
  'topless',
  'thong',
  'garter_belt',
]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();
async function log(message) {
  const line = `[${now()}] ${message}`;
  console.log(line);
  await appendFile(LOG_FILE, line + '\n');
}

/** 실행 기록(run-state.mjs 참고). 드라이런에서는 쓰지 않습니다. */
let run = null;
function saveRun() {
  if (!run || DRY_RUN) return;
  try {
    // 쓰는 도중 멈춰도 기록이 깨지지 않게 임시 파일에 쓴 뒤 이름을 바꿉니다.
    writeFileSync(`${RUN_FILE}.tmp`, JSON.stringify(run));
    renameSync(`${RUN_FILE}.tmp`, RUN_FILE);
  } catch {
    // 보관함에 쓸 수 없으면 다음 저장 때 다시 씁니다.
  }
}

/** 다운로드를 멈출 때 이유를 기록하고 알립니다. 오류 알림은 10분에 한 번만 보냅니다(1분마다 다시 시작해도). */
function markStopped(ended, alert, detail = '') {
  if (!run || DRY_RUN) return;
  const now = Date.now();
  run = { ...run, ended, detail, beatAt: now };
  const quiet = ended === 'error' && now - (run.errorNotifiedAt ?? 0) < RESTART_QUIET_MS;
  if (ended === 'error' && !quiet) run.errorNotifiedAt = now;
  saveRun();
  if (alert && !quiet) notify(MEDIA, alert);
}

/** 이번 실행을 시작한 이유와 알림 여부(용량을 계산한 뒤 알림에 씁니다). */
let startInfo = null;

/**
 * 실행 기록을 가장 먼저 시작합니다. 시작 준비 중에 오류가 나도 '오류로 멈춤'을 기록하고 알릴 수 있게 합니다.
 * 다시 시작한 이유(재부팅, 오류, 다시 등록·잠시 멈춤 뒤 다시 켬, 종료 신호, 강제 종료)를 정하고,
 * 30초마다 생존 시각을 남기면서 타이머가 크게 늦으면 잠자기에서 깬 것으로 알립니다.
 */
async function beginRun() {
  if (DRY_RUN) return;
  const now = Date.now();
  const prev = await loadJson(RUN_FILE, null);
  let stopRequestedAt = 0;
  try {
    stopRequestedAt = Number(await readFile(STOP_REQUEST_FILE, 'utf8')) * 1000 || 0;
    await rm(STOP_REQUEST_FILE, { force: true });
  } catch {
    // 수동 정지 표시가 없습니다.
  }
  const reason = restartReason(prev, { now, bootAt: now - uptime() * 1000, stopRequestedAt });
  const announce = shouldAnnounceRestart(prev, now, reason.kind);
  run = {
    pid: process.pid,
    startedAt: now,
    beatAt: now,
    ended: null,
    detail: '',
    restartNotifiedAt: announce ? now : (prev?.restartNotifiedAt ?? 0),
    errorNotifiedAt: prev?.errorNotifiedAt ?? 0,
  };
  saveRun();
  startInfo = { reason, announce };

  let lastTick = now;
  setInterval(() => {
    const tick = Date.now();
    const slept = sleptFor(lastTick, tick);
    lastTick = tick;
    run.beatAt = tick;
    saveRun();
    if (slept) {
      const body = `${formatGap(slept)} 멈췄다가 이어 받습니다.`;
      log(`잠자기에서 깨어났습니다: ${body}`).catch(() => {});
      notify(MEDIA, { subtitle: '맥이 잠자기에서 깨어났습니다', body });
    }
  }, 30_000).unref();
}

/** 받은 용량을 계산한 뒤 시작(다시 시작) 이유를 기록하고 알립니다. */
async function announceStart(usedBytes) {
  if (!startInfo) return;
  const message = describeRestart(startInfo.reason, usedBytes / 1e9);
  await log(`${message.subtitle}(${startInfo.reason.kind}). ${message.body}`);
  if (startInfo.announce) notify(MEDIA, message);
}

let lastRequest = 0;
async function politeFetch(url, init = {}) {
  const wait = lastRequest + REQUEST_GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastRequest = Date.now();
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      // 목록·상품 페이지는 작으므로 본문까지 60초 안에 받지 못하면 다시 시도합니다.
      const res = await fetch(url, {
        ...init,
        headers: { 'User-Agent': UA, ...init.headers },
        signal: AbortSignal.timeout(60_000),
      });
      if (res.status === 429 || res.status >= 500) {
        await res.body?.cancel();
        throw new Error(`HTTP ${res.status}`);
      }
      return res;
    } catch (error) {
      if (attempt === 4) throw error;
      await sleep(5000 * attempt);
    }
  }
}
/** 이미지 파일 요청. 목록 요청 간격과 별개로 재시도만 합니다. */
async function fetchFile(url, extraHeaders = {}) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    // 응답 머리가 2분 안에 오지 않으면 다시 시도합니다. 머리를 받으면 시간 제한을 풀고,
    // 본문은 download()에서 멈춤(60초 무응답)만 검사합니다.
    const headers = new AbortController();
    const timer = setTimeout(() => headers.abort(new Error('2분 동안 응답 없음')), 2 * 60 * 1000);
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': UA, ...extraHeaders },
        signal: headers.signal,
      });
      clearTimeout(timer);
      if (res.status === 429 || res.status >= 500) {
        await res.body?.cancel();
        throw new Error(`HTTP ${res.status}`);
      }
      return res;
    } catch (error) {
      clearTimeout(timer);
      if (attempt === 4) throw error;
      await sleep(5000 * attempt);
    }
  }
}

/** 인터넷 연결 문제로 보이는 오류(서버가 응답한 HTTP 오류는 제외) */
function isNetworkError(error) {
  const text = `${error?.name} ${error?.message} ${error?.cause?.code ?? ''}`;
  return /fetch failed|aborted|terminated|timeout|응답 없음|ENOTFOUND|ECONNRESET|ECONNREFUSED|EAI_AGAIN|ENETUNREACH|ETIMEDOUT|socket/i.test(
    text,
  );
}

/** 인터넷이 다시 연결될 때까지 30초마다 확인하며 기다립니다(잠자기·와이파이 끊김 대비).
 * 한 곳만 막혀도 계속 기다리지 않도록 여러 주소 가운데 하나라도 응답하면 연결된 것으로 봅니다. */
const PROBES = [
  'https://www.gstatic.com/generate_204',
  'https://captive.apple.com/hotspot-detect.html',
  'https://yande.re/',
];
async function isOnline() {
  const results = await Promise.allSettled(
    PROBES.map((url) => fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(10_000) })),
  );
  return results.some((r) => r.status === 'fulfilled' && r.value.status < 500);
}
async function waitForNetwork() {
  let since = 0;
  let alerted = false;
  while (!(await isOnline())) {
    if (!since) {
      since = Date.now();
      await log('인터넷 연결이 끊겨 연결될 때까지 기다립니다.');
    }
    // 잠깐 끊기는 정도는 기록만 남기고, 2분 넘게 끊겼을 때 한 번만 알립니다.
    if (!alerted && !DRY_RUN && Date.now() - since >= OFFLINE_ALERT_MS) {
      alerted = true;
      notify(MEDIA, {
        subtitle: '인터넷 연결이 끊겼습니다',
        body: '연결될 때까지 기다렸다가 이어서 받습니다.',
      });
    }
    await sleep(30_000);
  }
  if (since) {
    await log('인터넷 연결이 돌아와 다시 받습니다.');
    if (alerted) {
      notify(MEDIA, {
        subtitle: '인터넷이 돌아와 다시 받습니다',
        body: `${formatGap(Date.now() - since)} 멈춰 있었습니다.`,
      });
    }
  }
}

/** 세 다운로더 공통 설정 파일. 없거나 읽지 못하면 기본값(20GB)을 씁니다. */
const SHARED_CONF =
  process.env.DOWNLOADERS_CONF ??
  join(homedir(), 'Documents', 'Archive', 'Database', '.tools', 'downloaders.conf');
function minFreeBytes() {
  try {
    return (
      parseSetting(readFileSync(SHARED_CONF, 'utf8'), 'MIN_FREE_GB', MIN_FREE_BYTES / 1e9) * 1e9
    );
  } catch {
    return MIN_FREE_BYTES;
  }
}
const MIN_FREE = minFreeBytes();
/** 맥의 남은 공간이 모자라면 이미지를 받지 않고 비워질 때까지 기다립니다(기준·간격은 disk-space.mjs). */
async function freeBytes() {
  const s = await statfs(MEDIA);
  return s.bavail * s.bsize;
}
function waitForSpaceOnce() {
  return waitForFreeSpace({
    minBytes: MIN_FREE,
    freeBytes,
    sleep,
    onWait: async (free) => {
      await log(
        `디스크 남은 공간 부족(${(free / 1e9).toFixed(1)}GB < ${MIN_FREE / 1e9}GB), 비워질 때까지 기다립니다.`,
      );
      notify(MEDIA, {
        subtitle: '디스크 공간이 부족합니다',
        body: `남은 공간이 ${MIN_FREE / 1e9}GB보다 적어 멈췄습니다. 비우면 자동으로 이어서 받습니다.`,
      });
    },
    onResume: (waited) => log(`디스크 공간을 확보했습니다(${formatGap(waited)} 기다림).`),
  });
}
/** 여러 작업자가 동시에 불러도 기다림·로그·알림은 하나만 두도록 대기를 공유합니다. */
let spaceWait = null;
function waitForSpace() {
  if (DRY_RUN) return Promise.resolve();
  spaceWait ??= waitForSpaceOnce().finally(() => {
    spaceWait = null;
  });
  return spaceWait;
}

async function getJson(url) {
  const res = await politeFetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  const text = await res.text();
  return text.trim() ? JSON.parse(text) : [];
}

/** 출처에 minLongEdge·minScore가 있으면 기본 기준 대신 씁니다(옛 스캔이 많은 작가 등). */
function isAcceptable({ width, height, tags, rating, score, official }, source = {}) {
  if (score !== undefined && score < (source.minScore ?? MIN_SCORE)) return false;
  if (rating && !['s', 'safe', 'general', 'g'].includes(rating)) return false;
  // 공식 스크린샷(Steam)·책 표지는 해상도 기준을 적용하지 않습니다.
  if (!official && Math.max(width, height) < (source.minLongEdge ?? MIN_LONG_EDGE)) return false;
  return !tags.some((t) => BLOCKED_TAGS.has(t));
}

/** Moebooru 게시판(yande.re, Konachan) 한 페이지. 점수 높은 순서, 일반 등급만. */
function moebooru(base, prefix) {
  return async (source, page) => {
    const q = encodeURIComponent(`${source.tags} rating:s order:score`);
    const posts = await getJson(`${base}/post.json?tags=${q}&limit=${PAGE_SIZE}&page=${page}`);
    if (!posts.length) return null;
    return posts.map((p) => ({
      key: `${prefix}-${p.id}`,
      fileUrl: p.file_url?.startsWith('//') ? `https:${p.file_url}` : p.file_url,
      ext: p.file_ext ?? p.file_url?.split('.').pop(),
      size: p.file_size,
      md5: p.md5,
      width: p.width,
      height: p.height,
      rating: p.rating,
      score: p.score,
      tags: p.tags.split(' '),
      page: `${base}/post/show/${p.id}`,
      origin: p.source || null,
      author: p.author || null,
    }));
  };
}

/** 주소의 파일 확장자(jpg, png, gif 등). 알 수 없으면 jpg */
function extensionOf(url) {
  const match = new URL(url).pathname.match(/\.([a-z0-9]{3,4})$/i);
  return match ? match[1].toLowerCase() : 'jpg';
}

/** 출처별로 한 페이지를 받아 공통 형식의 후보 목록으로 바꿉니다. 더 없으면 null. */
const adapters = {
  yandere: moebooru('https://yande.re', 'yandere'),
  // Konachan의 전체 이용가 판. yande.re와 같은 Moebooru 방식이며 배경화면용 고해상도가 많습니다.
  konachan: moebooru('https://konachan.net', 'konachan'),
  async safebooru(source, page) {
    const q = encodeURIComponent(source.tags);
    const posts = await getJson(
      `https://safebooru.org/index.php?page=dapi&s=post&q=index&json=1&tags=${q}&limit=${PAGE_SIZE}&pid=${page - 1}`,
    );
    if (!posts.length) return null;
    return posts.map((p) => ({
      key: `safebooru-${p.id}`,
      md5: p.hash,
      fileUrl: p.file_url,
      ext: p.image.split('.').pop(),
      size: null,
      width: p.width,
      height: p.height,
      rating: p.rating,
      tags: p.tags.trim().split(/\s+/),
      page: `https://safebooru.org/index.php?page=post&s=view&id=${p.id}`,
      origin: p.source || null,
      author: p.owner || null,
    }));
  },
  /** Wallhaven 검색(공식 API, 로그인 없이 전체 이용가만). 주소·응답 변환은 wallhaven.mjs. */
  async wallhaven(source, page) {
    if (page > (source.pages ?? WALLHAVEN_PAGES)) return null;
    const json = await getJson(wallhavenUrl(source, page));
    const items = wallhavenItems(json.data ?? []);
    return items.length ? items : null;
  },
  /**
   * 교보문고 검색 결과의 책 표지(원본 약 1000px 폭). 소설·만화 단행본에 씁니다.
   * source.match(정규식)에 맞는 제목만 받습니다.
   */
  async kyobo(source, page) {
    if (page > (source.pages ?? 3)) return null;
    const url = `https://search.kyobobook.co.kr/search?keyword=${encodeURIComponent(source.query)}&page=${page}`;
    const res = await politeFetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
    const html = await res.text();
    const match = new RegExp(source.match);
    const seen = new Set();
    const items = [];
    for (const [, isbn, rawName] of html.matchAll(/(\d{13})" data-name="([^"]+)"/g)) {
      const name = rawName
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");
      if (seen.has(isbn) || !match.test(name)) continue;
      seen.add(isbn);
      items.push({
        key: `kyobo-${isbn}`,
        fileUrl: `https://contents.kyobobook.co.kr/pdt/${isbn}.jpg`,
        // 원본 경로가 막힌 책은 크기 조정 경로(원본보다 크게 늘리지 않는 1000px)로 받습니다.
        fallbackUrl: `https://contents.kyobobook.co.kr/sih/fit-in/1000x0/pdt/${isbn}.jpg`,
        ext: 'jpg',
        size: null,
        width: 1000,
        height: 1400,
        rating: null,
        official: true,
        tags: [],
        page: `https://search.kyobobook.co.kr/search?keyword=${isbn}`,
        origin: name,
        author: null,
      });
    }
    return items.length ? items : page === 1 ? [] : null;
  },
  /**
   * HobbyLink Japan 상품 사진(피규어·프라모델 등 상품화된 이미지).
   * 검색 결과에서 상품 주소가 source.match(정규식)에 맞는 상품만 골라, 상품 페이지의 사진(정면·상세)을 모두 받습니다.
   * 성인 상품은 검색에서 뺍니다(AdultItem=0).
   */
  async hlj(source, page) {
    if (page > (source.pages ?? 10)) return null;
    const headers = { 'User-Agent': BROWSER_UA };
    const search = `https://www.hlj.com/search/?Word=${encodeURIComponent(source.query)}&AdultItem=0&Page=${page}`;
    const res = await politeFetch(search, { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${search}`);
    const html = await res.text();
    const slugs = [
      ...new Set([...html.matchAll(/href="\/([a-z0-9]+(?:-[a-z0-9]+)+)"/g)].map((m) => m[1])),
    ];
    if (!slugs.length) return null;
    const match = new RegExp(source.match);
    const items = [];
    for (const slug of slugs.filter((s) => match.test(s))) {
      const product = await politeFetch(`https://www.hlj.com/${slug}`, { headers });
      // 없는 상품은 건너뛰고, 일시적인 실패는 이 쪽을 다음에 다시 보도록 실패로 돌려줍니다.
      if (product.status === 404 || product.status === 410) continue;
      if (!product.ok) throw new Error(`HTTP ${product.status} ${slug}`);
      const body = await product.text();
      const name = body.match(/<title>([^<]*)<\/title>/)?.[1]?.trim() ?? slug;
      const images = [
        ...new Set(body.match(/productimages\/[a-z0-9]+\/[a-z0-9]+_\d+\.jpg/g) ?? []),
      ];
      for (const path of images) {
        items.push({
          key: `hlj-${path.split('/').pop().replace('.jpg', '')}`,
          fileUrl: `https://www.hlj.com/${path}`,
          ext: 'jpg',
          size: null,
          width: 0,
          height: 0,
          rating: null,
          official: true,
          tags: [],
          page: `https://www.hlj.com/${slug}`,
          origin: name,
          author: null,
          headers: { 'User-Agent': BROWSER_UA },
        });
      }
    }
    return items;
  },
  /**
   * BoardGameGeek 이미지 갤러리(보드게임 상자·구성물·플레이 사진). 갤러리 한 쪽(50장)씩 받고,
   * 이미지마다 원본 해상도 주소를 다시 물어 받습니다.
   */
  async bgg(source, page) {
    const headers = { 'User-Agent': BROWSER_UA };
    const api = 'https://api.geekdo.com/api';
    const url = `${api}/images?ajax=1&gallery=all&nosession=1&objectid=${source.id}&objecttype=thing&pageid=${page}&showcount=50&size=original&sort=hot`;
    const res = await politeFetch(url, { headers });
    // 실패 응답(HTML 오류 페이지 등)을 JSON으로 읽지 않고, 다음 차례에 다시 시도합니다.
    if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
    const list = await res.json();
    const images = list.images ?? [];
    if (!images.length) return null;
    const items = [];
    for (const image of images) {
      // 원본 주소를 묻습니다. 일시적 실패(429·5xx·네트워크)는 politeFetch가 다시 시도하고,
      // 그래도 실패하면 이 쪽 전체를 다음 차례에 다시 봅니다(1024px로 저장해 원본을 놓치지 않도록).
      // 원본 정보가 아예 없을 때(404 등)만 큰 크기(1024px)로 받습니다.
      let imageUrl = image.imageurl_lg;
      const detailRes = await politeFetch(`${api}/images/${image.imageid}`, { headers });
      if (detailRes.ok) {
        imageUrl = (await detailRes.json()).images?.original?.url ?? imageUrl;
      } else {
        await detailRes.body?.cancel();
        if (detailRes.status !== 404 && detailRes.status !== 410)
          throw new Error(`HTTP ${detailRes.status} 이미지 ${image.imageid}`);
      }
      if (!imageUrl) continue;
      items.push({
        key: `bgg-${image.imageid}`,
        fileUrl: imageUrl,
        ext: extensionOf(imageUrl),
        size: null,
        width: 0,
        height: 0,
        rating: null,
        official: true,
        tags: [],
        page: `https://boardgamegeek.com/image/${image.imageid}`,
        origin: `${source.name ?? source.id}${image.caption ? ` — ${image.caption}` : ''}`,
        author: image.user?.username ?? null,
        headers,
      });
    }
    return items;
  },
  /**
   * pixiv 작가 계정의 공개 작품(로그인 없이 볼 수 있는 전체 연령 작품만). 한 쪽에 20작품씩,
   * 작품마다 등급(xRestrict)과 AI 생성 여부를 확인하고 원본 이미지를 모두 받습니다.
   * 원본 서버(i.pximg.net)는 pixiv에서 온 요청(Referer)만 허용합니다.
   */
  async pixiv(source, page) {
    const headers = { 'User-Agent': BROWSER_UA, Referer: 'https://www.pixiv.net/' };
    const ajax = 'https://www.pixiv.net/ajax';
    const getBody = async (url) => {
      const res = await politeFetch(url, { headers });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
      const json = await res.json();
      if (json.error) throw new Error(`pixiv 오류 ${json.message} ${url}`);
      return json.body;
    };
    let slice;
    if (source.tag) {
      // 작품·작가 태그 검색: 전체 연령(mode=safe)만, 한 쪽 60작품. 큰 태그는 source.pages까지만 봅니다.
      if (page > (source.pages ?? 30)) return null;
      const tag = encodeURIComponent(source.tag);
      const body = await getBody(
        `${ajax}/search/artworks/${tag}?word=${tag}&order=date_d&mode=safe&p=${page}&s_mode=s_tag&type=all`,
      );
      const data = body.illustManga?.data ?? [];
      if (!data.length) return null;
      slice = data.filter((x) => x.id && x.xRestrict === 0 && x.aiType !== 2).map((x) => x.id);
    } else {
      const profile = await getBody(`${ajax}/user/${source.userId}/profile/all`);
      const ids = [...Object.keys(profile.illusts ?? {}), ...Object.keys(profile.manga ?? {})].sort(
        (a, b) => Number(b) - Number(a),
      );
      slice = ids.slice((page - 1) * 20, page * 20);
      if (!slice.length) return null;
    }
    const items = [];
    for (const id of slice) {
      let info;
      try {
        info = await getBody(`${ajax}/illust/${id}`);
      } catch {
        continue; // 로그인해야 보이는 작품(성인 등급 등)은 건너뜁니다.
      }
      if (info.xRestrict !== 0 || info.aiType === 2) continue;
      const pages = await getBody(`${ajax}/illust/${id}/pages`);
      pages.forEach((p, i) => {
        const url = p.urls?.original;
        if (!url) return;
        items.push({
          key: `pixiv-${id}-p${i}`,
          fileUrl: url,
          ext: extensionOf(url),
          size: null,
          width: p.width,
          height: p.height,
          rating: null,
          official: true,
          tags: (info.tags?.tags ?? []).map((t) => t.tag),
          page: `https://www.pixiv.net/artworks/${id}`,
          origin: info.title,
          author: info.userName,
          headers,
        });
      });
    }
    return items;
  },
  /**
   * 네이버 웹툰: 1쪽에서 작품 포스터, 그 뒤로 회차 목록 쪽마다 회차 대표 이미지(썸네일)를 받습니다.
   * 회차 본문 원고는 받지 않습니다.
   */
  async naver(source, page) {
    const base = 'https://comic.naver.com/api/article';
    const headers = { 'User-Agent': 'Mozilla/5.0' };
    const items = [];
    const common = {
      ext: 'jpg',
      size: null,
      width: 0,
      height: 0,
      rating: null,
      official: true,
      tags: [],
      author: null,
      // 네이버 이미지 서버는 웹툰 페이지에서 온 요청만 허용합니다.
      headers: { Referer: 'https://comic.naver.com/' },
    };
    if (page === 1) {
      const res = await politeFetch(`${base}/list/info?titleId=${source.titleId}`, { headers });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const info = await res.json();
      const urls = new Set(
        [info.sharedThumbnailUrl, info.posterThumbnailUrl, info.thumbnailUrl].filter(Boolean),
      );
      [...urls].forEach((url, i) =>
        items.push({
          ...common,
          key: `naver-${source.titleId}-title-${i}`,
          fileUrl: url,
          ext: extensionOf(url),
          page: `https://comic.naver.com/webtoon/list?titleId=${source.titleId}`,
          origin: info.titleName,
        }),
      );
    }
    // 오름차순으로 받아야 받는 도중 새 회차가 올라와도 쪽이 밀리지 않습니다.
    const res = await politeFetch(`${base}/list?titleId=${source.titleId}&page=${page}&sort=ASC`, {
      headers,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const list = await res.json();
    if (page > (list.pageInfo?.totalPages ?? 0) && !items.length) return null;
    for (const article of list.articleList ?? []) {
      if (!article.thumbnailUrl) continue;
      items.push({
        ...common,
        key: `naver-${source.titleId}-ep${article.no}`,
        fileUrl: article.thumbnailUrl,
        ext: extensionOf(article.thumbnailUrl),
        page: `https://comic.naver.com/webtoon/detail?titleId=${source.titleId}&no=${article.no}`,
        origin: article.subtitle ?? null,
      });
    }
    // 썸네일이 없는 쪽이 있어도 마지막 쪽까지는 계속 봅니다.
    return items;
  },
  /** Steam은 게임 하나를 한 페이지로 봅니다. 공식 스크린샷과 배경 이미지입니다. */
  async steam(source, page) {
    const appid = source.appids[page - 1];
    if (appid === undefined) return null;
    const json = await getJson(
      `https://store.steampowered.com/api/appdetails?appids=${appid}&l=korean`,
    );
    const data = json?.[appid]?.data;
    if (!data) return [];
    const items = (data.screenshots ?? []).map((s) => ({
      key: `steam-${appid}-ss-${s.id}`,
      fileUrl: s.path_full.split('?')[0],
      ext: 'jpg',
      size: null,
      width: 1920,
      height: 1080,
      rating: null,
      official: true,
      tags: [],
      page: `https://store.steampowered.com/app/${appid}/`,
      origin: data.name,
      author: (data.publishers ?? []).join(', ') || null,
    }));
    if (data.background_raw) {
      items.push({
        key: `steam-${appid}-background`,
        fileUrl: data.background_raw.split('?')[0],
        ext: 'jpg',
        size: null,
        width: 1920,
        height: 1080,
        rating: null,
        official: true,
        tags: [],
        page: `https://store.steampowered.com/app/${appid}/`,
        origin: data.name,
        author: (data.publishers ?? []).join(', ') || null,
      });
    }
    return items;
  },
};

async function loadJson(file, fallback) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return fallback;
  }
}

async function readManifest(slug) {
  const text = await readFile(join(MEDIA, slug, 'manifest.jsonl'), 'utf8').catch(() => '');
  return text
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));
}

/** 모든 모음에서 받은 적이 있는 그림의 key와 MD5. 원본이 보관함에 없어도 다시 받지 않게 합니다. */
const received = { keys: new Set(), md5s: new Set() };
const remember = ({ key, md5 }) => {
  received.keys.add(key);
  if (md5) received.md5s.add(md5);
};
// 받은 목록(원장)은 기록 폴더의 .ledger/에 둡니다(자세한 내용은 ledger.mjs). 드라이런에서는 쓰지 않습니다.
const appendLedger = async (slug, entries) => {
  entries.forEach(remember);
  if (!DRY_RUN) await appendLedgerFile(RECORD, slug, entries);
};

/** 기록 파일을 씁니다. 쓰는 도중 멈춰도 깨지지 않게 임시 파일에 쓴 뒤 이름을 바꿉니다. */
async function saveRecord(file, data) {
  if (DRY_RUN) return;
  await mkdir(dirname(file), { recursive: true });
  await writeFile(`${file}.tmp`, JSON.stringify(data, null, 2));
  await rename(`${file}.tmp`, file);
}

/** v1.18.5까지 보관함 안에 두던 진행·실행 기록을 처음 한 번 새 자리로 복사합니다. */
async function importOldRecords() {
  if (DRY_RUN) return;
  await mkdir(RECORD, { recursive: true });
  for (const name of ['.download-state.json', '.download-run.json']) {
    await copyFile(join(MEDIA, name), join(RECORD, name), constants.COPYFILE_EXCL).catch(
      (error) => {
        // 옛 기록이 없거나 이미 새 자리에 있으면 할 일이 없습니다.
        if (!['ENOENT', 'EEXIST'].includes(error.code)) throw error;
      },
    );
  }
}

/** onBytes(n)이 false를 돌려주면(용량 한도) 받기를 멈춥니다. */
async function download(item, slug, onBytes = () => true) {
  const dir = join(MEDIA, slug);
  const file = `${item.key}.${item.ext}`;
  const target = join(dir, file);
  const partial = `${target}.part`;
  await waitForSpace();
  // 실행 중에 이미지 폴더를 백업해 옮겨도 그 폴더의 이미지를 놓치지 않도록, 받기 직전에 폴더를 다시 만듭니다.
  await mkdir(dir, { recursive: true });
  let res = await fetchFile(item.fileUrl, item.headers);
  if (!res.ok && item.fallbackUrl) {
    await res.body?.cancel();
    res = await fetchFile(item.fallbackUrl, item.headers);
  }
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
  const type = res.headers.get('content-type') ?? '';
  if (!type.startsWith('image/')) {
    await res.body.cancel();
    throw new Error(`이미지가 아님(${type})`);
  }
  // 큰 스캔(100MB 넘음)도 끝까지 받도록 전체 시간 제한은 두지 않고,
  // 60초 동안 데이터가 하나도 오지 않을 때만 멈춘 연결로 보고 중단합니다.
  const stall = new AbortController();
  let timer = setTimeout(() => stall.abort(new Error('60초 동안 응답 없음')), 60_000);
  const watchdog = new Transform({
    transform(chunk, _encoding, callback) {
      if (!onBytes(chunk.length)) {
        callback(new Error('용량 한도에 도달해 멈춤'));
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(() => stall.abort(new Error('60초 동안 응답 없음')), 60_000);
      callback(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(res.body), watchdog, createWriteStream(partial), {
      signal: stall.signal,
    });
  } finally {
    clearTimeout(timer);
  }
  await rename(partial, target);
  const { size } = await stat(target);
  return { file, size };
}

async function fileMd5(path) {
  const hash = createHash('md5');
  await pipeline(createReadStream(path), hash);
  return hash.digest('hex');
}

/** 받은 파일의 MD5 목록. 기록에 없으면 계산해 .md5-cache.json에 저장합니다(처음 한 번만 오래 걸립니다). */
async function buildMd5Index(everywhere) {
  const cacheFile = join(MEDIA, '.md5-cache.json');
  const cache = await loadJson(cacheFile, {});
  const index = new Map();
  let computed = 0;
  for (const entry of everywhere.values()) {
    const path = join(MEDIA, entry.dir, entry.file);
    const cacheKey = `${entry.dir}/${entry.file}:${entry.bytes}`;
    let md5 = entry.md5 ?? cache[cacheKey];
    if (!md5) {
      try {
        md5 = await fileMd5(path);
        cache[cacheKey] = md5;
        computed++;
      } catch {
        continue;
      }
    }
    if (!index.has(md5)) index.set(md5, entry);
  }
  if (computed) {
    await writeFile(cacheFile, JSON.stringify(cache));
    await log(`기존 파일 ${computed}개의 MD5를 계산했습니다.`);
  }
  return index;
}

/** 지금 목록의 개수를 다음 실행 때 견줄 기준으로 남깁니다. */
async function saveCounts(seen) {
  const counts = Object.fromEntries([...seen].map(([slug, keys]) => [slug, keys.size]));
  for (const file of COUNT_FILES) await saveRecord(file, counts);
}

/** 받은 목록이 지난번보다 크게 줄었으면 알리고 false를 돌려줍니다(처음부터 조용히 다시 받지 않도록). */
async function checkLedgers(seen) {
  const before = {};
  for (const file of COUNT_FILES) {
    for (const [slug, count] of Object.entries(await loadJson(file, {})))
      before[slug] = Math.max(before[slug] ?? 0, count);
  }
  const counts = Object.fromEntries([...seen].map(([slug, keys]) => [slug, keys.size]));
  const lost = lostLedgers(before, counts);
  if (lost.length && !ACCEPT_LEDGER) {
    const sum = (from) => lost.reduce((total, slug) => total + from[slug], 0);
    const body = `모음 ${lost.length}곳의 목록이 ${sum(before)}장에서 ${sum(counts)}장으로 줄었습니다.`;
    await log(
      `받은 목록이 사라져 멈췄습니다. ${body} 목록 위치: ${join(RECORD, '.ledger')}. ` +
        '되돌려 놓으면 이어서 받고, 처음부터 받으려면 pnpm media:download --accept-ledger를 한 번 실행하세요.',
    );
    // 정상 종료라 1분마다 다시 시작하지 않습니다.
    markStopped('ledger-lost', { subtitle: '받은 목록이 사라져 멈췄습니다', body });
    return false;
  }
  await saveCounts(seen);
  if (!ACCEPT_LEDGER) return true;
  await log('지금 받은 목록을 새 기준으로 삼았습니다. 다음 실행부터 받습니다.');
  markStopped('ledger-lost', null);
  return false;
}

async function main() {
  await importOldRecords();
  await beginRun();
  const {
    works,
    artists = {},
    collections = {},
  } = await loadJson(join(ROOT, 'scripts', 'media', 'sources.json'), { works: {} });
  // 작품은 <slug>/, 작가 모음은 artists/<slug>/, 회사·시리즈 모음은 collections/<slug>/ 폴더에 받습니다.
  const groups = Object.fromEntries([
    ...Object.entries(works),
    ...Object.entries(artists).map(([slug, sources]) => [`artists/${slug}`, sources]),
    ...Object.entries(collections).map(([slug, sources]) => [`collections/${slug}`, sources]),
  ]);
  await mkdir(MEDIA, { recursive: true });
  const state = await loadJson(STATE_FILE, { cursors: {}, done: {} });
  // 이미 받은 파일로 현재 사용량과 중복 키를 계산합니다.
  // 다른 폴더에 이미 있는 이미지는 다시 받지 않고 하드 링크로 연결합니다(용량을 쓰지 않습니다).
  let used = 0;
  const seen = new Map();
  const everywhere = new Map();
  for (const slug of Object.keys(groups)) {
    await mkdir(join(MEDIA, slug), { recursive: true });
    // 지난번에 중간에 끊긴 미완성 파일(.part)을 지웁니다(다운로더는 한 번에 하나만 돕니다).
    if (!DRY_RUN) {
      for (const name of await readdir(join(MEDIA, slug))) {
        if (name.endsWith('.part')) await rm(join(MEDIA, slug, name), { force: true });
      }
    }
    const entries = await readManifest(slug);
    const ledger = await readLedger(RECORD, slug);
    ledger.forEach(remember);
    const keys = new Set(ledger.map((e) => e.key));
    // 보관함 안의 예전 원장과 폴더 안 목록에만 있는 그림을 원장에 채워 넣습니다.
    // 옮겼던 보관함을 되돌려 놓았을 때도 그 목록이 여기서 합쳐집니다.
    const missing = [];
    for (const e of [...entries, ...(await readLedger(MEDIA, slug))]) {
      if (keys.has(e.key)) continue;
      keys.add(e.key);
      missing.push(e);
    }
    await appendLedger(slug, missing);
    seen.set(slug, keys);
    for (const e of entries) {
      // 링크로 이은 그림도 다른 모음에서 다시 이을 수 있게 넣되, 원본이 있으면 원본을 씁니다.
      if (!e.linked || !everywhere.has(e.key)) everywhere.set(e.key, { ...e, dir: slug });
    }
    used += entries.reduce((sum, e) => sum + (e.linked ? 0 : e.bytes), 0);
  }
  if (!(await checkLedgers(seen))) return;
  // 마지막 전체 탐색을 끝낸 지 RESCAN_MS가 지났으면 완료 표시와 쪽 번호를 지우고 처음부터 다시 훑습니다.
  // 새로 올라온 이미지를 찾기 위해서이며, 받은 목록(원장)이 있어 이미 받은 이미지는 건너뜁니다.
  // 훑는 도중에 멈춘 경우(용량 한도 등)에는 처음부터 다시 하지 않고 이어서 합니다.
  if (shouldRescan(state, Date.now())) {
    state.done = {};
    state.cursors = {};
    state.scanStartedAt = Date.now();
    await saveRecord(STATE_FILE, state);
    await log('전체 탐색을 처음부터 다시 시작합니다(새 이미지 확인).');
  }

  // 다른 사이트에 올라온 같은 그림(MD5가 같은 파일)도 하드 링크로 연결합니다.
  const md5Index = await buildMd5Index(everywhere);
  await log(`시작: 사용 ${(used / 1e9).toFixed(2)}GB / 한도 ${(LIMIT_BYTES / 1e9).toFixed(0)}GB`);
  await announceStart(used);

  const queue = Object.entries(groups)
    .filter(([slug]) => !ONLY || ONLY.some((o) => slug === o || slug.startsWith(`${o}/`)))
    .flatMap(([slug, sources]) =>
      sources.map((source, i) => ({ slug, source, id: `${slug}#${i}` })),
    )
    .filter((s) => !state.done[s.id]);

  let reserved = 0;
  let inflight = 0;
  let stoppedByLimit = false;
  const usedAtStart = used;
  // 작품마다 한 번씩 돌아가며 한 페이지씩 받습니다.
  while (queue.length && used < LIMIT_BYTES) {
    const task = queue.shift();
    const page = (state.cursors[task.id] ?? 0) + 1;
    let items;
    try {
      // 지난 차례에 연결 문제로 못 받은 그림이 있으면 목록을 다시 묻지 않고 그것만 받습니다.
      items = task.retry ?? (await adapters[task.source.type](task.source, page));
      delete task.retry;
    } catch (error) {
      await log(`${task.id} ${page}쪽 목록 실패: ${error.message}. 다음 차례에 다시 시도합니다.`);
      if (isNetworkError(error)) await waitForNetwork();
      queue.push(task);
      continue;
    }
    if (items === null) {
      state.done[task.id] = true;
      await saveRecord(STATE_FILE, state);
      await log(`${task.id} 출처를 모두 받았습니다.`);
      continue;
    }

    let added = 0;
    const keys = seen.get(task.slug);
    const pending = items.filter(
      (item) => !keys.has(item.key) && item.fileUrl && isAcceptable(item, task.source),
    );
    // 파일은 CDN에서 FILE_CONCURRENCY개씩 동시에 받습니다. 목록 요청은 politeFetch 간격을 지킵니다.
    // 동시에 받는 파일의 크기를 미리 예약해 한도를 넘지 않게 하고,
    // 한도 때문에 받지 못한 후보가 있으면 다음 페이지로 넘어가지 않습니다.
    let leftover = false;
    const retry = [];
    const worker = async () => {
      while (pending.length) {
        if (used + reserved >= LIMIT_BYTES) {
          leftover = true;
          return;
        }
        const item = pending.shift();
        keys.add(item.key);
        if (DRY_RUN) {
          added++;
          continue;
        }
        const existing =
          everywhere.get(item.key) ?? (item.md5 ? md5Index.get(item.md5) : undefined);
        // 원본이 보관함에 없어도(옮김) 받은 적이 있는 그림이면 목록에만 적고 다시 받지 않습니다.
        if (!existing && (received.keys.has(item.key) || received.md5s.has(item.md5))) {
          await appendLedger(task.slug, [item]);
          continue;
        }
        if (existing) {
          try {
            const linked = await linkExisting(
              join(MEDIA, existing.dir, existing.file),
              join(MEDIA, task.slug, existing.file),
            );
            // 같은 폴더에 이미 같은 파일이 있거나(중복),
            // 원본을 보관함 밖으로 옮겼으면(백업) 이미 가진 그림이므로, 원장에만 적고 다시 받지 않습니다.
            if (linked !== 'linked') {
              await appendLedger(task.slug, [{ key: item.key, md5: existing.md5 }]);
              continue;
            }
            added++;
            const entry = {
              ...existing,
              key: item.key,
              page: item.page,
              dir: undefined,
              linked: true,
              linkedFrom: existing.dir,
            };
            await appendFile(
              join(MEDIA, task.slug, 'manifest.jsonl'),
              JSON.stringify(entry) + '\n',
            );
            await appendLedger(task.slug, [entry]);
            if (!everywhere.has(item.key)) everywhere.set(item.key, { ...entry, dir: task.slug });
            continue;
          } catch (error) {
            await log(`${task.slug} ${item.key} 링크 실패: ${error.message}`);
          }
        }
        // 하드 링크는 용량을 쓰지 않으므로, 용량 검사는 실제로 받을 때만 합니다.
        if (item.size && used + reserved + item.size > LIMIT_BYTES) {
          keys.delete(item.key);
          leftover = true;
          continue;
        }
        const reservation = item.size ?? 0;
        reserved += reservation;
        let released = false;
        try {
          // 크기를 모르는 파일은 받는 동안 쌓이는 바이트를 함께 세어 한도를 넘지 않게 합니다.
          let streamed = 0;
          const { file, size } = await download(item, task.slug, (n) => {
            if (item.size) return true;
            streamed += n;
            inflight += n;
            if (used + reserved + inflight <= LIMIT_BYTES) return true;
            leftover = true;
            return false;
          }).finally(() => {
            inflight -= streamed;
          });
          reserved -= reservation;
          released = true;
          used += size;
          added++;
          const entry = {
            key: item.key,
            file,
            bytes: size,
            width: item.width,
            height: item.height,
            page: item.page,
            origin: item.origin,
            author: item.author,
            // 출처가 MD5를 주지 않으면(Steam·교보문고) 받은 파일로 계산합니다.
            md5: item.md5 ?? (await fileMd5(join(MEDIA, task.slug, file))),
            tags: item.tags.slice(0, 40),
            downloadedAt: now(),
          };
          await appendFile(join(MEDIA, task.slug, 'manifest.jsonl'), JSON.stringify(entry) + '\n');
          await appendLedger(task.slug, [entry]);
          everywhere.set(item.key, { ...entry, dir: task.slug });
          if (entry.md5 && !md5Index.has(entry.md5))
            md5Index.set(entry.md5, { ...entry, dir: task.slug });
        } catch (error) {
          keys.delete(item.key);
          await rm(join(MEDIA, task.slug, `${item.key}.${item.ext}.part`), { force: true });
          // 인터넷 문제(잠자기 포함)로 실패한 이미지는 모아 두었다가 다음 차례에 그것만 다시 받습니다.
          if (isNetworkError(error) && !String(error.message).includes('용량 한도'))
            retry.push(item);
          await log(`${task.slug} ${item.key} 실패: ${error.message}`);
        } finally {
          if (!released) reserved -= reservation;
        }
      }
    };
    await Promise.all(Array.from({ length: FILE_CONCURRENCY }, worker));
    if (retry.length && !leftover) {
      await log(
        `${task.id} ${page}쪽: 연결 문제로 못 받은 이미지 ${retry.length}장을 다음 차례에 다시 받습니다.`,
      );
      await waitForNetwork();
      queue.push({ ...task, retry });
      continue;
    }
    if (leftover || pending.length) {
      await log(`${task.id} ${page}쪽: 용량 한도로 남은 이미지가 있어 이 쪽을 다음에 다시 봅니다.`);
      stoppedByLimit = true;
      break;
    }
    state.cursors[task.id] = page;
    await saveRecord(STATE_FILE, state);
    await saveCounts(seen);
    await log(`${task.id} ${page}쪽: ${added}장 추가, 누적 ${(used / 1e9).toFixed(2)}GB`);
    queue.push(task);
  }

  // 진행 알림이 최종 용량을 읽을 수 있게 누적 용량을 함께 남깁니다.
  const result =
    stoppedByLimit || used >= LIMIT_BYTES
      ? '용량 한도에 도달해 멈췄습니다.'
      : '모든 출처를 받았습니다.';
  await log(`${result} 누적 ${(used / 1e9).toFixed(2)}GB`);
  const limited = stoppedByLimit || used >= LIMIT_BYTES;
  // 모든 출처를 끝까지 훑었으면 시각을 남겨, 다음 전체 탐색 시점을 정합니다.
  if (!limited && !queue.length) {
    state.completedAt = Date.now();
    await saveRecord(STATE_FILE, state);
  }
  // 주기적으로 다시 켜지므로, 새로 받은 이미지가 없으면 알림 없이 기록만 남깁니다.
  markStopped(
    'done',
    used > usedAtStart || limited
      ? {
          subtitle: limited ? '용량 한도에 도달해 멈췄습니다' : '다운로드를 마쳤습니다',
          body: `모두 ${(used / 1e9).toFixed(1)}GB를 받았습니다.`,
        }
      : null,
  );
}

/**
 * 다운로더는 한 번에 하나만 돕니다. 이미 도는 다운로더가 있으면 상태 파일을 덮어쓰거나
 * 받는 중인 미완성 파일(.part)을 지우지 않도록 바로 끝냅니다(정상 종료라 LaunchAgent가 다시 띄우지 않습니다).
 */
async function acquireLock() {
  if (DRY_RUN) return true;
  await mkdir(MEDIA, { recursive: true });
  await mkdir(RECORD, { recursive: true });
  const lock = join(RECORD, '.download.lock');
  try {
    const pid = Number(await readFile(lock, 'utf8'));
    if (pid && pid !== process.pid) {
      try {
        process.kill(pid, 0);
        console.log(`이미 다운로더가 돌고 있습니다(PID ${pid}). 끝냅니다.`);
        return false;
      } catch {
        // 남아 있던 잠금 파일입니다(그 프로세스는 끝났습니다).
      }
    }
  } catch {
    // 잠금 파일이 없습니다.
  }
  await writeFile(lock, String(process.pid));
  const release = () => {
    try {
      if (readFileSync(lock, 'utf8') === String(process.pid)) unlinkSync(lock);
    } catch {
      // 이미 지워졌습니다.
    }
  };
  process.on('exit', release);
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      markStopped('signal', {
        subtitle: '다운로드를 멈췄습니다',
        body: '종료 신호를 받았습니다. 잠시 멈춤이면 정한 시각에, 아니면 맥을 다시 켜거나 다시 등록하면 이어서 받습니다.',
      });
      process.exit(143);
    });
  }
  return true;
}

if (await acquireLock()) {
  main().catch(async (error) => {
    // 로그를 쓰지 못해도(디스크가 가득 참 등) 멈춘 이유는 먼저 남기고 알립니다.
    const detail = String(error?.message ?? error);
    markStopped(
      'error',
      {
        subtitle: '오류로 멈췄습니다',
        body: `${detail.slice(0, 80)}. 1분 뒤 자동으로 다시 시작합니다.`,
      },
      detail,
    );
    try {
      await log(`중단: ${error.stack ?? error}`);
    } catch {
      // 로그를 쓸 수 없습니다.
    }
    process.exit(1);
  });
}
