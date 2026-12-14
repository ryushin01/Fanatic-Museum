import { describe, expect, it } from 'vitest';

import { makeWork } from '@/shared/lib/test/fixtures';

import { nextSort, sortWorks, type SortState } from './sort';

const rows = [
  { ...makeWork({ slug: 'b', number: 2, title: '브레이커', firstReleased: 2007 }), status: '초안' },
  { ...makeWork({ slug: 'a', number: 1, title: '소드 아트 온라인' }), status: '공개' },
  {
    ...makeWork({ slug: 'c', number: 3, title: '가면라이더', firstReleased: 1987 }),
    status: '숨김',
  },
] as const;
const slugs = (sort: SortState) => sortWorks(rows, sort).map((work) => work.slug);

describe('sortWorks', () => {
  it('번호·제목·상태를 오름차순과 내림차순으로 늘어놓고 원본은 바꾸지 않는다', () => {
    expect(slugs({ key: 'number', direction: 'ascending' })).toEqual(['a', 'b', 'c']);
    expect(slugs({ key: 'number', direction: 'descending' })).toEqual(['c', 'b', 'a']);
    expect(slugs({ key: 'title', direction: 'ascending' })).toEqual(['c', 'b', 'a']);
    // 상태는 공개 → 초안 → 숨김 순서(WORK_STATUSES)
    expect(slugs({ key: 'status', direction: 'ascending' })).toEqual(['a', 'b', 'c']);
    expect(rows.map((work) => work.slug)).toEqual(['b', 'a', 'c']);
  });

  it('연도가 없는 소장품은 어느 방향이든 맨 뒤에 둔다', () => {
    const base = makeWork({ slug: 'a', number: 1 });
    const list = [
      { ...base, slug: 'none', number: 1, firstReleased: undefined, status: '공개' as const },
      { ...base, slug: 'old', number: 2, firstReleased: 1987, status: '공개' as const },
      { ...base, slug: 'new', number: 3, firstReleased: 2007, status: '공개' as const },
    ];
    const order = (direction: SortState['direction']) =>
      sortWorks(list, { key: 'firstReleased', direction }).map((work) => work.slug);
    expect(order('ascending')).toEqual(['old', 'new', 'none']);
    expect(order('descending')).toEqual(['new', 'old', 'none']);
  });
});

describe('nextSort', () => {
  it('같은 열을 다시 누르면 방향을 뒤집고, 다른 열은 오름차순부터 시작한다', () => {
    const start: SortState = { key: 'number', direction: 'ascending' };
    expect(nextSort(start, 'number')).toEqual({ key: 'number', direction: 'descending' });
    expect(nextSort(start, 'title')).toEqual({ key: 'title', direction: 'ascending' });
  });
});
