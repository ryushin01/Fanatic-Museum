import { categories } from '@/entities/category';
import type { CategorySlug } from '@/shared/api';

export interface CategoryStat {
  slug: CategorySlug;
  name: string;
  /** 대표 분류(작품의 첫 분류)로 센 수. 작품마다 한 번만 세므로 모두 더하면 전체 수가 됩니다. */
  count: number;
  /** 전체에서 차지하는 비율(%). 소수 첫째 자리까지 */
  share: number;
  /** 다른 분류에 속하면서 이 분류에도 든 작품까지 센 수 */
  included: number;
}

export interface CollectionStats {
  total: number;
  categories: CategoryStat[];
}

/** 분류별 소장품 수와 비율. 한 점도 없는 분류도 0으로 넣습니다. 차례는 메뉴의 분류 순서입니다. */
export function countByCategory(
  works: readonly { categories: readonly CategorySlug[] }[],
): CollectionStats {
  const total = works.length;
  return {
    total,
    categories: categories.map(({ slug, name }) => {
      const count = works.filter((work) => work.categories[0] === slug).length;
      return {
        slug,
        name,
        count,
        share: total ? Math.round((count / total) * 1000) / 10 : 0,
        included: works.filter((work) => work.categories.includes(slug)).length,
      };
    }),
  };
}
