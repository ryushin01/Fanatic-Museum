import { useId, useMemo, useState } from 'react';
import { useLoaderData } from 'react-router';

import { categories } from '@/entities/category';
import { applyEdit, useWorkEdits, WORK_STATUSES, type WorkStatus } from '@/entities/work';
import { site } from '@/shared/config';
import { padNumber, pageMeta } from '@/shared/lib';
import { AdminFrame } from '@/widgets/admin-shell';

import type { loader } from '../api/loader.server';
import styles from './admin-works-page.module.css';

export function meta() {
  return pageMeta({
    title: `전시 콘텐츠 — 백오피스 — ${site.name}`,
    description: '소장품 목록을 보고 고쳐 보는 백오피스 데모입니다.',
    path: '/admin/works',
    noindex: true,
  });
}

const STATUS_CLASS: Record<WorkStatus, string> = {
  공개: styles.badge ?? '',
  초안: `${styles.badge} ${styles.badgeDraft}`,
  숨김: `${styles.badge} ${styles.badgeHidden}`,
};

export function AdminWorksPage() {
  const { works } = useLoaderData<typeof loader>();
  const edits = useWorkEdits();
  const searchId = useId();
  const categoryId = useId();
  const statusId = useId();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');

  const rows = useMemo(
    () => works.map((work) => applyEdit(work, edits[work.slug])),
    [works, edits],
  );
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter(
      (work) =>
        (!category || work.categories.some((c) => c === category)) &&
        (!status || work.status === status) &&
        (!needle ||
          [work.title, work.originalTitle, work.nickname, String(work.number)]
            .filter(Boolean)
            .some((text) => text?.toLowerCase().includes(needle))),
    );
  }, [rows, query, category, status]);

  return (
    <AdminFrame current="works">
      <div className={styles.head}>
        <h1 className={styles.title}>전시 콘텐츠</h1>
        <p className={styles.count} role="status">
          {visible.length === rows.length
            ? `소장품 ${rows.length}점`
            : `소장품 ${rows.length}점 중 ${visible.length}점`}
        </p>
      </div>
      <section className={styles.panel} aria-label="소장품 목록">
        <div className={styles.filters}>
          <label className={styles.field} htmlFor={searchId}>
            검색(제목·번호)
            <input
              id={searchId}
              className={styles.control}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label className={styles.field} htmlFor={categoryId}>
            분류
            <select
              id={categoryId}
              className={styles.control}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">전체</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field} htmlFor={statusId}>
            상태
            <select
              id={statusId}
              className={styles.control}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">전체</option>
              {WORK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>
        {visible.length === 0 ? (
          <p className={styles.empty}>조건에 맞는 소장품이 없습니다.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption>번호순 소장품. 제목을 누르면 상세와 편집 화면으로 갑니다.</caption>
              <thead>
                <tr>
                  <th scope="col">번호</th>
                  <th scope="col">제목</th>
                  <th scope="col">분류</th>
                  <th scope="col">처음 나온 해</th>
                  <th scope="col">상태</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((work) => (
                  <tr key={work.slug}>
                    <td className={styles.num}>{padNumber(work.number)}</td>
                    <td>
                      <a className={styles.link} href={`/admin/works/${work.slug}`}>
                        {work.title}
                      </a>
                      {edits[work.slug] && <span className={styles.edited}>수정함</span>}
                    </td>
                    <td>
                      {work.categories
                        .map((slug) => categories.find((c) => c.slug === slug)?.name ?? slug)
                        .join(' / ')}
                    </td>
                    <td>{work.firstReleased ?? '—'}</td>
                    <td>
                      <span className={STATUS_CLASS[work.status]}>{work.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminFrame>
  );
}
