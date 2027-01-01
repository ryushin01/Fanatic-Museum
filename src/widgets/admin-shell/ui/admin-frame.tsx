import type { ReactNode } from 'react';

import { DEMO_KEY, leaveDemo, useSessionFlag } from '../model/session-flag';
import { AdminHeader } from './admin-header';
import styles from './admin-shell.module.css';
import { DemoGate } from './demo-gate';

export type AdminSection = 'dashboard' | 'works' | 'stats';

export interface AdminFrameProps {
  current: AdminSection;
  children: ReactNode;
}

/**
 * 전시 콘텐츠 화면의 틀: 헤더, 메뉴, 데모 안내 푸터.
 * 데모에 입장하지 않았다면 내용 대신 입장 화면을 보여 줍니다.
 */
export function AdminFrame({ current, children }: AdminFrameProps) {
  const entered = useSessionFlag(DEMO_KEY);
  if (!entered) return <DemoGate />;
  return (
    <div className={styles.page}>
      <AdminHeader />
      <nav className={styles.nav} aria-label="백오피스 메뉴">
        <a href="/admin" aria-current={current === 'dashboard' ? 'page' : undefined}>
          대시보드
        </a>
        <a href="/admin/works" aria-current={current === 'works' ? 'page' : undefined}>
          전시 콘텐츠
        </a>
        <a href="/admin/stats" aria-current={current === 'stats' ? 'page' : undefined}>
          소장품 통계
        </a>
        <a href="/">공개 전시실</a>
      </nav>
      <main id="main" tabIndex={-1} className={styles.main}>
        {children}
      </main>
      <footer className={styles.footer}>
        <p role="note">
          데모입니다. 수정은 이 브라우저에만 저장되며 공개 사이트에는 반영되지 않습니다.
        </p>
        <button type="button" onClick={leaveDemo}>
          데모 나가기·초기화
        </button>
      </footer>
    </div>
  );
}
