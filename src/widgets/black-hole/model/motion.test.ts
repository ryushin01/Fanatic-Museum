import { describe, expect, it } from 'vitest';

import {
  along,
  clampToView,
  driftSpot,
  glide,
  grabRadius,
  keyStep,
  massToScale,
  newPace,
  openingPath,
  paceFrame,
  restSpot,
  scaleForViewport,
  scaleToMass,
} from './motion';
import { THE } from './physics';

const box = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
});

describe('크기', () => {
  it('넓은 화면은 레퍼런스 기본 질량(46), 좁은 화면은 가장 가벼운 값까지 줄인다', () => {
    expect(massToScale(46)).toBeCloseTo(6.78, 2);
    expect(scaleForViewport(1440, 900)).toBeCloseTo(6.78, 2);
    expect(scaleForViewport(390, 844)).toBeCloseTo(3.6, 2);
    expect(scaleForViewport(600, 900)).toBeCloseTo(600 / 115, 5);
  });

  it('배율에서 질량 눈금을 되찾는다', () => {
    expect(scaleToMass(massToScale(46))).toBe(46);
    expect(scaleToMass(3.6)).toBe(0);
    expect(scaleToMass(12)).toBe(100);
    expect(scaleToMass(1)).toBe(0);
  });

  it('잡는 반지름은 max(26, 8.6 × 배율)이다', () => {
    expect(grabRadius(6.78)).toBeCloseTo(58.3, 1);
    expect(grabRadius(1)).toBe(26);
  });
});

describe('자리', () => {
  it('제목 첫 줄의 오른쪽 옆에 쉬고, 화면 오른쪽 60px 안쪽을 넘지 않는다', () => {
    const line = box(8, 225, 344, 50);
    expect(restSpot(line, 1440, 900, 6.78)).toEqual({
      x: 352 + THE * 6.78 * 1.22,
      y: 250,
    });
    expect(restSpot(box(8, 225, 300, 50), 390, 844, 3.6).x).toBe(330);
  });

  it('제목이 없거나 화면 밖이면 화면 오른쪽 위쪽에 둔다', () => {
    const spot = restSpot(null, 1440, 900, 6.78);
    expect(spot.y).toBeCloseTo(342);
    expect(spot.x).toBeCloseTo(1440 - THE * 6.78 * 1.22);
    expect(restSpot(box(8, -400, 300, 50), 1440, 900, 6.78)).toEqual(spot);
  });

  it('첫 등장은 오른쪽 화면 밖에서 시작해 낱말 위를 지나 3.5초에 쉬는 자리에 닿는다', () => {
    const rest = { x: 470, y: 250 };
    const path = openingPath(box(250, 225, 100, 50), rest, 1440, 900, 6.78);
    expect(path[0]![0]).toBeGreaterThan(1440);
    expect(along(path, -1)).toEqual({ x: path[0]![0], y: path[0]![1] });
    const over = along(path, 1.3);
    expect(over.x).toBeCloseTo(312, 5);
    expect(over.y).toBeCloseTo(250, 5);
    expect(along(path, 3.5).x).toBeCloseTo(470, 5);
    expect(along(path, 9)).toEqual(rest);
    // 점 사이는 매끄럽게 이어집니다.
    const mid = along(path, 0.4);
    expect(mid.x).toBeLessThan(path[0]![0]);
    expect(mid.x).toBeGreaterThan(path[1]![0]);
  });

  it('6.5초까지는 제자리에 있다가 천천히 떠다닌다', () => {
    const rest = { x: 470, y: 250 };
    expect(driftSpot(rest, 3, 1440, 900)).toEqual(rest);
    const later = driftSpot(rest, 8, 1440, 900);
    expect(Math.abs(later.x - 470)).toBeLessThanOrEqual(1440 * 0.012);
    expect(later).not.toEqual(rest);
  });

  it('화면 밖으로 나가지 않게 넣는다', () => {
    expect(clampToView({ x: -20, y: 950 }, 1440, 900)).toEqual({ x: 0, y: 900 });
    expect(clampToView({ x: 10, y: 20 }, 1440, 900)).toEqual({ x: 10, y: 20 });
  });
});

describe('놓은 뒤와 키보드', () => {
  it('던진 속도로 미끄러지며 느려지고, 느리면 그대로 있다', () => {
    const next = glide({ x: 0, y: 0, vx: 600, vy: -300 }, 0.016);
    expect(next.x).toBeCloseTo(9.6);
    expect(next.y).toBeCloseTo(-4.8);
    expect(next.vx).toBeLessThan(600);
    const still = { x: 5, y: 5, vx: 1, vy: -2 };
    expect(glide(still, 0.016)).toBe(still);
  });

  it('화살표 키로 24px, Shift와 함께 96px 옮긴다', () => {
    expect(keyStep('ArrowLeft', false)).toEqual({ x: -24, y: 0 });
    expect(keyStep('ArrowRight', true)).toEqual({ x: 96, y: 0 });
    expect(keyStep('ArrowUp', false)).toEqual({ x: 0, y: -24 });
    expect(keyStep('ArrowDown', false)).toEqual({ x: 0, y: 24 });
    expect(keyStep('Enter', false)).toBeNull();
  });
});

describe('해상도 단계', () => {
  it('50프레임 평균이 23.5ms를 두 번 이어서 넘으면 한 단계 낮춘다', () => {
    const pace = newPace();
    const run = (ms: number) => {
      let changed = false;
      for (let i = 0; i < 50; i++) changed = paceFrame(pace, ms / 1000) || changed;
      return changed;
    };
    expect(run(16)).toBe(false);
    expect(run(30)).toBe(false);
    // 한 번 빨라지면 다시 셉니다.
    expect(run(16)).toBe(false);
    expect(run(30)).toBe(false);
    expect(run(30)).toBe(true);
    expect(pace.level).toBe(1);
    run(30);
    expect(run(30)).toBe(true);
    expect(pace.level).toBe(2);
    // 가장 낮은 단계에서는 더 내려가지 않습니다.
    run(30);
    expect(run(30)).toBe(false);
    expect(pace.level).toBe(2);
    expect(paceFrame(pace, 0)).toBe(false);
  });
});
