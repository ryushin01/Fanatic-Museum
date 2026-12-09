import { describe, expect, it, vi } from 'vitest';
import { MIN_FREE_BYTES, SPACE_CHECK_MS, parseSetting, waitForFreeSpace } from './disk-space.mjs';

const GB = 1000 ** 3;

/** 부르는 순서대로 값을 돌려주는 남은 공간 조회 */
const sequence = (values) => {
  const queue = [...values];
  return vi.fn(async () => queue.shift() ?? values.at(-1));
};

describe('waitForFreeSpace', () => {
  it('공간이 충분하면 기다리지도 알리지도 않는다', async () => {
    const sleep = vi.fn();
    const onWait = vi.fn();
    const onResume = vi.fn();

    const waited = await waitForFreeSpace({
      freeBytes: sequence([100 * GB]),
      sleep,
      onWait,
      onResume,
    });

    expect(waited).toBe(0);
    expect(sleep).not.toHaveBeenCalled();
    expect(onWait).not.toHaveBeenCalled();
    expect(onResume).not.toHaveBeenCalled();
  });

  it('모자라면 한 번 알리고, 비워지면 기다린 시간과 함께 이어간다', async () => {
    const sleep = vi.fn(async () => {});
    const onWait = vi.fn();
    const onResume = vi.fn();
    let clock = 1_000;
    const now = () => clock;
    sleep.mockImplementation(async (ms) => {
      clock += ms;
    });

    const waited = await waitForFreeSpace({
      freeBytes: sequence([5 * GB, 8 * GB, 30 * GB]),
      sleep,
      onWait,
      onResume,
      now,
    });

    expect(sleep).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(SPACE_CHECK_MS);
    // 오래 모자라도 알림은 처음 한 번뿐이다.
    expect(onWait).toHaveBeenCalledTimes(1);
    expect(onWait).toHaveBeenCalledWith(5 * GB);
    expect(waited).toBe(2 * SPACE_CHECK_MS);
    expect(onResume).toHaveBeenCalledWith(2 * SPACE_CHECK_MS);
  });

  it('기준은 정확히 20GB이고, 기준과 같으면 기다리지 않는다', async () => {
    expect(MIN_FREE_BYTES).toBe(20 * GB);
    const sleep = vi.fn();

    const waited = await waitForFreeSpace({ freeBytes: sequence([MIN_FREE_BYTES]), sleep });

    expect(waited).toBe(0);
    expect(sleep).not.toHaveBeenCalled();
  });
});

describe('parseSetting', () => {
  const text = '# 주석\nMIN_FREE_GB=30\nART_MAX_COUNT=1000\nBAD=abc\nZERO=0\n';

  it('KEY=값 줄에서 숫자를 읽는다', () => {
    expect(parseSetting(text, 'MIN_FREE_GB', 20)).toBe(30);
    expect(parseSetting(text, 'ART_MAX_COUNT', 1)).toBe(1000);
  });

  it('없거나 숫자가 아니거나 0 이하이면 기본값을 쓴다', () => {
    expect(parseSetting(text, 'NOPE', 20)).toBe(20);
    expect(parseSetting(text, 'BAD', 20)).toBe(20);
    expect(parseSetting(text, 'ZERO', 20)).toBe(20);
    expect(parseSetting('', 'MIN_FREE_GB', 20)).toBe(20);
  });

  it('줄 중간의 같은 글자나 주석 처리된 줄은 읽지 않는다', () => {
    expect(parseSetting('X_MIN_FREE_GB=5\n# MIN_FREE_GB=7\n', 'MIN_FREE_GB', 20)).toBe(20);
  });
});
