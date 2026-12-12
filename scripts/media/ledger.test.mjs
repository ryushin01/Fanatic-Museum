import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RESCAN_MS, appendLedger, ledgerFile, readLedger, shouldRescan } from './ledger.mjs';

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
    await appendLedger(dir, 'fate', ['a-1', 'a-2']);
    await appendLedger(dir, 'fate', ['a-3']);

    expect(await readLedger(dir, 'fate')).toEqual(['a-1', 'a-2', 'a-3']);
  });

  it('key가 없으면 파일을 만들지 않는다', async () => {
    await appendLedger(dir, 'fate', []);

    expect(await readLedger(dir, 'fate')).toEqual([]);
  });

  it('하위 폴더는 /를 __로 바꿔 한 파일에 쓴다', async () => {
    await appendLedger(dir, 'collections/genesis-war', ['k']);

    expect(ledgerFile(dir, 'collections/genesis-war')).toBe(
      join(dir, '.ledger', 'collections__genesis-war.txt'),
    );
    expect(await readFile(ledgerFile(dir, 'collections/genesis-war'), 'utf8')).toBe('k\n');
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
