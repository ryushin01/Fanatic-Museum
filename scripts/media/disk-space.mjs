/**
 * 맥의 남은 공간이 모자라면 비워질 때까지 기다립니다(조회·잠자기·알림은 밖에서 받아 테스트할 수 있게 합니다).
 */

/** 남은 공간이 이보다 적으면 이미지를 받지 않고 기다립니다(기본 20GB, 공통 설정 MIN_FREE_GB로 바꿈). */
export const MIN_FREE_BYTES = 20 * 1000 ** 3;

/**
 * 공통 설정 파일 내용("KEY=값" 줄들)에서 양수 값을 읽습니다. 없거나 올바르지 않으면 fallback.
 * 세 다운로더(art-search, 인물, Fanatic)가 같은 파일(~/Documents/Archive/Database/.tools/downloaders.conf)을 씁니다.
 */
export function parseSetting(text, name, fallback) {
  const match = text.match(new RegExp(`^${name}=(\\S+)`, 'm'));
  const value = match ? Number(match[1]) : Number.NaN;
  return Number.isFinite(value) && value > 0 ? value : fallback;
}
/** 공간이 모자랄 때 다시 확인하는 간격 */
export const SPACE_CHECK_MS = 5 * 60_000;

/**
 * 남은 공간이 minBytes 이상이 될 때까지 intervalMs마다 다시 확인합니다.
 * 처음 모자라는 순간 onWait(free)를, 다시 충분해지면 onResume(기다린 시간 ms)을 한 번씩 부릅니다.
 * @param opts.freeBytes 남은 바이트를 돌려주는 함수(async)
 * @param opts.sleep ms 동안 기다리는 함수(async)
 * @returns 기다린 시간(ms), 기다리지 않았으면 0
 */
export async function waitForFreeSpace({
  freeBytes,
  sleep,
  onWait = () => {},
  onResume = () => {},
  minBytes = MIN_FREE_BYTES,
  intervalMs = SPACE_CHECK_MS,
  now = Date.now,
}) {
  let since = 0;
  let free = await freeBytes();
  while (free < minBytes) {
    if (!since) {
      since = now();
      await onWait(free);
    }
    await sleep(intervalMs);
    free = await freeBytes();
  }
  if (!since) return 0;
  const waited = now() - since;
  await onResume(waited);
  return waited;
}
