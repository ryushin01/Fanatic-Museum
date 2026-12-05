import { renderHook, act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useWorkEdits } from './use-work-edits';
import { WORK_EDITS_KEY } from './work-edits';
import {
  getServerWorkEdits,
  getWorkEditsSnapshot,
  NO_EDITS,
  resetAllWorkEdits,
  resetWorkEdit,
  saveWorkEdit,
  subscribeWorkEdits,
} from './work-edits-store';

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('work-edits-store', () => {
  it('저장한 수정을 읽고, 같은 값이면 같은 객체를 돌려준다', () => {
    expect(getWorkEditsSnapshot()).toBe(NO_EDITS);
    expect(saveWorkEdit('a', { title: '새 제목' })).toBe(true);
    const first = getWorkEditsSnapshot();
    expect(first).toEqual({ a: { title: '새 제목' } });
    expect(getWorkEditsSnapshot()).toBe(first);
  });

  it('한 소장품만 되돌리고, 마지막 수정을 지우면 저장소 키도 사라진다', () => {
    saveWorkEdit('a', { title: 'A' });
    saveWorkEdit('b', { title: 'B' });
    expect(resetWorkEdit('a')).toBe(true);
    expect(getWorkEditsSnapshot()).toEqual({ b: { title: 'B' } });
    resetWorkEdit('b');
    expect(window.localStorage.getItem(WORK_EDITS_KEY)).toBeNull();
  });

  it('모든 수정을 초기화한다', () => {
    saveWorkEdit('a', { title: 'A' });
    expect(resetAllWorkEdits()).toBe(true);
    expect(getWorkEditsSnapshot()).toBe(NO_EDITS);
  });

  it('저장소를 쓸 수 없으면 빈 기록으로 보고 저장은 false를 돌려준다', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(getWorkEditsSnapshot()).toBe(NO_EDITS);
    expect(saveWorkEdit('a', { title: 'A' })).toBe(false);
  });

  it('서버(미리 그린 HTML)에서는 빈 기록이다', () => {
    expect(getServerWorkEdits()).toBe(NO_EDITS);
  });

  it('구독하면 저장·다른 탭의 변경을 알리고, 해제하면 멈춘다', () => {
    const onChange = vi.fn();
    const unsubscribe = subscribeWorkEdits(onChange);
    saveWorkEdit('a', { title: 'A' });
    window.dispatchEvent(new Event('storage'));
    expect(onChange).toHaveBeenCalledTimes(2);
    unsubscribe();
    saveWorkEdit('a', { title: 'B' });
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('useWorkEdits가 저장 즉시 새 값을 준다', () => {
    const { result } = renderHook(() => useWorkEdits());
    expect(result.current).toEqual({});
    act(() => {
      saveWorkEdit('a', { title: 'A' });
    });
    expect(result.current).toEqual({ a: { title: 'A' } });
  });
});
