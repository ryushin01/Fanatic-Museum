#!/usr/bin/env node
/**
 * 로컬 보관함(기본 ~/Documents/Archive/Database/Fanatic-Museum/<slug>/)의 원본에서 작품마다 이미지를 골라
 * 화면용 WebP 변환본(public/media/<slug>/)과 목록(public/media/index.json)을 만듭니다.
 *
 * - <slug>/ 폴더에 직접 넣은 1.png, 2.jpg … 가 있으면 가장 앞에 둡니다(파일만 넣으면 교체, manifest.jsonl 불필요).
 * - 원본 순서(출처의 점수순)를 따르되, 한 출처에 쏠리지 않게 출처를 번갈아 고릅니다.
 * - 너비 640·1280·2048 세 가지를 만들고, 원본보다 크게 늘리지 않습니다.
 * - 이미 만든 변환본은 건너뜁니다.
 * - 원본을 백업으로 옮겨 보관함에 없어도, 변환본이 남아 있는 이미지는 목록에 그대로 둡니다.
 *
 * 사용: node scripts/media/build-variants.mjs [--per-work 24]
 */
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { availableEntries } from './available.mjs';
import { manualEntries } from './manual-files.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ORIGINALS =
  process.env.FANATIC_MEDIA_DIR ??
  join(homedir(), 'Documents', 'Archive', 'Database', 'Fanatic-Museum');
const OUT = join(ROOT, 'public', 'media');
const WIDTHS = [640, 1280, 2048];

const args = process.argv.slice(2);
const perWorkIndex = args.indexOf('--per-work');
const PER_WORK = perWorkIndex >= 0 ? Number(args[perWorkIndex + 1]) : 24;

const exists = (path) =>
  stat(path).then(
    () => true,
    () => false,
  );

function sourceOf(key) {
  return key.split('-')[0];
}

/** 출처(yandere, safebooru, steam)를 번갈아 가며 고릅니다. */
function interleave(entries, limit) {
  const groups = new Map();
  for (const entry of entries) {
    const source = sourceOf(entry.key);
    if (!groups.has(source)) groups.set(source, []);
    groups.get(source).push(entry);
  }
  const picked = [];
  while (picked.length < limit && [...groups.values()].some((g) => g.length)) {
    for (const group of groups.values()) {
      const next = group.shift();
      if (next) picked.push(next);
      if (picked.length >= limit) break;
    }
  }
  return picked;
}

async function readManifest(slug) {
  const text = await readFile(join(ORIGINALS, slug, 'manifest.jsonl'), 'utf8').catch(() => '');
  return text
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

async function main() {
  // 보관함이 없을 때 빈 목록을 써 버리면 로컬 이미지가 조용히 사라지므로, 목록을 그대로 두고 멈춥니다.
  if (!(await exists(ORIGINALS))) {
    console.error(
      `보관함 폴더가 없습니다: ${ORIGINALS}\n보관함을 이 위치로 옮기거나 FANATIC_MEDIA_DIR로 위치를 알려 주세요. public/media/index.json은 그대로 둡니다.`,
    );
    process.exit(1);
  }
  // 폴더가 아니거나 읽을 수 없으면 빈 보관함으로 여기지 않고, 목록을 그대로 둔 채 멈춥니다.
  const entries = await readdir(ORIGINALS, { withFileTypes: true }).catch((error) => {
    console.error(
      `보관함 폴더를 읽지 못했습니다: ${ORIGINALS} (${error.code ?? error.message})\npublic/media/index.json은 그대로 둡니다.`,
    );
    process.exit(1);
  });
  const slugs = entries.filter((d) => d.isDirectory()).map((d) => d.name);
  const index = {};
  // 지난번에 만든 목록. 원본을 백업으로 옮긴 이미지는 여기 적힌 변환본을 그대로 씁니다.
  const previous = await readFile(join(OUT, 'index.json'), 'utf8').then(JSON.parse, () => ({}));

  for (const slug of slugs) {
    const files = new Set(await readdir(join(ORIGINALS, slug)));
    // 지난 목록의 이미지 가운데 변환본 파일이 실제로 남아 있는 것만 다시 쓸 수 있습니다.
    const kept = new Map();
    for (const image of previous[slug] ?? []) {
      if (await exists(join(ROOT, 'public', image.src))) kept.set(image.key, image);
    }
    const entries = (await readManifest(slug)).filter((e) => !e.file.endsWith('.gif'));
    // 순서를 먼저 정한 뒤에 쓸 수 있는 것만 남깁니다(거른 뒤에 번갈아 고르면 대표 이미지가 바뀜).
    const ordered = availableEntries(interleave(entries, entries.length), files, kept);
    // 직접 넣은 이미지(1.png, 2.jpg …)가 있으면 받은 이미지보다 앞에 두어 대표 이미지가 됩니다.
    const manual = await manualEntries(join(ORIGINALS, slug));
    const picked = [...manual, ...ordered.slice(0, Math.max(PER_WORK - manual.length, 0))];
    const images = [];
    await mkdir(join(OUT, slug), { recursive: true });

    for (const entry of picked) {
      // 원본이 보관함에 없으면 새로 변환할 수 없으므로 남아 있는 변환본을 그대로 씁니다.
      if (!files.has(entry.file)) {
        images.push(kept.get(entry.key));
        continue;
      }
      try {
        const input = join(ORIGINALS, slug, entry.file);
        const meta = await sharp(input).metadata();
        const widths = WIDTHS.filter((w) => w <= meta.width);
        if (!widths.length) widths.push(meta.width);
        const variants = [];
        for (const width of widths) {
          const name = `${entry.key}-${width}.webp`;
          const target = join(OUT, slug, name);
          if (!(await exists(target))) {
            await sharp(input).rotate().resize({ width }).webp({ quality: 80 }).toFile(target);
          }
          variants.push({ width, src: `/media/${slug}/${name}` });
        }
        const largest = variants.at(-1);
        images.push({
          key: entry.key,
          kind: { steam: 'screenshot', kyobo: 'cover' }[sourceOf(entry.key)] ?? 'illustration',
          src: largest.src,
          srcSet: variants.map((v) => `${v.src} ${v.width}w`).join(', '),
          width: largest.width,
          height: Math.round((meta.height / meta.width) * largest.width),
          sourcePage: entry.page ?? null,
          origin: entry.origin ?? null,
        });
      } catch (error) {
        console.warn(`${slug}/${entry.file} 변환 실패: ${error.message}`);
      }
    }
    index[slug] = images;
    console.log(`${slug}: ${images.length}장`);
  }

  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, 'index.json'), JSON.stringify(index, null, 2));
}

main();
