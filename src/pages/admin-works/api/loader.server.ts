import { getWorks } from '@/entities/work/index.server';

/** 목록에는 이미지를 뺀 기록만 넘겨 화면 데이터를 줄입니다. */
export async function loader() {
  const works = await getWorks();
  return { works: works.map((work) => ({ ...work, images: [] })) };
}
