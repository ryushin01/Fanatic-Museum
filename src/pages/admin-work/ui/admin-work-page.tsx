import { useState } from 'react';
import { useLoaderData } from 'react-router';

import { categoryNames } from '@/entities/category';
import {
  applyEdit,
  formatCreators,
  resetWorkEdit,
  saveWorkEdit,
  toDraft,
  useWorkEdits,
  type WorkEdit,
} from '@/entities/work';
import { site } from '@/shared/config';
import { errorMeta } from '@/shared/ui';
import { padNumber, pageMeta } from '@/shared/lib';
import { AdminFrame } from '@/widgets/admin-shell';

import type { loader } from '../api/loader.server';
import styles from './admin-work-page.module.css';
import { WorkEditForm } from './work-edit-form';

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
  return pageMeta({
    title: `${work.title} 편집 — 백오피스 — ${site.name}`,
    description: `${work.title}의 상세 정보와 편집 양식입니다.`,
    path: `/admin/works/${work.slug}`,
    noindex: true,
  });
}

export function AdminWorkPage() {
  const { work: original } = useLoaderData<typeof loader>();
  const edits = useWorkEdits();
  const [message, setMessage] = useState<{ text: string; warn?: boolean } | null>(null);
  // 이 소장품에 저장된 수정이 있으면 원본 위에 덮어씌워 보여 줍니다.
  const edit = edits[original.slug];
  const work = applyEdit(original, edit);

  // 저장 성공·실패를 role="status" 문구로 알립니다(저장소가 막힌 브라우저 대비).
  const save = (next: WorkEdit) => {
    setMessage(
      saveWorkEdit(original.slug, next)
        ? { text: '저장했습니다. 이 브라우저에만 남고 공개 사이트에는 반영되지 않습니다.' }
        : {
            text: '이 브라우저에서는 저장할 수 없습니다(저장소 사용이 막혀 있습니다).',
            warn: true,
          },
    );
  };
  // 수정을 지우면 원본 내용으로 돌아갑니다.
  const reset = () => {
    resetWorkEdit(original.slug);
    setMessage({ text: '수정을 되돌려 원래 내용으로 돌아갔습니다.' });
  };

  return (
    <AdminFrame current="works">
      <a className={styles.back} href="/admin/works">
        ← 전시 콘텐츠로
      </a>
      <div className={styles.head}>
        <p className={styles.kicker}>
          No. {padNumber(work.number)} · {categoryNames(work.categories, ' / ')}
        </p>
        <h1 className={styles.title}>{work.title}</h1>
      </div>
      <div className={styles.grid}>
        <section className={styles.panel} aria-labelledby="admin-work-facts">
          <h2 className={styles.panelTitle} id="admin-work-facts">
            상세
          </h2>
          <dl className={styles.facts}>
            <div>
              <dt>상태</dt>
              <dd>{work.status}</dd>
            </div>
            <div>
              <dt>국가</dt>
              <dd>{work.origin}</dd>
            </div>
            <div>
              <dt>처음 나온 해</dt>
              <dd>{work.firstReleased ?? '—'}</dd>
            </div>
            <div>
              <dt>제작진</dt>
              <dd>{formatCreators(work.creators)}</dd>
            </div>
            <div>
              <dt>대표 색</dt>
              <dd>
                {/* 대표 색을 눈으로 보여 주는 장식 칸입니다(색 이름은 옆 글자로 읽힙니다). */}
                <span className={styles.swatch} style={{ background: work.accent }} />
                {work.accent}
              </dd>
            </div>
            <div>
              <dt>함께 보면 좋은 소장품</dt>
              <dd>
                {work.related.length === 0
                  ? '—'
                  : work.related.map((slug, i) => (
                      <span key={slug}>
                        {i > 0 && ', '}
                        <a className={styles.link} href={`/admin/works/${slug}`}>
                          {slug}
                        </a>
                      </span>
                    ))}
              </dd>
            </div>
            <div>
              <dt>공개 사이트</dt>
              <dd>
                <a className={styles.link} href={`/works/${work.slug}`}>
                  공개 페이지 보기
                </a>
              </dd>
            </div>
          </dl>
        </section>
        {/* 편집 양식 영역입니다. */}
        <section className={styles.panel} aria-labelledby="admin-work-edit">
          <h2 className={styles.panelTitle} id="admin-work-edit">
            편집
          </h2>
          <WorkEditForm
            // 저장·되돌리기·다른 탭의 변경으로 값이 바뀌면 양식을 새 값으로 다시 시작합니다.
            key={JSON.stringify(edit ?? null)}
            initial={toDraft(work)}
            edited={Boolean(edit)}
            onSave={save}
            onReset={reset}
          />
          <p
            className={message?.warn ? `${styles.message} ${styles.messageWarn}` : styles.message}
            role="status"
          >
            {message?.text}
          </p>
        </section>
      </div>
    </AdminFrame>
  );
}
