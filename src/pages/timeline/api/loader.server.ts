import { compareByRelease } from '@/entities/work';
import { getWorks } from '@/entities/work/index.server';

export async function loader() {
  const works = await getWorks();
  // 연도를 아는 소장품은 연도순으로 연표에 올립니다.
  const dated = works.filter((w) => w.firstReleased !== undefined).sort(compareByRelease);
  // 연도를 모르는 소장품은 연표 아래에 따로 둡니다.
  const undated = works.filter((w) => w.firstReleased === undefined);
  return { dated, undated };
}
