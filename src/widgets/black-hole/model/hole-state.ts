import { useSyncExternalStore } from 'react';

import { writeChoice } from './preference';

/*
 * 블랙홀이 켜져 있는지. 켜고 끄는 단추(푸터·아래 단추 줄)와 화면 전환을 끄는 루트 레이아웃이 함께 읽습니다.
 * 서버에서 미리 그릴 때는 늘 꺼짐입니다.
 */
let on = false;
/** 사용자가 아니라 홈이 스스로 켰는지 */
let automatic = false;
const listeners = new Set<() => void>();

/** remember: 사용자가 고른 값이면 기억합니다. 스스로 켜진 것은 기억하지 않습니다. */
export function setBlackHole(next: boolean, { remember }: { remember: boolean }): void {
  if (remember) writeChoice(next);
  // 사용자가 직접 켠 것은, 홈이 먼저 켜 두었더라도 사용자의 것이 됩니다.
  automatic = next && !remember && (on ? automatic : true);
  if (on === next) return;
  on = next;
  listeners.forEach((listener) => listener());
}

export const isAutomatic = () => automatic;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useBlackHoleOn(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => on,
    () => false,
  );
}
