import { describe, expect, it } from 'vitest';

import { along, grabRadius, keyStep, massToScale, openingPath, Pace } from './motion';

describe('블랙홀의 움직임', () => {
  it('질량 눈금을 레퍼런스의 배율로 바꾼다', () => {
    expect(massToScale(0)).toBeCloseTo(3.6);
    expect(massToScale(46)).toBeCloseTo(6.7823, 3);
    expect(massToScale(100)).toBeCloseTo(12);
  });

  it('첫 등장은 오른쪽 밖에서 들어와 낱말에 머물렀다가 쉬는 자리로 간다', () => {
    const word = { left: 200, right: 400, top: 100, width: 200, height: 50 };
    const path = openingPath(word, { x: 700, y: 125 }, 1440, 900, 96);
    expect(along(path, 0)[0]).toBeGreaterThan(1440);
    // 1.3초에는 낱말 너비의 62% 자리입니다.
    expect(along(path, 1.3)[0]).toBeCloseTo(200 + 200 * 0.62);
    expect(along(path, 2.5)[0]).toBeCloseTo(200 + 200 * 0.55);
    expect(along(path, 3.5)).toEqual([700, 125]);
    expect(along(path, 99)).toEqual([700, 125]);
  });

  it('작아져도 손가락으로 잡을 만한 반지름을 지킨다', () => {
    expect(grabRadius(1)).toBe(26);
    expect(grabRadius(10)).toBe(86);
  });

  it('화살표 키만 옮기고, Shift와 함께면 크게 옮긴다', () => {
    expect(keyStep('ArrowLeft', false)).toEqual([-24, 0]);
    expect(keyStep('ArrowRight', true)).toEqual([96, 0]);
    expect(keyStep('ArrowUp', false)).toEqual([0, -24]);
    expect(keyStep('ArrowDown', true)).toEqual([0, 96]);
    expect(keyStep('Enter', false)).toBeNull();
  });
});

describe('Pace', () => {
  const run = (pace: Pace, dt: number, frames: number) =>
    Array.from({ length: frames }, () => pace.frame(dt)).filter(Boolean).length;

  it('제때 그리면 해상도를 낮추지 않는다', () => {
    const pace = new Pace();
    expect(run(pace, 1 / 60, 500)).toBe(0);
    expect(pace.quality).toBe(1);
  });

  it('50프레임 평균이 두 번 이어서 늦으면 한 단계씩 낮추고, 가장 낮은 단계에서 멈춘다', () => {
    const pace = new Pace();
    expect(run(pace, 0.03, 99)).toBe(0);
    expect(run(pace, 0.03, 1)).toBe(1);
    expect(pace.quality).toBe(0.8);
    run(pace, 0.03, 1000);
    expect(pace.quality).toBe(0.64);
  });

  it('중간에 한 번 제때 그리면 다시 센다', () => {
    const pace = new Pace();
    run(pace, 0.03, 50);
    run(pace, 1 / 60, 50);
    expect(run(pace, 0.03, 50)).toBe(0);
    expect(pace.frame(0)).toBe(false);
  });
});
