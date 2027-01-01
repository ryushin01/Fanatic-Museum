/* 블랙홀을 처음 켤 때만 받는 묶음의 입구. 빛의 표를 나눠 만들어 화면을 오래 막지 않습니다. */
import { buildDeflectionTable, buildDiskTable, NA } from '../model/physics';

import { createEngine } from './engine';
import type { Engine, EngineOptions, EngineParts } from './engine';

const breathe = () => new Promise((resolve) => setTimeout(resolve));

export async function loadEngine(
  parts: EngineParts,
  options: EngineOptions,
): Promise<Engine | null> {
  const al = new Float32Array(NA);
  const PART = 128;
  for (let from = 0; from < NA; from += PART) {
    buildDeflectionTable(al, from, from + PART);
    await breathe();
  }
  const tab = buildDiskTable();
  // 제목 글꼴이 바뀌면 자리가 어긋나므로 글꼴을 기다립니다.
  await document.fonts.ready;
  return createEngine(parts, options, { tab, al });
}
