import { describe, expect, it } from 'vitest';

import { FLOATS, Strands } from './strands';

const hole = { x: 0, y: 0 };

describe('삼킨 조각의 그물', () => {
  it('세로 자리를 문서 좌표로 적고, 가까운 쪽이 먼저 떨어진다', () => {
    const strands = new Strands();
    strands.add({ x: 100, y: 50, w: 260, h: 52 }, hole, 10, false, 700);
    let data = new Float32Array();
    strands.send((all, from, count) => (data = all.slice(from, from + count)));
    expect(data).toHaveLength(strands.vertexCount * FLOATS);
    expect(data[1]).toBe(750);
    const last = data.length - FLOATS;
    // 셋째 값은 떨어지기 시작하는 시각입니다.
    expect(data[2]).toBeLessThan(data[last + 2]!);
    expect(strands.longest()).toBeCloseTo(1.05 + Math.hypot(230, 76) / 900, 4);
    expect(strands.lastFall).toBeGreaterThan(12);
  });

  it('보낸 것은 다시 보내지 않고, 비우면 처음부터 센다', () => {
    const strands = new Strands();
    strands.add({ x: 10, y: 10, w: 30, h: 10 }, hole, 0, true, 0);
    const counts: number[] = [];
    const note = (_: unknown, from: number, count: number) => counts.push(from, count);
    strands.sendIndices(note);
    strands.sendIndices(note);
    expect(counts).toEqual([0, strands.indexCount]);
    strands.send(note);
    strands.send(note);
    expect(counts).toHaveLength(4);
    strands.clear();
    expect(strands.indexCount).toBe(0);
  });

  it('자리가 모자라면 더하지 않는다', () => {
    const strands = new Strands();
    for (let i = 0; i < 80; i++) {
      strands.add({ x: 0, y: 0, w: 900, h: 900 }, hole, 0, false, 0);
    }
    const full = strands.vertexCount;
    strands.add({ x: 0, y: 0, w: 900, h: 900 }, hole, 0, false, 0);
    expect(strands.vertexCount).toBe(full);
    expect(full).toBeLessThanOrEqual(320_000);
  });
});
