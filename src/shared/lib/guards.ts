/** 배열이 아닌 일반 객체인지 봅니다. 저장소·JSON에서 읽은 값을 검증할 때 씁니다. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
