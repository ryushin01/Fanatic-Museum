#!/usr/bin/env node
/**
 * 인트로(/intro) 한글 글꼴 Black And White Picture(SIL OFL 1.1, Google Fonts)를 쓰는 글자만 남긴 서브셋 WOFF2로 만듭니다.
 *   pnpm fonts:intro-ko
 * 원본(약 9.6MB TTF)은 google/fonts 저장소에서 받아 쓰고 저장소에는 두지 않습니다. 결과는 public/intro-ref/fonts에 씁니다.
 * 한글은 src/pages/intro/ui/intro-page.tsx에 적힌 글자만 모읍니다. 글을 바꿔 새 글자가 생기면 다시 실행하세요
 * (없는 글자는 뒤따르는 글꼴로 그려집니다).
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import subsetFont from 'subset-font';

const SOURCE =
  'https://raw.githubusercontent.com/google/fonts/main/ofl/blackandwhitepicture/BlackAndWhitePicture-Regular.ttf';
const OUT = join(process.cwd(), 'public', 'intro-ref', 'fonts', 'black-and-white-picture-ko.woff2');
const TEXT_FILE = join(process.cwd(), 'src', 'pages', 'intro', 'ui', 'intro-page.tsx');

export function hangulOf(text) {
  return [...new Set([...text].filter((c) => /[ㄱ-ㆎ가-힣]/.test(c)))].sort().join('');
}

async function main() {
  const chars = hangulOf(await readFile(TEXT_FILE, 'utf8'));
  const res = await fetch(SOURCE);
  if (!res.ok) throw new Error(`원본을 받지 못했습니다: ${res.status}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  const out = await subsetFont(buffer, chars + ' ', { targetFormat: 'woff2' });
  await writeFile(OUT, out);
  console.log(`한글 ${chars.length}자, ${(out.length / 1024).toFixed(1)}KB → ${OUT}`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
