import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { linkExisting } from './link-existing.mjs';

let dir;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'link-existing-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('linkExisting', () => {
  it('원본이 있으면 하드 링크를 만든다', async () => {
    await writeFile(join(dir, 'a.jpg'), 'image');

    const result = await linkExisting(join(dir, 'a.jpg'), join(dir, 'b.jpg'));

    expect(result).toBe('linked');
    expect(await readFile(join(dir, 'b.jpg'), 'utf8')).toBe('image');
  });

  it('같은 자리에 이미 파일이 있으면 중복으로 본다', async () => {
    await writeFile(join(dir, 'a.jpg'), 'image');
    await writeFile(join(dir, 'b.jpg'), 'image');

    expect(await linkExisting(join(dir, 'a.jpg'), join(dir, 'b.jpg'))).toBe('duplicate');
  });

  it('원본을 보관함 밖으로 옮겼으면 다시 받지 않도록 moved를 돌려준다', async () => {
    expect(await linkExisting(join(dir, 'gone.jpg'), join(dir, 'b.jpg'))).toBe('moved');
  });

  it('원본은 있는데 받을 폴더가 없는 오류는 그대로 던진다', async () => {
    await writeFile(join(dir, 'a.jpg'), 'image');

    await expect(linkExisting(join(dir, 'a.jpg'), join(dir, 'no-dir', 'b.jpg'))).rejects.toThrow();
  });
});
