import { Link, useLoaderData } from 'react-router';

import { categoryNames } from '@/entities/category';
import { formatCreators } from '@/entities/work';
import type { Work } from '@/shared/api';
import { site } from '@/shared/config';
import { pageMeta } from '@/shared/lib';
import { PageHeader } from '@/shared/ui';
import { WorkIndex } from '@/widgets/work-index';

import type { loader } from '../api/loader.server';
import styles from './timeline-page.module.css';

export function meta() {
  return pageMeta({
    title: `연표 — ${site.name}`,
    description: '처음 나온 해 순서로 따라가는 서브컬처 대장정.',
    path: '/timeline',
  });
}

// 처음 나온 해를 10년 단위로 묶어 [연대, 작품들] 쌍으로 돌려줍니다.
function groupByDecade(works: readonly Work[]) {
  const groups = new Map<number, Work[]>();
  for (const work of works) {
    // 연도를 모르는 소장품은 연표에서 빼고 따로 보여 줍니다.
    if (work.firstReleased === undefined) continue;
    const decade = Math.floor(work.firstReleased / 10) * 10;
    const group = groups.get(decade);
    if (group) group.push(work);
    else groups.set(decade, [work]);
  }
  return [...groups];
}

export function TimelinePage() {
  const { dated, undated } = useLoaderData<typeof loader>();
  // 머리말에 쓸 가장 이른 해와 가장 늦은 해입니다(로더가 연도순으로 정렬해 줌).
  const first = dated[0]?.firstReleased;
  const last = dated.at(-1)?.firstReleased;

  return (
    <>
      <PageHeader
        eyebrow={
          <span className="num">
            Timeline · {first}–{last}
          </span>
        }
        title="대장정 연표"
        description="작품이 처음 나온 해 순서로 따라갑니다. 연재·방영·발매가 시작된 해를 기준으로 합니다."
      />
      <div className="container">
        <div className={styles.decades}>
          {groupByDecade(dated).map(([decade, works]) => (
            <section key={decade} className={styles.decade} aria-labelledby={`decade-${decade}`}>
              <h2 id={`decade-${decade}`} className={styles.decadeTitle}>
                {decade}년대
              </h2>
              <ol className={styles.entries}>
                {works.map((work) => (
                  <li key={work.slug} className={styles.entry}>
                    <span className={styles.year}>{work.firstReleased}</span>
                    <h3 className={styles.title}>
                      <Link to={`/works/${work.slug}`} prefetch="intent">
                        {work.title}
                      </Link>
                    </h3>
                    <p className={styles.meta}>
                      {categoryNames(work.categories)}
                      {work.creators.length > 0 && ` — ${formatCreators(work.creators)}`}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
        {/* 연도가 없는 소장품이 있을 때만 아래에 따로 목록을 둡니다. */}
        {undated.length > 0 && (
          <section className={styles.undated} aria-labelledby="undated-title">
            <h2 id="undated-title" className="label" style={{ marginBottom: 16 }}>
              연도를 정하지 않은 소장품
            </h2>
            <WorkIndex works={undated} />
          </section>
        )}
      </div>
    </>
  );
}
