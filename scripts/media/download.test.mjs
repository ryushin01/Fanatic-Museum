/**
 * 다운로더 전체를 실제로 띄워, 그림 폴더를 옮긴 뒤에도 이미 받은 그림을 다시 받지 않는지 봅니다.
 * 인터넷은 쓰지 않습니다: fetch를 가짜로 바꾸는 파일을 먼저 불러오고, 알림(osascript)도 빈 명령으로 바꿉니다.
 */
import { execFile } from 'node:child_process';
import { chmod, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const run = promisify(execFile);
const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'download.mjs');
// safebooru 출처 하나만 있는 모음
const SLUG = 'figures';

// 목록 1쪽에 그림 두 장이 있는 가짜 사이트. 부른 주소는 FAKE_CALLS 파일에 적습니다.
// FAKE_BREAK_ONCE가 있으면 첫 그림 파일 요청 한 번을 받는 도중에 끊습니다(잠자기 상황).
const FAKE_FETCH = `
import { appendFileSync, existsSync, writeFileSync } from 'node:fs';
const post = (id) => ({
  id, hash: 'md5-' + id, file_url: 'https://img.test/' + id + '.jpg', image: id + '.jpg',
  width: 10, height: 10, rating: 'general', tags: 'figure', source: '', owner: 'a',
});
globalThis.fetch = async (input) => {
  const url = String(input);
  appendFileSync(process.env.FAKE_CALLS, url + '\\n');
  if (url.startsWith('https://img.test/')) {
    const flag = process.env.FAKE_BREAK_ONCE;
    if (flag && url.endsWith('/1.jpg') && !existsSync(flag)) {
      writeFileSync(flag, '');
      const body = new ReadableStream({ start: (c) => c.error(new TypeError('terminated')) });
      return new Response(body, { headers: { 'content-type': 'image/jpeg' } });
    }
    return new Response('image ' + url, { headers: { 'content-type': 'image/jpeg' } });
  }
  if (url.includes('safebooru.org')) {
    return Response.json(url.endsWith('pid=0') ? [post(1), post(2)] : []);
  }
  return new Response('', { status: 200 });
};
`;

describe('다운로더', () => {
  let root;
  let media;
  let record;
  let calls;
  let env;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'fanatic-download-'));
    media = join(root, 'media');
    record = join(root, 'record');
    calls = join(root, 'calls.txt');
    await writeFile(join(root, 'fake-fetch.mjs'), FAKE_FETCH);
    await mkdir(join(root, 'bin'));
    await writeFile(join(root, 'bin', 'osascript'), '#!/bin/sh\nexit 0\n');
    await chmod(join(root, 'bin', 'osascript'), 0o755);
    env = {
      ...process.env,
      PATH: `${join(root, 'bin')}:${process.env.PATH}`,
      FANATIC_MEDIA_DIR: media,
      FANATIC_RECORD_DIR: record,
      DOWNLOADERS_CONF: join(root, 'none.conf'),
      FAKE_CALLS: calls,
    };
  });
  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  /** 다운로더를 한 번 돌리고, 그동안 부른 주소와 출력을 돌려줍니다. */
  async function download(...args) {
    await writeFile(calls, '');
    const { stdout } = await run(
      process.execPath,
      ['--import', join(root, 'fake-fetch.mjs'), SCRIPT, '--only', SLUG, ...args],
      { env },
    );
    const urls = (await readFile(calls, 'utf8')).split('\n').filter(Boolean);
    return { stdout, images: urls.filter((u) => u.startsWith('https://img.test/')), urls };
  }

  /** 3일이 지나 처음부터 다시 훑을 때를 만듭니다. */
  const forgetProgress = () => rm(join(record, '.download-state.json'), { force: true });

  it('그림 폴더를 통째로 옮겨도 이미 받은 그림을 다시 받지 않는다', async () => {
    expect((await download()).images).toHaveLength(2);
    await rename(media, join(root, 'external'));
    await forgetProgress();

    const again = await download();

    expect(again.urls.some((u) => u.includes('safebooru.org'))).toBe(true);
    expect(again.images).toEqual([]);
  }, 60_000);

  it('그림 폴더를 옮겨도 진행 기록이 남아 처음부터 다시 훑지 않는다', async () => {
    await download();
    await rm(media, { recursive: true });

    expect((await download()).urls).toEqual([]);
  }, 60_000);

  it('그림 폴더 안에 있던 예전 목록을 새 자리로 이어 붙인다', async () => {
    await mkdir(join(media, '.ledger'), { recursive: true });
    await writeFile(join(media, '.ledger', `${SLUG}.txt`), 'safebooru-1\nsafebooru-2\n');

    expect((await download()).images).toEqual([]);
    await rm(media, { recursive: true });
    await forgetProgress();
    expect((await download()).images).toEqual([]);
  }, 60_000);

  it('다른 모음에서 받은 그림도 폴더를 옮긴 뒤 다시 받지 않는다', async () => {
    await mkdir(join(record, '.ledger'), { recursive: true });
    await writeFile(join(record, '.ledger', 'fate.txt'), 'safebooru-1\nyandere-9\tmd5-2\n');

    expect((await download()).images).toEqual([]);
  }, 60_000);

  it('받은 목록이 갑자기 사라지면 받지 않고 멈춰서 알린다', async () => {
    await download();
    await rename(media, join(root, 'external'));
    await rm(join(record, '.ledger'), { recursive: true });

    const stopped = await download();
    expect(stopped.urls).toEqual([]);
    expect(stopped.stdout).toContain('받은 목록이 사라져 멈췄습니다');
    expect(await readFile(join(media, 'notify.log'), 'utf8')).toContain('받은 목록');

    // 사람이 괜찮다고 하면 지금 목록을 기준으로 삼고 다음부터 받습니다.
    await download('--accept-ledger');
    await forgetProgress();
    expect((await download()).images).toHaveLength(2);
  }, 60_000);

  it('기록 폴더가 통째로 사라져도 그림 폴더의 기록으로 알아챈다', async () => {
    await download();
    await rm(record, { recursive: true });
    await rm(join(media, SLUG), { recursive: true });

    expect((await download()).stdout).toContain('받은 목록이 사라져 멈췄습니다');
  }, 60_000);

  it('받던 파일이 끊기면 그 파일만 다시 받고 목록을 다시 묻지 않는다', async () => {
    env.FAKE_BREAK_ONCE = join(root, 'broken');

    const { images, urls } = await download();

    expect(images.toSorted()).toEqual([
      'https://img.test/1.jpg',
      'https://img.test/1.jpg',
      'https://img.test/2.jpg',
    ]);
    expect(urls.filter((u) => u.endsWith('pid=0'))).toHaveLength(1);
    expect(await readdir(join(media, SLUG))).toContain('safebooru-1.jpg');
  }, 60_000);
});
