import { describe, expect, it } from 'vitest';

import type { Work } from '@/shared/api';

import {
  applyEdit,
  draftToEdit,
  parseWorkEdits,
  toDraft,
  validateDraft,
  type WorkDraft,
} from './work-edits';

const work: Work = {
  slug: 'sample',
  number: 1,
  title: '샘플',
  originalTitle: 'サンプル',
  nickname: '샘',
  categories: ['game'],
  creators: [{ role: '제작', name: '누군가' }],
  origin: '일본',
  firstReleased: 2000,
  summary: '소개입니다.',
  notes: ['메모 하나'],
  accent: '#112233',
  related: [],
  images: [],
};

describe('parseWorkEdits', () => {
  it('저장된 값이 없거나 깨졌으면 빈 기록이다', () => {
    expect(parseWorkEdits(null)).toEqual({});
    expect(parseWorkEdits('')).toEqual({});
    expect(parseWorkEdits('{깨짐')).toEqual({});
    expect(parseWorkEdits('[1, 2]')).toEqual({});
  });

  it('올바른 필드만 남기고 나머지는 버린다', () => {
    const raw = JSON.stringify({
      a: {
        title: '제목',
        originalTitle: '原題',
        nickname: '별명',
        summary: '소개',
        firstReleased: 1999,
        notes: ['하나', '둘'],
        status: '초안',
        evil: 1,
      },
      b: { title: 3, notes: [1], status: '없는 상태', firstReleased: '2000' },
      c: 'not-object',
    });
    expect(parseWorkEdits(raw)).toEqual({
      a: {
        title: '제목',
        originalTitle: '原題',
        nickname: '별명',
        summary: '소개',
        firstReleased: 1999,
        notes: ['하나', '둘'],
        status: '초안',
      },
      b: {},
    });
  });

  it('연도를 비운(null) 기록을 읽는다', () => {
    expect(parseWorkEdits(JSON.stringify({ a: { firstReleased: null } }))).toEqual({
      a: { firstReleased: null },
    });
  });
});

describe('applyEdit', () => {
  it('수정이 없으면 원본에 기본 상태(공개)만 붙는다', () => {
    expect(applyEdit(work)).toEqual({ ...work, status: '공개' });
  });

  it('바꾼 필드를 덮어 쓰고 비운 선택 필드는 지운다', () => {
    const edited = applyEdit(work, {
      title: '새 제목',
      originalTitle: '',
      nickname: '',
      firstReleased: null,
      status: '숨김',
    });
    expect(edited.title).toBe('새 제목');
    expect(edited.originalTitle).toBeUndefined();
    expect(edited.nickname).toBeUndefined();
    expect(edited.firstReleased).toBeUndefined();
    expect(edited.status).toBe('숨김');
    expect(edited.summary).toBe('소개입니다.');
  });

  it('값을 채워 넣은 선택 필드는 그대로 쓴다', () => {
    const edited = applyEdit(work, { originalTitle: '新', nickname: '별', firstReleased: 2010 });
    expect(edited).toMatchObject({ originalTitle: '新', nickname: '별', firstReleased: 2010 });
  });
});

describe('편집 입력칸', () => {
  it('소장품을 입력칸 값으로 바꾸고 다시 수정 기록으로 되돌린다', () => {
    const draft = toDraft(applyEdit(work));
    expect(draft).toEqual({
      title: '샘플',
      originalTitle: 'サンプル',
      nickname: '샘',
      firstReleased: '2000',
      summary: '소개입니다.',
      notes: '메모 하나',
      status: '공개',
    });
    expect(draftToEdit({ ...draft, notes: ' 첫째 \n\n 둘째 ', firstReleased: ' ' })).toEqual({
      title: '샘플',
      originalTitle: 'サンプル',
      nickname: '샘',
      firstReleased: null,
      summary: '소개입니다.',
      notes: ['첫째', '둘째'],
      status: '공개',
    });
  });

  it('비어 있는 선택 필드는 빈 문자열이 된다', () => {
    const bare: Work = {
      ...work,
      originalTitle: undefined,
      nickname: undefined,
      firstReleased: undefined,
      notes: undefined,
    };
    const draft = toDraft(applyEdit(bare));
    expect(draft).toMatchObject({ originalTitle: '', nickname: '', firstReleased: '', notes: '' });
  });

  it('제목·소개가 비었거나 연도가 이상하면 오류를 돌려준다', () => {
    const base: WorkDraft = toDraft(applyEdit(work));
    expect(validateDraft(base)).toEqual({});
    expect(validateDraft({ ...base, title: ' ', summary: '' })).toEqual({
      title: '제목을 입력해 주세요.',
      summary: '소개를 입력해 주세요.',
    });
    expect(validateDraft({ ...base, firstReleased: '19a0' }).firstReleased).toMatch('연도');
    expect(validateDraft({ ...base, firstReleased: '1800' }).firstReleased).toMatch('연도');
    expect(validateDraft({ ...base, firstReleased: '' })).toEqual({});
  });
});
