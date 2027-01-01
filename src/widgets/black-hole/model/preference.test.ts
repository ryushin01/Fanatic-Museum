import { afterEach, describe, expect, it, vi } from 'vitest';

import { readChoice, startsOn, writeChoice } from './preference';

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('켜 둘지 정하기', () => {
  it('고른 적이 없으면 홈에서만 켜진다', () => {
    expect(startsOn({ stored: null, reduced: false, home: true })).toBe(true);
    expect(startsOn({ stored: null, reduced: false, home: false })).toBe(false);
  });

  it('끈 적이 있으면 홈에서도 꺼지고, 켠 적이 있으면 다른 화면에서도 켜진다', () => {
    expect(startsOn({ stored: 'off', reduced: false, home: true })).toBe(false);
    expect(startsOn({ stored: 'on', reduced: false, home: false })).toBe(true);
  });

  it('움직임 줄이기에서는 늘 꺼진 채로 시작한다', () => {
    expect(startsOn({ stored: 'on', reduced: true, home: true })).toBe(false);
    expect(startsOn({ stored: null, reduced: true, home: true })).toBe(false);
  });
});

describe('기억', () => {
  it('고른 값을 저장하고 다시 읽는다', () => {
    expect(readChoice()).toBeNull();
    writeChoice(false);
    expect(readChoice()).toBe('off');
    writeChoice(true);
    expect(readChoice()).toBe('on');
  });

  it('알 수 없는 값은 고른 적 없는 것으로 본다', () => {
    localStorage.setItem('fm-black-hole', 'maybe');
    expect(readChoice()).toBeNull();
  });

  it('저장소를 쓸 수 없어도 오류를 내지 않는다', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('막힘');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('막힘');
    });
    expect(readChoice()).toBeNull();
    expect(() => writeChoice(true)).not.toThrow();
  });
});
