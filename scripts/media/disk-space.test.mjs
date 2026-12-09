import { describe, expect, it, vi } from 'vitest';
import { MIN_FREE_BYTES, SPACE_CHECK_MS, waitForFreeSpace } from './disk-space.mjs';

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
