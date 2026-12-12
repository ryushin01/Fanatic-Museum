/**
 * 받은 목록(원장)과 전체 재탐색 시점을 다루는 함수 모음.
 * 이미지 폴더를 지우거나 백업해 옮겨도 이미 받은 이미지를 다시 받지 않도록,
 * 받은 이미지의 key를 폴더 밖 <미디어 폴더>/.ledger/에 한 줄씩 적습니다.
 */
import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

// 전체 탐색을 다시 시작하는 간격(3일)
export const RESCAN_MS = 3 * 24 * 60 * 60 * 1000;

// 하위 폴더 구분 /는 __로 바꿔 한 파일로 둡니다.
export const ledgerFile = (mediaDir, slug) =>
  join(mediaDir, '.ledger', `${slug.replaceAll('/', '__')}.txt`);

export async function readLedger(mediaDir, slug) {
  const text = await readFile(ledgerFile(mediaDir, slug), 'utf8').catch(() => '');
  return text.split('\n').filter(Boolean);
}

export async function appendLedger(mediaDir, slug, keys) {
  if (!keys.length) return;
  await mkdir(join(mediaDir, '.ledger'), { recursive: true });
  await appendFile(ledgerFile(mediaDir, slug), `${keys.join('\n')}\n`);
}

/**
 * 완료 표시와 쪽 번호를 지우고 처음부터 다시 훑을 때인지 판단합니다.
 * 훑는 도중에 멈춘 경우(scanStartedAt이 completedAt보다 늦음)에는 이어서 하도록 false입니다.
 */
export function shouldRescan(state, now, intervalMs = RESCAN_MS) {
  const unfinished =
    Boolean(state.scanStartedAt) && (!state.completedAt || state.completedAt < state.scanStartedAt);
  if (unfinished) return false;
  return !state.completedAt || now - state.completedAt > intervalMs;
}
