import { withWorkCounts } from '@/entities/category';
import { getWorks } from '@/entities/work/index.server';
import type { CategorySummary } from '@/shared/api';

export async function loader() {
  return Response.json(withWorkCounts(await getWorks()) satisfies CategorySummary[]);
}
