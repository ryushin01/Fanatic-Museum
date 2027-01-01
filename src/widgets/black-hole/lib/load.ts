import { buildDeflectionTable, buildDiskTable, NA } from '../model/physics';

import { createEngine } from './engine';
import type { Engine, EngineOptions, EngineParts } from './engine';
import { createLens } from './lens-filter';
import { createLayers } from './renderer';

/** 한 번에 걸 수 있는 필터 수(렌즈가 동시에 걸치는 구획 수의 상한) */
const SLOTS = 6;

const pause = () => new Promise<void>((resolve) => setTimeout(resolve));

export type LoadOptions = Pick<EngineOptions, 'reduced' | 'roots' | 'anchor'>;

/**
 * 표를 만들고 그리기·굽히기 쪽을 붙여 엔진을 만듭니다.
 * 휨 각 표는 수십 ms가 걸려, 화면이 멈추지 않게 여덟 번에 나눠 만듭니다.
 */
export async function loadEngine(
  parts: EngineParts & { defs: SVGSVGElement },
  options: LoadOptions,
): Promise<Engine> {
  const al = new Float32Array(NA);
  for (let from = 0; from < NA; from += NA / 8) {
    buildDeflectionTable(al, from, from + NA / 8);
    await pause();
  }
  const tab = buildDiskTable();
  await pause();
  const layers = createLayers(parts.multiply, parts.add, { tab, al });
  const lens = createLens(parts.defs, al, SLOTS);
  return createEngine(parts, { ...options, layers, lens, al });
}
