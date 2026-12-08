import { Link, useLoaderData } from 'react-router';

import { site } from '@/shared/config';
import { breadcrumbList, pageMeta } from '@/shared/lib';
import { PageHeader } from '@/shared/ui';

import type { loader } from '../api/loader.server';
import styles from './authors-page.module.css';

export function meta() {
  return pageMeta({
    title: `작가 — ${site.name}`,
    description:
      '박건, 박성우, 박진환, 이경영, 이영도. 대장정을 함께한 한국 만화가와 판타지 소설가.',
    path: '/authors',
    jsonLd: [
      breadcrumbList([
        { name: '홈', path: '/' },
        { name: '작가', path: '/authors' },
      ]),
    ],
  });
}

export function AuthorsPage() {
  const { authors } = useLoaderData<typeof loader>();

  return (
    <>
      <PageHeader
        eyebrow="Authors"
        title="작가"
        description="서가와 만화방에서 만난 한국의 만화가와 판타지 소설가. 작가마다 소장품을 모아 봅니다."
      />
      <ul className={`container ${styles.list}`}>
        {authors.map((author) => (
          <li key={author.slug} className={styles.item}>
            <p className="label">
              {author.occupation}
              {/* 출생 연도가 있는 작가만 덧붙입니다. */}
              {'born' in author && ` · ${author.born}년생`}
            </p>
            <h2 className={styles.name}>
              {/* 가리키거나 초점이 갈 때 미리 불러와 이동을 빠르게 합니다. */}
              <Link to={`/authors/${author.slug}`} prefetch="intent">
                {author.name}
              </Link>
            </h2>
            <p className={styles.summary}>{author.summary}</p>
            <p className={styles.works}>
              소장품 {author.works.length}점 — {author.works.map((w) => w.title).join(', ')}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
