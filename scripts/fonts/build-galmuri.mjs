#!/usr/bin/env node
/**
 * 백오피스 한글 글꼴 갈무리11(SIL OFL 1.1, https://galmuri.quiple.dev/)을 쓰는 글자만 남긴 서브셋 WOFF2로 만듭니다.
 *   pnpm fonts:galmuri
 * 원본은 npm 패키지 galmuri@2.40.3의 dist(jsDelivr)에서 받아 두 굵기(400·700)를 public/admin-ref/fonts에 씁니다.
 * 화면에 나올 수 있는 한글은 src/의 글과 백오피스 마크업(public/admin-ref)에서 모읍니다. 글을 바꿔 새 글자가 생기면
 * 다시 실행하세요(없는 글자는 뒤따르는 시스템 글꼴로 그려집니다). 결과 파일만 커밋하고 원본은 저장소에 두지 않습니다.
 */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import subsetFont from 'subset-font';

import { stripComments } from './visible-text.mjs';

const VERSION = '2.40.3';
const FACES = [
  { file: 'Galmuri11.woff2', out: 'galmuri11-400.woff2' },
  { file: 'Galmuri11-Bold.woff2', out: 'galmuri11-700.woff2' },
];
const OUT_DIR = join(process.cwd(), 'public', 'admin-ref', 'fonts');

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])),
  );
  return files.flat();
}

/** 소스·마크업에 적힌 글자(주석 제외) + 영문·숫자·기호(0x20–0x7E)와 자주 쓰는 문장 부호 */
export async function collectChars(root = process.cwd()) {
  const files = [
    ...(await walk(join(root, 'src'))),
    ...(await walk(join(root, 'public', 'admin-ref'))),
  ].filter((f) => /\.(tsx?|css|html|js|json|md)$/.test(f) && !f.includes('.test.'));
  const set = new Set();
  for (const f of files)
    for (const c of stripComments(await readFile(f, 'utf8'), f))
      if (c.charCodeAt(0) > 0x7e) set.add(c);
  const base = Array.from({ length: 0x7e - 0x20 + 1 }, (_, i) =>
    String.fromCharCode(0x20 + i),
  ).join('');
  return base + '·—–…‘’“”←→↑↓×°©' + [...set].filter((c) => /[ㄱ-ㆎ가-힣]/.test(c)).join('');
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const chars = await collectChars();
  for (const { file, out } of FACES) {
    const res = await fetch(`https://cdn.jsdelivr.net/npm/galmuri@${VERSION}/dist/${file}`);
    if (!res.ok) throw new Error(`${file} 받기 실패: ${res.status}`);
    const subset = await subsetFont(Buffer.from(await res.arrayBuffer()), chars, {
      targetFormat: 'woff2',
    });
    await writeFile(join(OUT_DIR, out), subset);
    console.log(`✓ ${out}: ${(subset.length / 1024).toFixed(1)} KB`);
  }
  console.log(
    `글자 ${[...chars].length}자(한글 ${[...chars].filter((c) => c > '\u007f').length}자)`,
  );
}
