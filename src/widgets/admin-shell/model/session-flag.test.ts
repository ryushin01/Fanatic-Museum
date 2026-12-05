import { renderHook, act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { saveWorkEdit } from '@/entities/work';

import {
  clearSessionMemory,
  DEMO_KEY,
  enterDemo,
  leaveDemo,
  setSessionFlag,
  useSessionFlag,
} from './session-flag';

afterEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  clearSessionMemory();
  vi.restoreAllMocks();
});

describe('세션 플래그', () => {
  it('입장하면 true, 나가면 false가 되고 수정 기록도 지워진다', () => {
    const { result } = renderHook(() => useSessionFlag(DEMO_KEY));
    expect(result.current).toBe(false);
    act(() => enterDemo());
    expect(result.current).toBe(true);
    expect(window.sessionStorage.getItem(DEMO_KEY)).toBe('1');

    saveWorkEdit('a', { title: '수정' });
    act(() => leaveDemo());
    expect(result.current).toBe(false);
    expect(window.sessionStorage.getItem(DEMO_KEY)).toBeNull();
    expect(window.localStorage.length).toBe(0);
  });

  it('저장소에 이미 있는 값을 읽는다', () => {
    window.sessionStorage.setItem('k', '1');
    const { result } = renderHook(() => useSessionFlag('k'));
    expect(result.current).toBe(true);
  });

  it('세션 저장소를 못 쓰면 메모리 값으로 동작한다', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { result } = renderHook(() => useSessionFlag('x'));
    expect(result.current).toBe(false);
    act(() => setSessionFlag('x', true));
    expect(result.current).toBe(true);
    act(() => setSessionFlag('x', false));
    expect(result.current).toBe(false);
    clearSessionMemory();
    expect(renderHook(() => useSessionFlag('y')).result.current).toBe(false);
  });
});
