import { useLoaderData } from 'react-router';

import { site } from '@/shared/config';
import { pageMeta } from '@/shared/lib';
import { AdminFrame } from '@/widgets/admin-shell';

import type { loader } from '../api/loader.server';
import styles from './admin-stats-page.module.css';

export function meta() {
  return pageMeta({
    title: `소장품 통계 — 백오피스 — ${site.name}`,
    description: '분류별 소장품 수와 비율을 보는 백오피스 데모입니다.',
    path: '/admin/stats',
    noindex: true,
  });
}

export function AdminStatsPage() {
  const { total, categories } = useLoaderData<typeof loader>();
  return (
    <AdminFrame current="stats">
      <div className={styles.head}>
        <h1 className={styles.title}>소장품 통계</h1>
        <p className={styles.total}>
          전체 <strong>{total}</strong>점
        </p>
      </div>
      <section className={styles.panel} aria-label="분류별 소장품">
        <table className={styles.table}>
          <caption>
            분류별 소장품 수와 비율. 작품마다 대표 분류(첫 분류) 하나로 세어 모두 더하면 전체와
            같습니다.
          </caption>
          <thead>
            <tr>
              <th scope="col">분류</th>
              <th scope="col">소장품</th>
              <th scope="col">비율</th>
              <th scope="col">겹친 분류 포함</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((c) => (
              <tr key={c.slug}>
                <th scope="row">{c.name}</th>
                <td className={styles.num}>{c.count}점</td>
                <td>
                  <div className={styles.share}>
                    <span className={styles.num}>{c.share}%</span>
                    {/* 막대(칸 전체가 100%)는 옆의 숫자를 그림으로 보인 것이라 화면 낭독기에서는 읽지 않습니다. */}
                    <span className={styles.track} aria-hidden="true">
                      <span className={styles.bar} style={{ width: `${c.share}%` }} />
                    </span>
                  </div>
                </td>
                <td className={styles.num}>{c.included}점</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </AdminFrame>
  );
}
