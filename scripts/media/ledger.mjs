/**
 * 받은 목록(원장)과 전체 재탐색 시점을 다루는 함수 모음.
 * 이미지 폴더를 지우거나 백업해 옮겨도 이미 받은 이미지를 다시 받지 않도록,
 * 받은 이미지의 key(와 MD5)를 기록 폴더(record-dir.mjs)의 .ledger/에 한 줄씩 적습니다.
 * 한 줄은 `key` 또는 `key<탭>md5`입니다(v1.18.5까지는 key만 적었습니다).
 */
import { constants } from 'node:fs';
import { appendFile, copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

// 전체 탐색을 다시 시작하는 간격(3일)
export const RESCAN_MS = 3 * 24 * 60 * 60 * 1000;

// 하위 폴더 구분 /는 __로 바꿔 한 파일로 둡니다.
export const ledgerFile = (dir, slug) => join(dir, '.ledger', `${slug.replaceAll('/', '__')}.txt`);

export async function readLedger(dir, slug) {
  const text = await readFile(ledgerFile(dir, slug), 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return '';
    // 권한 문제 등으로 못 읽은 것을 빈 목록으로 여기면 모두 다시 받게 되므로 멈춥니다.
    throw error;
  });
  return text
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [key, md5] = line.split('\t');
      return md5 ? { key, md5 } : { key };
    });
}

export async function appendLedger(dir, slug, entries) {
  if (!entries.length) return;
  await mkdir(join(dir, '.ledger'), { recursive: true });
  const lines = entries.map(({ key, md5 }) => (md5 ? `${key}\t${md5}` : key));
  await appendFile(ledgerFile(dir, slug), `${lines.join('\n')}\n`);
}

/**
 * 기록 폴더의 원장과, 거기에 아직 없는 그림(폴더 안 목록·보관함 안의 예전 원장에만 있는 것)을 돌려줍니다.
 * 옮겼던 보관함을 되돌려 놓았을 때도 그 목록이 여기서 합쳐집니다.
 */
export async function mergedLedger(recordDir, mediaDir, slug, manifest) {
  const ledger = await readLedger(recordDir, slug);
  const keys = new Set(ledger.map((e) => e.key));
  const missing = [];
  for (const entry of [...manifest, ...(await readLedger(mediaDir, slug))]) {
    if (keys.has(entry.key)) continue;
    keys.add(entry.key);
    missing.push(entry);
  }
  return { ledger, missing };
}

/** JSON을 씁니다. 쓰는 도중 멈춰도 깨지지 않게 임시 파일에 쓴 뒤 이름을 바꿉니다. */
export async function writeJson(file, data) {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(`${file}.tmp`, JSON.stringify(data, null, 2));
  await rename(`${file}.tmp`, file);
}

/** v1.18.5까지 보관함 안에 두던 진행·실행 기록을 처음 한 번 새 자리로 복사합니다. */
export async function importOldRecords(mediaDir, recordDir) {
  await mkdir(recordDir, { recursive: true });
  for (const name of ['.download-state.json', '.download-run.json']) {
    await copyFile(join(mediaDir, name), join(recordDir, name), constants.COPYFILE_EXCL).catch(
      (error) => {
        // 옛 기록이 없거나 이미 새 자리에 있으면 할 일이 없습니다.
        if (!['ENOENT', 'EEXIST'].includes(error.code)) throw error;
      },
    );
  }
}

// 모음마다 받은 목록이 몇 줄이었는지. 한쪽 폴더가 통째로 사라져도 알 수 있게 여러 폴더에 적습니다.
const countsFile = (dir) => join(dir, '.ledger-counts.json');

export const countOf = (seen) =>
  Object.fromEntries([...seen].map(([slug, keys]) => [slug, keys.size]));

export async function writeCounts(dirs, counts) {
  for (const dir of dirs) await writeJson(countsFile(dir), counts);
}

/** 여러 폴더에 적어 둔 개수 가운데 모음마다 가장 큰 것을 돌려줍니다. */
export async function readCounts(dirs) {
  const counts = {};
  for (const dir of dirs) {
    const saved = await readFile(countsFile(dir), 'utf8').then(JSON.parse, () => ({}));
    for (const [slug, count] of Object.entries(saved))
      counts[slug] = Math.max(counts[slug] ?? 0, count);
  }
  return counts;
}

/**
 * 지난번에 적어 둔 개수보다 목록이 크게 줄어든(반도 안 남은) 모음을 찾습니다.
 * 목록은 늘기만 하므로, 줄었다면 지워졌거나 옮겨진 것입니다.
 * 전원이 나가 마지막 몇 줄이 빠진 정도는 넘어갑니다.
 */
export function lostLedgers(before, counts) {
  return Object.keys(counts).filter((slug) => counts[slug] < (before[slug] ?? 0) / 2);
}

/**
 * 완료 표시와 쪽 번호를 지우고 처음부터 다시 훑을 때인지 판단합니다.
 * 훑는 도중에 멈춘 경우(scanStartedAt이 completedAt보다 늦음)에는 이어서 하도록 false입니다.
 */
export function shouldRescan(state, now, intervalMs = RESCAN_MS) {
  const unfinished =
    Boolean(state.scanStartedAt) && (!state.completedAt || state.completedAt < state.scanStartedAt);
  if (unfinished) return false;
  return !state.completedAt || now - state.completedAt > intervalMs;
}
