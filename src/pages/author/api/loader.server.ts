import { data, type LoaderFunctionArgs } from 'react-router';

import { findAuthor } from '@/entities/author';
import { compareByRelease } from '@/entities/work';
import { getWorks } from '@/entities/work/index.server';

export async function loader({ params }: LoaderFunctionArgs) {
  // 주소의 slug로 작가를 찾고, 없으면 404 오류 화면으로 보냅니다.
  const author = findAuthor(params.slug ?? '');
  if (!author) throw data('없는 작가입니다.', { status: 404 });
  // 이 작가가 제작에 참여한 소장품만 처음 나온 해 순으로 모읍니다.
  const works = (await getWorks())
    .filter((w) => w.creators.some((c) => c.author === author.slug))
    .sort(compareByRelease);
  return { author, works };
}
