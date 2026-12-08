/** 운영체제의 움직임 줄이기 설정이 켜져 있는지 봅니다. 브라우저에서만 부릅니다. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
