import type { Work } from '@/shared/api';

/** "글 마루토 후미아키 · 그림 미사키 쿠레히토" */
export function formatCreators(creators: Work['creators']): string {
  return creators.map((c) => `${c.role} ${c.name}`).join(' · ');
}

/** 처음 나온 해 순(같으면 전시 번호순). 해를 모르는 소장품은 뒤로 보냅니다. Array.sort에 넘깁니다. */
export function compareByRelease(
  a: Pick<Work, 'firstReleased' | 'number'>,
  b: Pick<Work, 'firstReleased' | 'number'>,
): number {
  const unknown = Number.MAX_SAFE_INTEGER;
  return (a.firstReleased ?? unknown) - (b.firstReleased ?? unknown) || a.number - b.number;
}
