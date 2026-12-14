import { WORK_STATUSES, type WorkStatus } from '@/entities/work';

/** 백오피스 소장품 표에서 정렬할 수 있는 열입니다. */
export type SortKey = 'number' | 'title' | 'firstReleased' | 'status';
/** 값은 열 머리글의 `aria-sort`에 그대로 씁니다. */
export type SortDirection = 'ascending' | 'descending';
export interface SortState {
  key: SortKey;
  direction: SortDirection;
}

export const DEFAULT_SORT: SortState = { key: 'number', direction: 'ascending' };

interface SortableWork {
  number: number;
  title: string;
  firstReleased?: number;
  status: WorkStatus;
}

// 제목은 한국어 사전 순서로 비교합니다. 비교기는 한 번만 만들어 다시 씁니다.
const collator = new Intl.Collator('ko');

/** 같은 열을 다시 누르면 방향을 뒤집고, 다른 열을 누르면 오름차순부터 시작합니다. */
export function nextSort(current: SortState, key: SortKey): SortState {
  // 열을 바꾸면 앞 열의 방향을 물려받지 않습니다(처음 누른 열이 내림차순으로 시작하면 헷갈림).
  if (current.key !== key) return { key, direction: 'ascending' };
  return { key, direction: current.direction === 'ascending' ? 'descending' : 'ascending' };
}

/** 고른 열과 방향으로 늘어놓습니다. 원본 배열은 바꾸지 않습니다. */
export function sortWorks<T extends SortableWork>(works: readonly T[], sort: SortState): T[] {
  // 오름차순은 1, 내림차순은 -1을 곱해 같은 비교식으로 방향만 뒤집습니다.
  const sign = sort.direction === 'ascending' ? 1 : -1;
  // toSorted는 새 배열을 돌려주는 안정 정렬이라, 값이 같은 줄은 받은 순서(번호순)를 지킵니다.
  return works.toSorted((a, b) => {
    switch (sort.key) {
      case 'title':
        return collator.compare(a.title, b.title) * sign;
      case 'status':
        // 상태는 글자순이 아니라 공개 → 초안 → 숨김 순서입니다.
        return (WORK_STATUSES.indexOf(a.status) - WORK_STATUSES.indexOf(b.status)) * sign;
      case 'firstReleased':
        // 연도가 없는 소장품은 방향과 상관없이 맨 뒤에 둡니다(빈 값이 맨 앞을 차지하지 않게).
        if (a.firstReleased === undefined || b.firstReleased === undefined) {
          return Number(a.firstReleased === undefined) - Number(b.firstReleased === undefined);
        }
        return (a.firstReleased - b.firstReleased) * sign;
      default:
        // 남은 열은 번호입니다. 소장품 번호는 겹치지 않아 항상 순서가 정해집니다.
        return (a.number - b.number) * sign;
    }
  });
}
