/* 본체를 준비합니다. 빛의 표를 나눠 만들어 화면을 오래 막지 않습니다. */
import { buildDeflectionTable, buildDiskTable, NA } from '../model/physics';

import { createEngine } from './engine';
import type { Engine, EngineOptions, EngineParts } from './engine';
import { loadShaders } from './shaders';

const breathe = () => new Promise((resolve) => setTimeout(resolve));

export async function loadEngine(
  parts: EngineParts,
  options: EngineOptions,
): Promise<Engine | null> {
  // 표를 만드는 동안 함께 받습니다. 못 받으면(연결 끊김) 블랙홀을 켜지 않습니다.
  const loading = loadShaders().catch(() => null);
  const al = new Float32Array(NA);
  const PART = 128;
  for (let from = 0; from < NA; from += PART) {
    buildDeflectionTable(al, from, from + PART);
    await breathe();
  }
  const tab = buildDiskTable();
  // 제목 글꼴이 바뀌면 자리가 어긋나므로 글꼴을 기다립니다.
  await document.fonts.ready;
  const shaders = await loading;
  return shaders && createEngine(parts, options, { tab, al }, shaders);
}
