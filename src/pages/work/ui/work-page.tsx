import { Link, useLoaderData } from 'react-router';

import { categoryNames, findCategory } from '@/entities/category';
import { OriginalTitle } from '@/entities/work';
import { site } from '@/shared/config';
import { breadcrumbList, padNumber, pageMeta } from '@/shared/lib';
import { errorMeta, PageHeader } from '@/shared/ui';
import { WorkGallery } from './work-gallery';
import { WorkIndex } from '@/widgets/work-index';

import type { loader } from '../api/loader.server';
import { workJsonLd } from '../model/structured-data';
import styles from './work-page.module.css';

export function meta({
  loaderData,
  error,
}: {
  loaderData?: Awaited<ReturnType<typeof loader>>;
  error?: unknown;
}) {
  // 로더가 실패했거나 없는 소장품이면 오류 제목과 noindex를 씁니다.
  if (!loaderData) return errorMeta(error);
  const { work } = loaderData;
  const path = `/works/${work.slug}`;
  return pageMeta({
    title: `${work.title} — ${site.name}`,
    shareTitle: work.title,
    description: work.summary,
    path,
    // 공개 사이트의 자리 표시 그래픽과 같은 모양의 공유 이미지(pnpm og:build)
    image: {
      src: `/og/works/${work.slug}.png`,
      alt: `${padNumber(work.number)} ${work.title}`,
    },
    jsonLd: [
      workJsonLd(work),
      breadcrumbList([
        { name: '홈', path: '/' },
        { name: '소장품', path: '/works' },
        { name: work.title, path },
      ]),
    ],
  });
}

export function WorkPage() {
  const { work, previous, next, related } = useLoaderData<typeof loader>();

  return (
    <article>
      <PageHeader
        eyebrow={
          <span className="num">
            No. {padNumber(work.number)} · {categoryNames(work.categories, ' / ')}
          </span>
        }
        title={work.title}
      >
        <OriginalTitle work={work} className={styles.original} as="p" />
      </PageHeader>

      <div className="container">
        <div className={styles.body}>
          <dl className={styles.facts}>
            <div className={styles.fact}>
              <dt>분류</dt>
              <dd>
                {work.categories.map((slug) => (
                  <Link key={slug} to={`/categories/${slug}`}>
                    {findCategory(slug)?.name ?? slug}
                  </Link>
                ))}
              </dd>
            </div>
            {/* 제작진마다 역할을 이름표로, 이름을 값으로 보여 줍니다. */}
            {work.creators.map((creator) => (
              <div key={`${creator.role}-${creator.name}`} className={styles.fact}>
                <dt>{creator.role}</dt>
                <dd>
                  {creator.author ? (
                    <Link to={`/authors/${creator.author}`} prefetch="intent">
                      {creator.name}
                    </Link>
                  ) : (
                    creator.name
                  )}
                </dd>
              </div>
            ))}
            <div className={styles.fact}>
              <dt>나라</dt>
              <dd>{work.origin}</dd>
            </div>
            {work.firstReleased && (
              <div className={styles.fact}>
                <dt>처음 나온 해</dt>
                <dd className="num">{work.firstReleased}년</dd>
              </div>
            )}
          </dl>
          <div>
            <p className={styles.summary}>{work.summary}</p>
            {/* 전시 메모가 있을 때만 목록을 그립니다. */}
            {work.notes && work.notes.length > 0 && (
              <ul className={styles.notes} aria-label="전시 메모">
                {work.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className={styles.gallery}>
          <WorkGallery work={work} />
        </div>

        {/* 연결된 소장품이 있을 때만 "함께 보면 좋은 소장품" 구역을 둡니다. */}
        {related.length > 0 && (
          <section className={styles.related} aria-labelledby="related-title">
            <h2 id="related-title" className={styles.relatedTitle}>
              함께 보면 좋은 소장품
            </h2>
            <WorkIndex works={related} />
          </section>
        )}

        {/* 번호순으로 이웃한 소장품으로 이동합니다(처음·끝에서는 한쪽이 비어 있음). */}
        <nav className={styles.pager} aria-label="이전·다음 소장품">
          <div>
            {previous && (
              <Link to={`/works/${previous.slug}`} prefetch="intent">
                <span className="label">이전 소장품 {padNumber(previous.number)}</span>
                <strong>{previous.title}</strong>
              </Link>
            )}
          </div>
          <div className={styles.next}>
            {next && (
              <Link to={`/works/${next.slug}`} prefetch="intent">
                <span className="label">다음 소장품 {padNumber(next.number)}</span>
                <strong>{next.title}</strong>
              </Link>
            )}
          </div>
        </nav>
      </div>
    </article>
  );
}
