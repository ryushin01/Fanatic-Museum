import { withWorkCounts } from '@/entities/category';
import { getWorks } from '@/entities/work/index.server';

export async function loader() {
  const works = await getWorks();
  return {
    works,
    // 카테고리마다 소장품 수를 붙여 칩·전시관 카드에서 씁니다.
    categories: withWorkCounts(works),
  };
}
