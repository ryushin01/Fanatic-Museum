import { Link, useLocation } from 'react-router';

import { site } from '@/shared/config';
import { ArrowLink } from '@/shared/ui';

import styles from './site-header.module.css';
import { ThemeToggle } from './theme-toggle';

// 머리글 메뉴 목록입니다. match는 이 경로 아래 화면에서도 현재 구역으로 표시하기 위한 기준입니다.
const items = [
  { to: '/works', label: '소장품', match: '/works' },
  { to: '/categories/game', label: '카테고리', match: '/categories' },
  { to: '/authors', label: '작가', match: '/authors' },
  { to: '/timeline', label: '연표', match: '/timeline' },
  { to: '/about', label: '소개', match: '/about' },
] as const;

export function SiteHeader() {
  const { pathname } = useLocation();

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link to="/" className={styles.logo} prefetch="intent">
          <img src="/brand/logo.svg" alt="" width={32} height={32} className={styles.logoMark} />
          <span className="visually-hidden">{site.koreanName} 홈</span>
          <span className={styles.logoName} aria-hidden="true">
            {site.name.toLowerCase()}
          </span>
        </Link>
        <nav aria-label="주 메뉴" className={styles.nav}>
          <ul>
            {items.map((item) => {
              // 정확히 그 화면이면 page, 같은 구역 안의 하위 화면이면 true로 현재 위치를 알립니다.
              const exact = pathname === item.to;
              const inSection = pathname === item.match || pathname.startsWith(`${item.match}/`);
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className={styles.link}
                    prefetch="intent"
                    aria-current={exact ? 'page' : inSection ? 'true' : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className={styles.tools}>
          <ThemeToggle />
          <ArrowLink to="/works" tone="brand" className={styles.cta}>
            소장품 보기
          </ArrowLink>
        </div>
      </div>
    </header>
  );
}
