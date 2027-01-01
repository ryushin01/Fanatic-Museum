/** 블랙홀을 켜 둘지의 기억. 사용자가 고른 값만 저장합니다. */
export type StoredChoice = 'on' | 'off' | null;

const KEY = 'fm-black-hole';

export function readChoice(): StoredChoice {
  try {
    const value = localStorage.getItem(KEY);
    return value === 'on' || value === 'off' ? value : null;
  } catch {
    // 저장소를 못 쓰는 환경에서는 고른 적 없는 것으로 봅니다.
    return null;
  }
}

export function writeChoice(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // 저장하지 못해도 이번 화면에서는 그대로 켜고 끕니다.
  }
}

export interface StartContext {
  stored: StoredChoice;
  /** 운영체제의 움직임 줄이기 */
  reduced: boolean;
  /** 지금 화면이 홈인지 */
  home: boolean;
}

/**
 * 화면에 들어왔을 때 켜져 있을지 정합니다.
 * - 움직임 줄이기: 늘 꺼진 채로 시작(단추로 켤 수는 있음)
 * - 끈 적이 있으면 어디서나 꺼짐, 켠 적이 있으면 어디서나 켜짐
 * - 고른 적이 없으면 홈에서만 켜짐
 */
export function startsOn({ stored, reduced, home }: StartContext): boolean {
  if (reduced) return false;
  if (stored) return stored === 'on';
  return home;
}
