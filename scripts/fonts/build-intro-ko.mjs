#!/usr/bin/env node
/**
 * 예전 인트로(/intro/classic) 한글 글꼴 민산스(Min Sans, 김진성, SIL OFL 1.1, 눈누 #828)를 쓰는 글자만 남긴 서브셋 WOFF2로 만듭니다.
 *   pnpm fonts:intro-ko
 * 원본(각 약 3MB WOFF)은 눈누 jsDelivr 저장소에서 받아 쓰고 저장소에는 두지 않습니다. 결과는 public/intro-ref/fonts에 씁니다.
 * 한글은 src/pages/intro-classic/ui/intro-classic-page.tsx에 적힌 글자(주석 제외)와 사이트 한글 이름만 모읍니다. 글을 바꿔 새 글자가 생기면 다시 실행하세요
 * (없는 글자는 뒤따르는 글꼴로 그려집니다). 원본 이름표에 예약 글꼴 이름(RFN)이 없어 서브셋을 만들 수 있습니다.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import subsetFont from 'subset-font';

import { site } from '../../src/shared/config/site.ts';
import { stripComments } from './visible-text.mjs';

const BASE = 'https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_2201-2@1.0';
const FACES = [
  { source: `${BASE}/MinSans-Regular.woff`, out: 'min-sans-ko-400.woff2' },
  { source: `${BASE}/MinSans-Bold.woff`, out: 'min-sans-ko-700.woff2' },
];
const OUT_DIR = join(process.cwd(), 'public', 'intro-ref', 'fonts');
const TEXT_FILE = join(
  process.cwd(),
  'src',
  'pages',
  'intro-classic',
  'ui',
  'intro-classic-page.tsx',
);

export function hangulOf(text) {
  return [...new Set([...text].filter((c) => /[ㄱ-ㆎ가-힣]/.test(c)))].sort().join('');
}

async function main() {
  // 부제의 사이트 한글 이름({site.koreanName})은 설정 파일에서 오므로 따로 더합니다.
  const text = stripComments(await readFile(TEXT_FILE, 'utf8'), TEXT_FILE) + site.koreanName;
  const chars = hangulOf(text);
  for (const { source, out } of FACES) {
    const res = await fetch(source);
    if (!res.ok) throw new Error(`원본을 받지 못했습니다: ${source} ${res.status}`);
    const buffer = Buffer.from(await res.arrayBuffer());
    const subset = await subsetFont(buffer, chars + ' ', { targetFormat: 'woff2' });
    await writeFile(join(OUT_DIR, out), subset);
    console.log(`${out}: 한글 ${chars.length}자, ${(subset.length / 1024).toFixed(1)}KB`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
