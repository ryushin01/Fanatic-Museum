/*
 * 블랙홀이 화면에서 움직이는 규칙(첫 등장, 쉬는 자리, 떠다니기, 놓은 뒤 미끄러지기, 키보드 걸음).
 * 숫자는 레퍼런스("Event Horizon")의 값 그대로이고, 좁은 화면용 크기만 더했습니다.
 */
import { THE } from './physics';

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

/** 길을 이루는 점: [x, y, 그 점에 닿는 시각(초)] */
export type PathPoint = [number, number, number];

/** 레퍼런스의 질량 눈금(0~100) → 배율. 기본 질량 46은 약 6.78입니다. */
export function massToScale(mass: number): number {
  return 3.6 + 8.4 * Math.pow(mass / 100, 1.25);
}

/** 배율 → 질량 눈금(0~100). 조절 막대의 처음 자리를 정할 때 씁니다. */
export function scaleToMass(scale: number): number {
  return Math.round(100 * Math.pow(Math.max(0, scale - 3.6) / 8.4, 1 / 1.25));
}

/**
 * 화면 크기에 맞는 배율. 넓은 화면은 레퍼런스 기본값(질량 46) 그대로이고,
 * 좁은 화면은 렌즈가 화면을 다 덮지 않게 레퍼런스의 가장 가벼운 값(질량 0)까지 줄입니다.
 */
export function scaleForViewport(width: number, height: number): number {
  return Math.min(massToScale(46), Math.max(massToScale(0), Math.min(width, height) / 115));
}

/** 쉬는 자리: 제목 첫 줄의 오른쪽 옆. 제목이 없거나 화면 밖이면 화면 오른쪽 위쪽에 둡니다. */
export function restSpot(
  firstLine: Box | null,
  width: number,
  height: number,
  scale: number,
): Point {
  const radius = THE * scale;
  if (firstLine && firstLine.bottom > 0 && firstLine.top < height) {
    return {
      x: Math.min(width - 60, firstLine.right + radius * 1.22),
      y: firstLine.top + firstLine.height * 0.5,
    };
  }
  return { x: Math.max(60, width - Math.max(60, radius * 1.22)), y: height * 0.38 };
}

/**
 * 첫 등장의 길: 오른쪽 화면 밖에서 쓸려 들어와 제목의 낱말 위에 머물렀다가 쉬는 자리로 갑니다.
 * (레퍼런스는 머무는 동안 그 낱말을 삼켰다 돌려주지만, 여기서는 지나가기만 합니다)
 */
export function openingPath(
  word: Box,
  rest: Point,
  width: number,
  height: number,
  scale: number,
): PathPoint[] {
  const radius = THE * scale;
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

/** 점들을 지나는 매끄러운 곡선(캐트멀-롬) 위에서 시각 t의 자리 */
export function along(path: PathPoint[], t: number): Point {
  const first = path[0]!;
  if (t <= first[2]) return { x: first[0], y: first[1] };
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
    return { x: at(0), y: at(1) };
  }
  const last = path[path.length - 1]!;
  return { x: last[0], y: last[1] };
}

/** 쉬는 자리에서 천천히 떠다니는 자리. t는 등장 뒤 지난 시간(초)이고 6.5초부터 움직입니다. */
export function driftSpot(rest: Point, t: number, width: number, height: number): Point {
  const d = Math.max(0, t - 6.5);
  return {
    x: rest.x + width * 0.012 * Math.sin(d * 0.5),
    y: rest.y + Math.sin(d * 0.37) * height * 0.02,
  };
}

/** 화면 안으로 넣습니다(가운데가 화면 밖으로 나가지 않게). */
export function clampToView(p: Point, width: number, height: number): Point {
  return { x: Math.max(0, Math.min(width, p.x)), y: Math.max(0, Math.min(height, p.y)) };
}

export interface Glide extends Point {
  vx: number;
  vy: number;
}

/** 놓은 뒤 던진 속도로 미끄러지다 멈춥니다. 속도가 2px/초 아래면 그대로 둡니다. */
export function glide(g: Glide, dt: number): Glide {
  if (Math.abs(g.vx) <= 2 && Math.abs(g.vy) <= 2) return g;
  const k = Math.exp(-dt * 5.5);
  return { x: g.x + g.vx * dt, y: g.y + g.vy * dt, vx: g.vx * k, vy: g.vy * k };
}

/** 화살표 키 한 번에 옮기는 거리. Shift를 함께 누르면 크게 옮깁니다. */
export function keyStep(key: string, shift: boolean): Point | null {
  const d = shift ? 96 : 24;
  switch (key) {
    case 'ArrowLeft':
      return { x: -d, y: 0 };
    case 'ArrowRight':
      return { x: d, y: 0 };
    case 'ArrowUp':
      return { x: 0, y: -d };
    case 'ArrowDown':
      return { x: 0, y: d };
    default:
      return null;
  }
}

/** 잡을 수 있는 반지름(px): 레퍼런스의 max(26, 8.6 × 배율) */
export function grabRadius(scale: number): number {
  return Math.max(26, scale * 8.6);
}

/** 느릴 때 낮추는 해상도 단계(레퍼런스의 1 → 0.8 → 0.64) */
export const QUALITY = [1, 0.8, 0.64] as const;

export interface Pace {
  /** 지금 해상도 단계(QUALITY의 칸) */
  level: number;
  slow: number;
  frames: number;
  time: number;
}

export const newPace = (): Pace => ({ level: 0, slow: 0, frames: 0, time: 0 });

/**
 * 프레임 시간으로 해상도 단계를 정합니다: 50프레임 평균이 23.5ms를 두 번 이어서 넘으면 한 단계 낮춥니다.
 * 단계가 바뀌었으면 true를 돌려줍니다.
 */
export function paceFrame(p: Pace, dt: number): boolean {
  if (dt <= 0) return false;
  p.time += dt;
  if (++p.frames < 50) return false;
  const late = p.time / p.frames > 0.0235;
  p.frames = 0;
  p.time = 0;
  if (!late) {
    p.slow = 0;
    return false;
  }
  if (++p.slow < 2 || p.level >= QUALITY.length - 1) return false;
  p.level++;
  p.slow = 0;
  return true;
}
