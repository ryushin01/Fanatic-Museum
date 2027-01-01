/*
 * 빛이 블랙홀 곁에서 휘는 정도. 레퍼런스("Event Horizon")의 계산을 그대로 옮겼습니다.
 * 단위: G = c = M = 1. 빛의 길은 u = 1/r에 대해 u'' = 3u² − u를 따릅니다(슈바르츠실트).
 * 화면에서는 이 길이 단위 1이 배율 s(px)로 그려집니다.
 */

/** 그림자 반지름(충돌 매개변수 √27). 이 안쪽에서 오는 빛은 없습니다. */
export const BC = Math.sqrt(27);
/** 원반 표가 덮는 충돌 매개변수 상한 */
export const BMU = 40;
/** 휨 각 표가 덮는 충돌 매개변수 상한 */
const BMA = 96;
/** 페이지가 블랙홀 뒤에 놓인 거리 */
export const DIST = 50;
/** 원반 표가 덮는 각도 상한 */
export const PHIM = 3 * Math.PI + 0.2;
/** 원반 표 크기(충돌 매개변수 칸 × 각도 칸) */
export const NB = 512;
export const NP = 256;
/** 휨 각 표 크기 */
export const NA = 1024;
/** 아인슈타인 반지름: 바로 뒤의 점이 고리로 보이는 곳 */
export const THE = 2 * Math.sqrt(DIST);
/** 휨이 줄어들기 시작하는 곳과 0이 되는 곳. 이 바깥은 페이지가 그대로 보입니다. */
export const TAPER0 = 1.5 * THE;
export const TAPER1 = 3 * THE;
/** 이 안쪽은 페이지 대신 바탕색으로 덮입니다(레퍼런스 셰이더의 0.88). */
export const INNER = 0.88 * THE;

export interface LightTables {
  /** 원반을 그릴 때 쓰는 표: (충돌 매개변수, 돌아간 각도) → u = 1/r. 삼켜졌으면 10, 빠져나갔으면 −1 */
  tab: Float32Array;
  /** 충돌 매개변수 → 빛이 꺾인 각도(라디안, 최대 12) */
  al: Float32Array;
}

/** 4차 룽게-쿠타 한 걸음 */
function rk(u: number, v: number, h: number): [number, number] {
  const k1u = v;
  const k1v = 3 * u * u - u;
  const u2 = u + 0.5 * h * k1u;
  const v2 = v + 0.5 * h * k1v;
  const k2u = v2;
  const k2v = 3 * u2 * u2 - u2;
  const u3 = u + 0.5 * h * k2u;
  const v3 = v + 0.5 * h * k2v;
  const k3u = v3;
  const k3v = 3 * u3 * u3 - u3;
  const u4 = u + h * k3u;
  const v4 = v + h * k3v;
  const k4u = v4;
  const k4v = 3 * u4 * u4 - u4;
  return [
    u + (h / 6) * (k1u + 2 * k2u + 2 * k3u + k4u),
    v + (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v),
  ];
}

/** 원반 표. 충돌 매개변수마다 빛을 적분해 각도 칸마다 u를 적습니다. */
export function buildDiskTable(): Float32Array {
  const tab = new Float32Array(NB * NP);
  const SUB = 6;
  const h = PHIM / NP / SUB;
  for (let i = 0; i < NB; i++) {
    const b = ((i + 0.5) / NB) * BMU;
    let u = 0;
    let v = 1 / b;
    // 0: 가는 중, 1: 삼켜짐, 2: 빠져나감
    let state = 0;
    for (let j = 0; j < NP; j++) {
      const n = j === 0 ? SUB / 2 : SUB;
      for (let s = 0; s < n && state === 0; s++) {
        [u, v] = rk(u, v, h);
        if (u > 0.5) state = 1;
        else if (u < 0) state = 2;
      }
      tab[j * NB + i] = state === 0 ? u : state === 1 ? 10 : -1;
    }
  }
  return tab;
}

/**
 * 휨 각 표. 그림자 가까이를 촘촘히 보려고 칸을 세제곱으로 나눕니다.
 * 다 만드는 데 수십 ms가 걸려, 화면을 막지 않게 from~to 칸만 나눠 채울 수 있습니다.
 */
