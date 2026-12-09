import { describe, expect, it } from 'vitest';
import { WALLHAVEN_PAGES, wallhavenItems, wallhavenUrl } from './wallhaven.mjs';

describe('wallhavenUrl', () => {
  it('전체 이용가(purity=100)만, 즐겨찾기 많은 순서로 검색한다', () => {
    const url = new URL(wallhavenUrl({ query: 'Fate/stay night' }, 2));
    expect(url.origin + url.pathname).toBe('https://wallhaven.cc/api/v1/search');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      q: 'Fate/stay night',
      categories: '110',
      purity: '100',
      sorting: 'favorites',
      order: 'desc',
      page: '2',
    });
  });

  it('출처에 categories를 주면 기본값 대신 쓴다', () => {
    const url = new URL(wallhavenUrl({ query: 'Gunpla', categories: '100' }, 1));
    expect(url.searchParams.get('categories')).toBe('100');
  });

  it('성인 등급은 어떤 출처 설정으로도 받지 않는다', () => {
    const url = new URL(wallhavenUrl({ query: 'x', purity: '111' }, 1));
    expect(url.searchParams.get('purity')).toBe('100');
  });

  it('기본으로 볼 쪽 수가 정해져 있다', () => {
    expect(WALLHAVEN_PAGES).toBe(30);
  });
});

describe('wallhavenItems', () => {
  const data = [
    {
      id: '4vr8x3',
      path: 'https://w.wallhaven.cc/full/4v/wallhaven-4vr8x3.png',
      file_size: 326470,
      dimension_x: 1920,
      dimension_y: 1080,
      favorites: 144,
      url: 'https://wallhaven.cc/w/4vr8x3',
      source: '',
    },
    {
      id: 'abc123',
      path: 'https://w.wallhaven.cc/full/ab/wallhaven-abc123',
      file_size: 1000,
      dimension_x: 100,
      dimension_y: 50,
      favorites: 1,
      url: 'https://wallhaven.cc/w/abc123',
      source: 'https://example.com/original',
    },
  ];

  it('응답을 다운로더 공통 형식으로 바꾼다', () => {
    expect(wallhavenItems(data)[0]).toEqual({
      key: 'wallhaven-4vr8x3',
      fileUrl: 'https://w.wallhaven.cc/full/4v/wallhaven-4vr8x3.png',
      ext: 'png',
      size: 326470,
      width: 1920,
      height: 1080,
      rating: 's',
      score: 144,
      tags: [],
      page: 'https://wallhaven.cc/w/4vr8x3',
      origin: null,
      author: null,
    });
  });

  it('확장자를 알 수 없으면 jpg, 원본 출처가 있으면 origin에 남긴다', () => {
    const [, second] = wallhavenItems(data);
    expect(second.ext).toBe('jpg');
    expect(second.origin).toBe('https://example.com/original');
  });

  it('빈 응답이면 빈 목록', () => {
    expect(wallhavenItems([])).toEqual([]);
  });
});
