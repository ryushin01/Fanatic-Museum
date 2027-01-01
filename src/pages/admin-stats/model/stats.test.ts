import { describe, expect, it } from 'vitest';

import { categories } from '@/entities/category';
import { getWorks } from '@/entities/work/index.server';

import { countByCategory } from './stats';

describe('countByCategory', () => {
  it('여러 분류에 든 작품도 첫 분류로 한 번만 세어 합이 전체와 같다', () => {
    const stats = countByCategory([
      { categories: ['game', 'animation'] },
      { categories: ['game'] },
      { categories: ['comic'] },
    ]);
    expect(stats.total).toBe(3);
    expect(stats.categories.reduce((sum, c) => sum + c.count, 0)).toBe(3);
    expect(stats.categories.find((c) => c.slug === 'game')).toMatchObject({
      count: 2,
      share: 66.7,
      included: 2,
    });
    expect(stats.categories.find((c) => c.slug === 'animation')).toMatchObject({
      count: 0,
      included: 1,
    });
  });

  it('박물관의 초기 데이터에서도 분류별 합이 전체 소장품 수와 같다', async () => {
    const works = await getWorks();
    const stats = countByCategory(works);
    expect(stats.total).toBe(works.length);
    expect(stats.categories.reduce((sum, c) => sum + c.count, 0)).toBe(works.length);
  });

  it('소장품이 없으면 모든 분류가 0이고 비율도 0이다', () => {
    const stats = countByCategory([]);
    expect(stats.categories).toHaveLength(categories.length);
    expect(stats.categories.every((c) => c.count === 0 && c.share === 0)).toBe(true);
  });
});