export function buildDeflectionTable(al = new Float32Array(NA), from = 0, to = NA): Float32Array {
  const ha = 0.0015;
  for (let i = from; i < to; i++) {
    const t = (i + 0.5) / NA;
    const b = BC + (BMA - BC) * t * t * t;
    let u = 0;
    let v = 1 / b;
    let phi = 0;
    for (;;) {
      const before = u;
      [u, v] = rk(u, v, ha);
      phi += ha;
      if (u < 0) {
        // 빠져나간 순간을 걸음 안에서 보간합니다.
        phi -= (ha * -u) / (before - u);
        break;
      }
      if (u > 0.5 || phi > 40) {
        phi = Math.PI + 12;
        break;
      }
    }
    al[i] = Math.min(phi - Math.PI, 12);
  }
  return al;
}

export function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** 충돌 매개변수 b에서 빛이 꺾인 각도 */
export function alphaAt(al: Float32Array, b: number): number {
  if (b <= BC) return 12;
  const t = Math.cbrt(Math.min(1, (b - BC) / (BMA - BC))) * NA - 0.5;
  const i = Math.max(0, Math.min(NA - 2, Math.floor(t)));
  const f = Math.min(1, Math.max(0, t - i));
  return al[i]! * (1 - f) + al[i + 1]! * f;
}

/**
 * 화면 반지름 b에 보이는 빛이 페이지의 어느 반지름에서 왔는지(같은 방향, 음수면 블랙홀 건너편).
 * 레퍼런스 셰이더와 같이 꺾인 각을 1.3에서 자릅니다.
 */
export function betaAt(al: Float32Array, b: number): number {
  const a = Math.min(alphaAt(al, b) * (1 - smooth(TAPER0, TAPER1, b)), 1.3);
  return b / Math.cos(a) - DIST * Math.tan(a);
}

/** 렌즈 안에서 화면이 가장 많이 밀리는 거리(길이 단위). 변위 지도의 눈금이 됩니다. */
export function maxShift(al: Float32Array): number {
  let max = 0;
  for (let b = INNER; b < TAPER1; b += 0.05) max = Math.max(max, Math.abs(betaAt(al, b) - b));
  return max;
}

export interface Hole {
  /** 블랙홀 가운데(px) */
  x: number;
  y: number;
  /** 배율: 길이 단위 1이 몇 px인지. 0.4 아래면 꺼진 것으로 봅니다. */
  s: number;
}

/**
 * 화면의 점 (x, y)에 보이는 빛이 페이지의 어디에서 왔는지 돌려줍니다.
 * 렌즈 밖이면 그 점 그대로, 페이지가 보이지 않는 안쪽이면 null입니다.
 */
export function sourceOf(
  al: Float32Array,
  hole: Hole,
  x: number,
  y: number,
): [number, number] | null {
  const { s } = hole;
  if (s < 0.4) return [x, y];
  const dx = x - hole.x;
  const dy = y - hole.y;
  const bp = Math.hypot(dx, dy);
  const b = bp / s;
  if (b >= TAPER1) return [x, y];
  if (b <= BC) return null;
  const a = alphaAt(al, b) * (1 - smooth(TAPER0, TAPER1, b));
  if (a > 1.2) return null;
  const beta = b / Math.cos(a) - DIST * Math.tan(a);
  const k = (beta * s) / bp;
  return [hole.x + dx * k, hole.y + dy * k];
}

/**
 * 변위 지도(한 변 n칸, RGBA). 가운데가 블랙홀, 가장자리가 TAPER1입니다.
 * R·G에 x·y로 밀 거리(−1~1을 0~255로)를, A에 렌즈 안쪽인지(가장자리에서 옅어짐)를 적습니다.
 * SVG 필터가 이 그림을 읽어 화면을 밉니다.
 */
export function buildShiftMap(al: Float32Array, n: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(n * n * 4);
  const max = maxShift(al);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const ux = ((i + 0.5) / n) * 2 - 1;
      const uy = ((j + 0.5) / n) * 2 - 1;
      const q = Math.hypot(ux, uy);
      const b = q * TAPER1;
      const o = (j * n + i) * 4;
      let d = 0;
      if (b < TAPER1) {
        // 덮이는 안쪽은 경계의 값을 그대로 써 눈금을 아낍니다.
        const at = Math.max(b, INNER);
        d = (betaAt(al, at) - at) / max;
      }
      const ex = q > 0 ? ux / q : 0;
      const ey = q > 0 ? uy / q : 0;
      data[o] = Math.round(127.5 + 127.5 * d * ex);
      data[o + 1] = Math.round(127.5 + 127.5 * d * ey);
      data[o + 2] = 128;
      data[o + 3] = Math.round(255 * (1 - smooth(0.9 * TAPER1, 0.995 * TAPER1, b)));
    }
  }
  return data;
}
