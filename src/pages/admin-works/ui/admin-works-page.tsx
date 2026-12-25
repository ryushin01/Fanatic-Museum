import { useId, useMemo, useState } from 'react';
import { useLoaderData } from 'react-router';

import { categories, categoryNames } from '@/entities/category';
import { applyEdit, useWorkEdits, WORK_STATUSES, type WorkStatus } from '@/entities/work';
import { site } from '@/shared/config';
import { padNumber, pageMeta } from '@/shared/lib';
import { AdminFrame } from '@/widgets/admin-shell';

import type { loader } from '../api/loader.server';
import { DEFAULT_SORT, nextSort, sortWorks, type SortKey } from '../model/sort';
import styles from './admin-works-page.module.css';

export function meta() {
  return pageMeta({
    title: `전시 콘텐츠 — 백오피스 — ${site.name}`,
    description: '소장품 목록을 보고 고쳐 보는 백오피스 데모입니다.',
    path: '/admin/works',
    noindex: true,
  });
}

// 상태 이름마다 배지 모양(색)을 정합니다.
const STATUS_CLASS: Record<WorkStatus, string> = {
  공개: styles.badge ?? '',
  초안: `${styles.badge} ${styles.badgeDraft}`,
  숨김: `${styles.badge} ${styles.badgeHidden}`,
};

// 표의 열. sortKey가 있는 열만 머리글이 정렬 버튼이 됩니다(분류는 여러 개라 정렬하지 않음).
const COLUMNS: { label: string; sortKey?: SortKey }[] = [
  { label: '번호', sortKey: 'number' },
  { label: '제목', sortKey: 'title' },
  { label: '분류' },
  { label: '처음 나온 해', sortKey: 'firstReleased' },
  { label: '상태', sortKey: 'status' },
];

export function AdminWorksPage() {
  const { works } = useLoaderData<typeof loader>();
  // 브라우저에 저장된 수정본(localStorage)입니다. 공개 사이트에는 반영되지 않습니다.
  const edits = useWorkEdits();
  // 레이블과 입력칸을 잇는 고유 id입니다.
  const searchId = useId();
  const categoryId = useId();
  const statusId = useId();
  const editedId = useId();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  // 거르기·정렬 조건은 주소나 저장소에 남기지 않습니다(화면을 다시 열면 번호 오름차순으로 돌아감).
  const [editedOnly, setEditedOnly] = useState(false);
  const [sort, setSort] = useState(DEFAULT_SORT);

  // 원본 소장품에 저장된 수정을 덮어씌운 목록입니다.
  const rows = useMemo(
    () => works.map((work) => applyEdit(work, edits[work.slug])),
    [works, edits],
  );
  const visible = useMemo(() => {
    // 대소문자·앞뒤 공백을 무시하고 찾습니다.
    const needle = query.trim().toLowerCase();
    const matched = rows.filter(
      (work) =>
        // 분류·상태·검색어를 모두 만족하는 것만 남깁니다(비어 있으면 거르지 않음).
        (!category || work.categories.some((c) => c === category)) &&
        (!status || work.status === status) &&
        // 켜면 이 브라우저에서 고친 소장품만 남깁니다.
        (!editedOnly || Boolean(edits[work.slug])) &&
        (!needle ||
          [work.title, work.originalTitle, work.nickname, String(work.number)]
            .filter(Boolean)
            .some((text) => text?.toLowerCase().includes(needle))),
    );
    // 거른 뒤에 고른 열 순서로 늘어놓습니다.
    return sortWorks(matched, sort);
  }, [rows, edits, query, category, status, editedOnly, sort]);

  return (
    <AdminFrame current="works">
      <div className={styles.head}>
        <h1 className={styles.title}>전시 콘텐츠</h1>
        {/* 조건이 바뀌어 개수가 달라지면 스크린 리더가 읽어 줍니다. */}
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
              className={`${styles.control} backoffice-select`}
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
              className={`${styles.control} backoffice-select`}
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
          <label className={styles.check} htmlFor={editedId}>
            <input
              id={editedId}
              type="checkbox"
              checked={editedOnly}
              onChange={(event) => setEditedOnly(event.target.checked)}
            />
            수정한 것만
          </label>
        </div>
        {visible.length === 0 ? (
          <p className={styles.empty}>조건에 맞는 소장품이 없습니다.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption>
                소장품 목록. 열 이름을 누르면 그 열로 정렬하고, 제목을 누르면 상세와 편집 화면으로
                갑니다.
              </caption>
              <thead>
                <tr>
                  {COLUMNS.map(({ label, sortKey }) => {
                    // 정렬할 수 있는 열이면서 지금 그 열로 정렬 중일 때만 참입니다.
                    const active = sortKey !== undefined && sort.key === sortKey;
                    return (
                      // aria-sort는 지금 정렬 중인 열 하나에만 둡니다.
                      <th key={label} scope="col" aria-sort={active ? sort.direction : undefined}>
                        {sortKey ? (
                          <button
                            type="button"
                            className={styles.sort}
                            onClick={() => setSort((current) => nextSort(current, sortKey))}
                          >
                            {label}
                            {/* 방향 화살표는 꾸밈입니다. 방향은 th의 aria-sort가 알립니다. */}
                            <span className={styles.sortMark} aria-hidden="true">
                              {active ? (sort.direction === 'ascending' ? '▲' : '▼') : ''}
                            </span>
                          </button>
                        ) : (
                          label
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {visible.map((work) => (
                  <tr key={work.slug}>
                    <td className={styles.num}>{padNumber(work.number)}</td>
                    <td>
                      {/* 백오피스 안 이동은 문서를 새로 읽는 링크입니다(원본 모듈을 확실히 멈추기 위해). */}
                      <a className={styles.link} href={`/admin/works/${work.slug}`}>
                        {work.title}
                      </a>
                      {/* 이 브라우저에서 고친 소장품에만 표시합니다. */}
                      {edits[work.slug] && <span className={styles.edited}>수정함</span>}
                    </td>
                    <td>{categoryNames(work.categories, ' / ')}</td>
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
