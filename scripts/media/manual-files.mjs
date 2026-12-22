/**
 * 보관함 <slug>/ 폴더에 사람이 직접 넣은 이미지(1.png, 2.jpg …)를 골라 냅니다.
 * 다운로더가 받은 파일은 manifest.jsonl에 적히고 이름이 "출처-번호" 꼴이라,
 * 이름이 숫자 하나뿐인 파일만 직접 넣은 것으로 봅니다(.DS_Store·manifest·받다 만 파일은 걸러짐).
 */
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const MANUAL = /^(\d+)\.(png|jpe?g|webp)$/i;

/** 파일 이름 목록에서 직접 넣은 이미지만, 이름의 숫자 순서(2 < 10)로 돌려줍니다. */
export function pickManualFiles(names) {
  return names
    .flatMap((name) => {
      const order = MANUAL.exec(name)?.[1];
      return order === undefined ? [] : [{ name, order: Number(order) }];
    })
    .sort((a, b) => a.order - b.order)
    .map((file) => file.name);
}

/**
 * 직접 넣은 이미지를 build-variants가 쓰는 항목({ key, file })으로 바꿉니다.
 * 키에 내용 해시를 넣어 두면, 같은 이름(1.png)에 다른 그림을 바꿔 넣을 때 변환본도 새로 만들어집니다.
 */
export async function manualEntries(dir) {
  const names = await readdir(dir).catch(() => []);
  return Promise.all(
    pickManualFiles(names).map(async (file) => {
      const hash = createHash('sha1')
        .update(await readFile(join(dir, file)))
        .digest('hex')
        .slice(0, 8);
      return { key: `manual-${parseInt(file, 10)}-${hash}`, file };
    }),
  );
}
