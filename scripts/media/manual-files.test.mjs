import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { manualEntries, pickManualFiles } from './manual-files.mjs';

let dir;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'manual-files-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('pickManualFiles', () => {
  it('숫자 이름의 이미지만 숫자 순서로 고른다', () => {
    const names = ['10.png', '2.jpg', '1.WEBP', 'manifest.jsonl', '.DS_Store', 'yandere-123.jpg'];

    expect(pickManualFiles(names)).toEqual(['1.WEBP', '2.jpg', '10.png']);
  });

  it('받다 만 파일이나 다른 확장자는 고르지 않는다', () => {
    expect(pickManualFiles(['1.png.part', '2.gif', '3.txt', 'cover.png'])).toEqual([]);
  });
});

describe('manualEntries', () => {
  it('폴더의 직접 넣은 이미지를 순서대로 항목으로 만든다', async () => {
    await writeFile(join(dir, '2.png'), 'b');
    await writeFile(join(dir, '1.png'), 'a');
    await writeFile(join(dir, 'manifest.jsonl'), '{}');

    const entries = await manualEntries(dir);

    expect(entries.map((e) => e.file)).toEqual(['1.png', '2.png']);
    expect(entries[0]?.key).toMatch(/^manual-1-[0-9a-f]{8}$/);
  });

  it('같은 이름에 다른 그림을 넣으면 키가 달라져 변환본이 새로 만들어진다', async () => {
    await writeFile(join(dir, '1.png'), 'old');
    const before = await manualEntries(dir);
    await writeFile(join(dir, '1.png'), 'new');
    const after = await manualEntries(dir);

    expect(after[0]?.key).not.toBe(before[0]?.key);
  });

  it('폴더가 없으면 빈 목록이다', async () => {
    expect(await manualEntries(join(dir, '없는-폴더'))).toEqual([]);
  });
});
