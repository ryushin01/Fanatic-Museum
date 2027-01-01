import { describe, expect, it } from 'vitest';

import {
  alphaAt,
  BC,
  betaAt,
  buildDeflectionTable,
  buildDiskTable,
  buildShiftMap,
  INNER,
  maxShift,
  NA,
  NB,
  NP,
  smooth,
  sourceOf,
  TAPER1,
  THE,
} from './physics';

const al = buildDeflectionTable();

describe('빛의 휨', () => {
  it('멀리서는 약한 장의 값 4/b에 가깝고, 가까울수록 더 꺾인다', () => {
    expect(alphaAt(al, 80)).toBeCloseTo(4 / 80, 2);
    expect(alphaAt(al, 20)).toBeGreaterThan(4 / 20);
    expect(alphaAt(al, 8)).toBeGreaterThan(alphaAt(al, 20));
  });

  it('그림자 안쪽은 빠져나오지 못한 값(12)이다', () => {
    expect(alphaAt(al, BC)).toBe(12);
    expect(alphaAt(al, 1)).toBe(12);
  });

  it('아인슈타인 반지름 언저리에서 블랙홀 바로 뒤가 보이고, 그 안쪽은 건너편이 뒤집혀 보인다', () => {
    // 강한 장이라 고리는 약한 장의 값(THE)보다 조금 바깥에 생깁니다.
    expect(betaAt(al, THE)).toBeLessThan(0);
    expect(betaAt(al, THE)).toBeGreaterThan(-5);
    expect(betaAt(al, 16)).toBeGreaterThan(0);
    expect(betaAt(al, INNER)).toBeLessThan(betaAt(al, THE));
  });

  it('렌즈 가장자리로 갈수록 덜 밀리고 끝에서는 밀리지 않는다', () => {
    expect(betaAt(al, TAPER1)).toBeCloseTo(TAPER1, 6);
    expect(TAPER1 - 1 - betaAt(al, TAPER1 - 1)).toBeLessThan(0.1);
    expect(maxShift(al)).toBeGreaterThan(THE);
  });

  it('smooth는 0~1 사이에서 매끄럽게 이어진다', () => {
    expect(smooth(0, 1, -1)).toBe(0);
    expect(smooth(0, 1, 0.5)).toBe(0.5);
    expect(smooth(0, 1, 2)).toBe(1);
  });
});

describe('sourceOf', () => {
  const hole = { x: 500, y: 300, s: 6.78 };

  it('꺼져 있거나 렌즈 밖이면 그 점 그대로다', () => {
    expect(sourceOf(al, { ...hole, s: 0 }, 510, 300)).toEqual([510, 300]);
    expect(sourceOf(al, hole, 500 + TAPER1 * 6.78 + 1, 300)).toEqual([
      500 + TAPER1 * 6.78 + 1,
      300,
    ]);
  });

  it('그림자와 그 둘레(페이지가 보이지 않는 곳)는 null이다', () => {
    expect(sourceOf(al, hole, 500, 300 + BC * 6.78 - 1)).toBeNull();
    expect(sourceOf(al, hole, 500 + 6 * 6.78, 300)).toBeNull();
    // 조금 더 바깥은 건너편(블랙홀 반대쪽)에서 온 빛입니다.
    expect(sourceOf(al, hole, 500 + 9 * 6.78, 300)![0]).toBeLessThan(500);
  });

  it('렌즈 안에서는 블랙홀 쪽으로 당겨진 곳을 가리킨다', () => {
    const from = sourceOf(al, hole, 500 + 25 * 6.78, 300);
    expect(from).not.toBeNull();
    expect(from![0]).toBeLessThan(500 + 25 * 6.78);
    expect(from![0]).toBeGreaterThan(500);
    expect(from![1]).toBeCloseTo(300, 6);
  });
});

describe('표와 변위 지도', () => {
  it('휨 각 표를 나눠 채워도 한 번에 만든 것과 같다', () => {
    const parts = new Float32Array(NA);
    buildDeflectionTable(parts, 0, 400);
    buildDeflectionTable(parts, 400, NA);
    expect(Array.from(parts)).toEqual(Array.from(al));
  });

  it('원반 표는 삼켜진 빛(10)과 빠져나간 빛(−1)을 가른다', () => {
    const tab = buildDiskTable();
    expect(tab).toHaveLength(NB * NP);
    // 충돌 매개변수가 작은 빛은 삼켜지고, 큰 빛은 끝까지 가면 빠져나갑니다.
    expect(tab[(NP - 1) * NB + 10]).toBe(10);
    expect(tab[(NP - 1) * NB + NB - 1]).toBe(-1);
    expect(tab[5 * NB + NB - 1]).toBeGreaterThan(0);
  });

  it('변위 지도는 가운데 쪽으로 밀고, 바깥은 투명하다', () => {
    const n = 64;
    const map = buildShiftMap(al, n);
    const at = (i: number, j: number) => (j * n + i) * 4;
    // 오른쪽 가운데: x는 왼쪽(128보다 작음)으로, y는 그대로
    const right = at(Math.round(n * 0.75), n / 2);
    expect(map[right]).toBeLessThan(120);
    expect(Math.abs(map[right + 1]! - 128)).toBeLessThanOrEqual(3);
    expect(map[right + 3]).toBe(255);
    // 아래쪽 가운데: y가 위로
    const bottom = at(n / 2, Math.round(n * 0.75));
    expect(map[bottom + 1]).toBeLessThan(120);
    // 모서리는 렌즈 밖
    expect(map[at(0, 0) + 3]).toBe(0);
    expect(map[at(0, 0)]).toBe(128);
  });
});
