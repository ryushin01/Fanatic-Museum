import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  RESCAN_MS,
  appendLedger,
  countOf,
  importOldRecords,
  ledgerFile,
  lostLedgers,
  mergedLedger,
  readCounts,
  readLedger,
  shouldRescan,
  writeCounts,
} from './ledger.mjs';

const DAY = 24 * 60 * 60 * 1000;

describe('원장', () => {
  let dir;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'ledger-'));
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('기록이 없으면 빈 목록을 돌려준다', async () => {
    expect(await readLedger(dir, 'fate')).toEqual([]);
  });

  it('추가한 key를 이어서 읽을 수 있다', async () => {
    await appendLedger(dir, 'fate', [{ key: 'a-1' }, { key: 'a-2', md5: 'm2', bytes: 3 }]);
    await appendLedger(dir, 'fate', [{ key: 'a-3' }]);

    expect(await readLedger(dir, 'fate')).toEqual([
      { key: 'a-1' },
      { key: 'a-2', md5: 'm2' },
      { key: 'a-3' },
    ]);
  });

  it('목록을 읽지 못하면 빈 목록으로 여기지 않고 오류를 낸다', async () => {
    // 파일 자리에 폴더가 있으면 읽기가 실패합니다(권한 거부와 같은 갈래).
    await mkdir(ledgerFile(dir, 'fate'), { recursive: true });

    await expect(readLedger(dir, 'fate')).rejects.toThrow();
  });

  it('key가 없으면 파일을 만들지 않는다', async () => {
    await appendLedger(dir, 'fate', []);

    expect(await readLedger(dir, 'fate')).toEqual([]);
  });

  it('하위 폴더는 /를 __로 바꿔 한 파일에 쓴다', async () => {
    await appendLedger(dir, 'collections/genesis-war', [{ key: 'k' }]);

    expect(ledgerFile(dir, 'collections/genesis-war')).toBe(
      join(dir, '.ledger', 'collections__genesis-war.txt'),
    );
    expect(await readFile(ledgerFile(dir, 'collections/genesis-war'), 'utf8')).toBe('k\n');
  });
});

describe('기록 폴더', () => {
  let media;
  let record;
  beforeEach(async () => {
    const root = await mkdtemp(join(tmpdir(), 'record-'));
    media = join(root, 'media');
    record = join(root, 'record');
    await mkdir(media);
  });
  afterEach(async () => {
    await rm(join(media, '..'), { recursive: true, force: true });
  });

  it('보관함의 목록에서 원장에 없는 그림만 한 번씩 골라낸다', async () => {
    await appendLedger(record, 'fate', [{ key: 'a' }]);
    await appendLedger(media, 'fate', [{ key: 'a' }, { key: 'b' }, { key: 'c' }]);

    const { ledger, missing } = await mergedLedger(record, media, 'fate', [
      { key: 'b', md5: 'mb' },
    ]);

    expect(ledger).toEqual([{ key: 'a' }]);
    expect(missing).toEqual([{ key: 'b', md5: 'mb' }, { key: 'c' }]);
  });

  it('예전 진행 기록은 새 자리에 없을 때만 가져온다', async () => {
    const state = (dir) => join(dir, '.download-state.json');
    await writeFile(state(media), 'old');
    await importOldRecords(media, record);
    expect(await readFile(state(record), 'utf8')).toBe('old');

    await writeFile(state(record), 'new');
    await importOldRecords(media, record);
    expect(await readFile(state(record), 'utf8')).toBe('new');
  });

  it('한 폴더가 사라져도 남은 폴더의 개수를 읽는다', async () => {
    await writeCounts([record, media], countOf(new Map([['fate', new Set(['a', 'b'])]])));
    await rm(record, { recursive: true });

    expect(await readCounts([record, media])).toEqual({ fate: 2 });
  });
});

describe('lostLedgers', () => {
  it('비었거나 반도 안 남은 모음만 찾는다', () => {
    const before = { empty: 3, half: 10, few: 100, same: 5 };
    const counts = { empty: 0, half: 4, few: 98, same: 5, fresh: 0 };

    expect(lostLedgers(before, counts)).toEqual(['empty', 'half']);
  });

  it('지난 기록이 없으면 사라진 것이 없다', () => {
    expect(lostLedgers({}, { fate: 0 })).toEqual([]);
  });
});

describe('shouldRescan', () => {
  const now = 100 * DAY;

  it('탐색을 끝낸 적이 없으면 다시 훑는다', () => {
    expect(shouldRescan({}, now)).toBe(true);
  });

  it('끝낸 지 간격이 지났으면 다시 훑는다', () => {
    const state = { scanStartedAt: now - 5 * DAY, completedAt: now - RESCAN_MS - 1 };

    expect(shouldRescan(state, now)).toBe(true);
  });

  it('끝낸 지 간격이 지나지 않았으면 훑지 않는다', () => {
    const state = { scanStartedAt: now - 2 * DAY, completedAt: now - DAY };

    expect(shouldRescan(state, now)).toBe(false);
  });

  it('훑는 도중에 멈췄다면 처음부터 다시 하지 않고 이어서 한다', () => {
    const state = { scanStartedAt: now - DAY, completedAt: now - 10 * DAY };

    expect(shouldRescan(state, now)).toBe(false);
  });

  it('시작만 하고 끝낸 기록이 없어도 이어서 한다', () => {
    expect(shouldRescan({ scanStartedAt: now - DAY }, now)).toBe(false);
  });
});
