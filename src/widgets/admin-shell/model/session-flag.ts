import { useSyncExternalStore } from 'react';

import { resetAllWorkEdits } from '@/entities/work';

/** 관리자 데모에 입장했는지(탭을 닫으면 풀림) */
export const DEMO_KEY = 'fm-admin-demo';
/** 인트로 로딩 화면을 이미 봤는지(탭을 닫으면 풀림) */
export const INTRO_KEY = 'fm-admin-intro-seen';

const CHANGE_EVENT = 'fm-admin-session-change';

/** 세션 저장소를 못 쓰는 환경에서도 이 탭 안에서는 동작하도록 메모리에도 둡니다. */
const memory = new Map<string, boolean>();

function read(key: string): boolean {
  const remembered = memory.get(key);
  if (remembered !== undefined) return remembered;
  try {
    return window.sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function setSessionFlag(key: string, value: boolean) {
  memory.set(key, value);
  try {
    if (value) window.sessionStorage.setItem(key, '1');
    else window.sessionStorage.removeItem(key);
  } catch {
    // 메모리 값만 씁니다.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

/** 미리 그린 HTML에서는 항상 false이고, 하이드레이션 뒤 저장된 값으로 바뀝니다. */
export function useSessionFlag(key: string): boolean {
  return useSyncExternalStore(
    subscribe,
    () => read(key),
    () => false,
  );
}

export function enterDemo() {
  setSessionFlag(DEMO_KEY, true);
}

/** 데모에서 나가고 이 브라우저에 남긴 수정도 모두 지웁니다. */
export function leaveDemo() {
  resetAllWorkEdits();
  setSessionFlag(DEMO_KEY, false);
}

/** 테스트에서 메모리 값을 비웁니다. */
export function clearSessionMemory() {
  memory.clear();
}
