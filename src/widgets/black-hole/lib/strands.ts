/*
 * 삼킨 조각의 그물. 네모 하나를 잘게 나눈 꼭짓점마다 떨어지기 시작하는 시각과 걸리는 시간을 적어 두면,
 * 셰이더가 저마다의 소용돌이로 떨어뜨립니다(레퍼런스의 tear). 가까운 쪽이 먼저 떨어져 글자가 실처럼 늘어납니다.
 */
import type { Rect } from './renderer';

export const FLOATS = 6;
export const MAX_VERTICES = 320_000;
export const MAX_INDICES = MAX_VERTICES * 6;

type Sender<T> = (data: T, from: number, count: number) => void;

export class Strands {
  private readonly vertices = new Float32Array(MAX_VERTICES * FLOATS);
  private readonly indices = new Uint32Array(MAX_INDICES);
  private sentVertices = 0;
  private sentIndices = 0;
  vertexCount = 0;
  indexCount = 0;
  /** 마지막 조각까지 다 떨어지는 시각 */
  lastFall = 0;

  clear() {
    this.vertexCount = this.indexCount = this.sentVertices = this.sentIndices = 0;
  }

  /** 네모를 그물로 만듭니다. 자리가 모자라면 만들지 않습니다. r은 화면 좌표, 적는 값의 y는 문서 좌표입니다. */
  add(r: Rect, hole: { x: number; y: number }, now: number, slow: boolean, scroll: number) {
    const cs = Math.max(2.6, Math.sqrt((r.w * r.h) / 5200));
    const nx = Math.max(1, Math.round(r.w / cs));
    const ny = Math.max(1, Math.round(r.h / cs));
    if (
      this.vertexCount + (nx + 1) * (ny + 1) > MAX_VERTICES ||
      this.indexCount + nx * ny * 6 > MAX_INDICES
    ) {
      return;
    }
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const dist = Math.hypot(cx - hole.x, cy - hole.y);
    const dur = (slow ? 1.7 : 1.05) + Math.min(1.1, dist / 900);
    const qx = Math.max(r.x, Math.min(hole.x, r.x + r.w));
    const qy = Math.max(r.y, Math.min(hole.y, r.y + r.h));
    const nearest = Math.hypot(qx - hole.x, qy - hole.y);
    const span = Math.hypot(r.w, r.h) + 1;
    const phase = Math.random() * 6.28;
    const base = this.vertexCount;
    const angC = Math.atan2(cy - hole.y, cx - hole.x);
    const K = Math.max(60, dist) / 3.1;
    const off = Math.random() * 100;
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const o = this.vertexCount * FLOATS;
        const x = r.x + (r.w * i) / nx;
        const y = r.y + (r.h * j) / ny;
        const near = Math.hypot(x - hole.x, y - hole.y);
        const ang = Math.atan2(y - hole.y, x - hole.x);
        // 이웃한 방향끼리 조금씩 다르게 떠나, 한 장이 여러 가닥으로 갈라집니다.
        const lag = (Math.max(0, near - nearest) / span) * 0.7 + 0.012 * Math.sin(ang * 7 + phase);
        let da = ang - angC;
        da -= Math.round(da / 6.2831853) * 6.2831853;
        this.vertices.set(
          [x, y + scroll, now + 0.06 + lag, dur, Math.max(0, near - nearest) / span, off + da * K],
          o,
        );
        this.vertexCount++;
      }
    }
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const a = base + j * (nx + 1) + i;
        const c = a + nx + 1;
        this.indices.set([a, a + 1, c, a + 1, c + 1, c], this.indexCount);
        this.indexCount += 6;
      }
    }
    this.lastFall = Math.max(this.lastFall, now + dur + 1.2);
  }

  /** 가장 오래 걸리는 조각의 시간(돌려주기가 끝나는 때를 정할 때 씀) */
  longest(): number {
    let max = 0;
    for (let i = 0; i < this.vertexCount; i += 97) {
      max = Math.max(max, this.vertices[i * FLOATS + 3]!);
    }
    return max;
  }

  /** 아직 보내지 않은 꼭짓점만 넘깁니다. */
  send(to: Sender<Float32Array>) {
    if (this.sentVertices >= this.vertexCount) return;
    const from = this.sentVertices * FLOATS;
    to(this.vertices, from, this.vertexCount * FLOATS - from);
    this.sentVertices = this.vertexCount;
  }

  sendIndices(to: Sender<Uint32Array>) {
    if (this.sentIndices >= this.indexCount) return;
    to(this.indices, this.sentIndices, this.indexCount - this.sentIndices);
    this.sentIndices = this.indexCount;
  }
}
