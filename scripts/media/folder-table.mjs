#!/usr/bin/env node
/**
 * 소장품마다 보관함에서 어느 폴더(slug)에 이미지를 넣어야 하는지 적은 표를 만듭니다.
 * 보관함 맨 위에 폴더이름.csv(엑셀에서 열림)로 씁니다. 소장품을 더하거나 slug를 바꾸면 다시 실행합니다.
 *
 * 사용: pnpm media:folders
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { categories } from '../../src/entities/category/model/categories.ts';
import { works } from '../../src/entities/work/model/works.ts';

const ORIGINALS =
  process.env.FANATIC_MEDIA_DIR ??
  join(homedir(), 'Documents', 'Archive', 'Database', 'Fanatic-Museum');

/** 쉼표·따옴표·줄바꿈이 들어간 값은 따옴표로 감쌉니다. */
const cell = (value) => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);

const categoryName = (slug) => categories.find((c) => c.slug === slug)?.name ?? slug;
// 화면에 쓰기 좋게 홈 폴더는 ~로 줄입니다.
const shown = ORIGINALS.replace(homedir(), '~');

const rows = [
  ['폴더 이름(slug)', '번호', '이름', '원제', '분류', '파일 경로 예시'],
  ...works.map((work) => [
    work.slug,
    String(work.number),
    work.title,
    work.originalTitle ?? '',
    work.categories.map(categoryName).join(' · '),
    `${shown}/${work.slug}/1.png`,
  ]),
];

// 엑셀이 한글을 깨뜨리지 않게 UTF-8 BOM을 붙입니다.
const text = `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\n')}\n`;

await mkdir(ORIGINALS, { recursive: true });
const target = join(ORIGINALS, '폴더이름.csv');
await writeFile(target, text);
console.log(`${works.length}점의 폴더 이름 표를 만들었습니다: ${target}`);
