/*
 * 블랙홀이 움직이는 규칙. 숫자는 모두 레퍼런스("Event Horizon")의 값 그대로입니다.
 */

/** 길을 이루는 점: [x, y, 그 점에 닿는 시각(초)] */
export type PathPoint = readonly [number, number, number];

/** 질량 눈금(0~100) → 배율. 기본 질량 46은 약 6.78입니다. */
export function massToScale(mass: number): number {
  return 3.6 + 8.4 * Math.pow(mass / 100, 1.25);
}

export const DEFAULT_MASS = 46;

/** 점들을 지나는 매끄러운 곡선(캐트멀-롬) 위에서 시각 t의 자리 */
export function along(path: readonly PathPoint[], t: number): [number, number] {
  const first = path[0]!;
  if (t <= first[2]) return [first[0], first[1]];
  for (let i = 1; i < path.length; i++) {
    const b = path[i]!;
    if (t > b[2]) continue;
    const a = path[i - 1]!;
    const z = path[Math.max(0, i - 2)]!;
    const n = path[Math.min(path.length - 1, i + 1)]!;
    const u = (t - a[2]) / (b[2] - a[2]);
    const u2 = u * u;
    const u3 = u2 * u;
    const at = (k: 0 | 1) =>
      0.5 *
      (2 * a[k] +
        (b[k] - z[k]) * u +
        (2 * z[k] - 5 * a[k] + 4 * b[k] - n[k]) * u2 +
        (3 * a[k] - z[k] - 3 * b[k] + n[k]) * u3);
    return [at(0), at(1)];
  }
  const last = path[path.length - 1]!;
  return [last[0], last[1]];
}

/** 첫 등장의 길: 오른쪽 밖에서 들어와 낱말 위에 머물렀다가 쉬는 자리로 갑니다. */
export function openingPath(
  word: { left: number; right: number; top: number; width: number; height: number },
  rest: { x: number; y: number },
  width: number,
  height: number,
  radius: number,
): PathPoint[] {
  const wy = word.top + word.height * 0.5;
  return [
    [width + radius * 1.2, wy - height * 0.1, 0],
    [word.right + radius * 0.9, wy - 6, 0.75],
    [word.left + word.width * 0.62, wy, 1.3],
    [word.left + word.width * 0.55, wy + 4, 2.5],
    [rest.x, rest.y, 3.5],
    [rest.x, rest.y, 3.7],
  ];
}

/** 잡을 수 있는 반지름(px) */
export function grabRadius(scale: number): number {
  return Math.max(26, scale * 8.6);
}

/** 화살표 키 한 번에 옮기는 거리(레퍼런스에 없는 키보드 조작). Shift와 함께면 크게 옮깁니다. */
export function keyStep(key: string, shift: boolean): [number, number] | null {
  const d = shift ? 96 : 24;
  if (key === 'ArrowLeft') return [-d, 0];
  if (key === 'ArrowRight') return [d, 0];
  if (key === 'ArrowUp') return [0, -d];
  if (key === 'ArrowDown') return [0, d];
  return null;
}

/** 느릴 때 낮추는 해상도 단계 */
const QUALITY = [1, 0.8, 0.64];

/**
 * 프레임 시간으로 해상도를 정합니다: 50프레임 평균이 23.5ms를 두 번 이어서 넘으면 한 단계 낮춥니다.
 */
export class Pace {
  private level = 0;
  private slow = 0;
  private frames = 0;
  private time = 0;

  get quality() {
    return QUALITY[this.level]!;
  }

  /** 단계가 바뀌었으면 true */
  frame(dt: number): boolean {
    if (dt <= 0) return false;
    this.time += dt;
    if (++this.frames < 50) return false;
    const late = this.time / this.frames > 0.0235;
    this.frames = this.time = 0;
    if (!late) {
      this.slow = 0;
      return false;
    }
    if (++this.slow < 2 || this.level >= QUALITY.length - 1) return false;
    this.level++;
    this.slow = 0;
    return true;
  }
}
