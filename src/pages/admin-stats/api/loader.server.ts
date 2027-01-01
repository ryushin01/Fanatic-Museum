import { getWorks } from '@/entities/work/index.server';

import { countByCategory } from '../model/stats';

/** 빌드할 때 세어 숫자만 넘깁니다. 소장품 기록은 화면 데이터에 싣지 않습니다. */
export async function loader() {
  return countByCategory(await getWorks());
}
