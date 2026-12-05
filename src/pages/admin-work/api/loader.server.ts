import { data, type LoaderFunctionArgs } from 'react-router';

import { getWork } from '@/entities/work/index.server';

export async function loader({ params }: LoaderFunctionArgs) {
  const work = await getWork(params.slug ?? '');
  if (!work) throw data('없는 소장품입니다.', { status: 404 });
  return { work: { ...work, images: [] } };
}
