import { Button } from 'react-aria-components';

import { enterDemo } from '../model/session-flag';
import styles from './admin-shell.module.css';
import { AdminHeader } from './admin-header';

/** 데모 입장 화면. 계정·서버가 없는 데모라 버튼 하나로 들어갑니다. */
export function DemoGate() {
  return (
    <div className={styles.page}>
      <AdminHeader />
      <main id="main" tabIndex={-1} className={styles.gateMain}>
        <section className={styles.panel} aria-labelledby="admin-gate-title">
          <p className={styles.kicker}>DEMO ACCESS / NO ACCOUNT</p>
          <h1 id="admin-gate-title" className={styles.title}>
            백오피스 데모
          </h1>
          <p className={styles.lead}>
            전시 콘텐츠의 목록·상세·편집을 둘러볼 수 있는 데모입니다. 로그인이나 서버는 없습니다.
          </p>
          <ul className={styles.notice}>
            <li>수정 내용은 이 브라우저에만 저장되고 공개 사이트에는 반영되지 않습니다.</li>
            <li>탭을 닫으면 입장 상태가 풀리고, 언제든 데이터를 초기화할 수 있습니다.</li>
          </ul>
          <div className={styles.actions}>
            <Button className={styles.button} onPress={enterDemo}>
              관리자로 둘러보기
            </Button>
            <a className={styles.link} href="/">
              공개 전시실로 돌아가기
            </a>
          </div>
        </section>
      </main>
    </div>
  );
}
