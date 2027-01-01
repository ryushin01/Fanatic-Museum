import { useEffect, useEffectEvent } from 'react';
import { Link, useNavigate, type LinksFunction } from 'react-router';

import { site } from '@/shared/config';
import { pageMeta } from '@/shared/lib';

import styles from './intro-classic-page.module.css';
import { Corner, Emblem, Flourish, Frame, Skyline } from './intro-classic-art';

/** 첫 화면 글꼴은 미리 받기 시작해, 연출이 시작될 때 글자 모양이 바뀌지 않게 합니다. */
const FONT_FILES = ['new-rocker-latin', 'min-sans-ko-400'];

export const introLinks: LinksFunction = () =>
  FONT_FILES.map((name) => ({
    rel: 'preload',
    href: `/intro-ref/fonts/${name}.woff2`,
    as: 'font',
    type: 'font/woff2',
    crossOrigin: 'anonymous' as const,
  }));

export function meta() {
  return pageMeta({
    title: `예전 인트로 — ${site.name}`,
    description: `${site.name}의 예전 첫 화면(타이틀 연출)입니다.`,
    path: '/intro/classic',
    noindex: true,
  });
}

/** 불꽃 가루 위치(왼쪽 %, 아래쪽 시작 %, 크기 px, 지연 초, 길이 초). 서버·브라우저가 같은 모양을 그리도록 고정값입니다. */
const EMBERS = [
  [8, 62, 3, 0.2, 11],
  [14, 80, 2, 2.1, 14],
  [21, 48, 4, 1.1, 12],
  [27, 70, 2, 3.4, 15],
  [33, 88, 3, 0.7, 13],
  [39, 58, 2, 2.8, 16],
  [46, 76, 3, 1.6, 12],
  [52, 52, 2, 4.2, 14],
  [58, 84, 4, 0.4, 15],
  [64, 66, 2, 3.1, 11],
  [70, 90, 3, 1.9, 13],
  [76, 56, 2, 2.5, 16],
  [82, 74, 4, 0.9, 12],
  [88, 60, 2, 3.8, 14],
  [93, 82, 3, 1.3, 13],
  [18, 38, 2, 4.6, 15],
  [43, 34, 3, 2.3, 12],
  [67, 40, 2, 0.1, 16],
  [85, 36, 3, 3.6, 14],
  [11, 92, 2, 1.4, 11],
] as const;

/**
 * 예전 인트로(tradmontero 방식 타이틀 연출, `/intro/classic`). 블랙홀 인트로로 바꾸면서 푸터 "예전 인트로 보기"로 남겼습니다.
 * 건너뛰거나 끝나면 전시실 첫 화면(/)으로 갑니다.
 * 연출은 CSS만으로 차례로 나타나고(프레임 → 광선·불꽃 → 메달 → 제목 → 리본 → 부제·버튼 → 안내),
 * 움직임 줄이기에서는 처음부터 완성된 모습으로 보여 줍니다. 자동으로 넘어가지는 않습니다.
 * 건너뛰기: 왼쪽 위 버튼, 아래 "Press ▼ to continue" 버튼, Esc, Enter, 아래쪽 화살표, 휠 아래로.
 */
export function IntroClassicPage() {
  const navigate = useNavigate();

  const enter = useEffectEvent(() => void navigate('/'));

  useEffect(() => {
    const controller = new AbortController();
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape' || event.key === 'ArrowDown') enter();
      },
      controller,
    );
    window.addEventListener(
      'wheel',
      (event) => {
        if (event.deltaY > 20) enter();
      },
      { passive: true, signal: controller.signal },
    );
    return () => controller.abort();
  }, []);

  return (
    <div className={styles.stage}>
      <div className={styles.glow} aria-hidden="true" />
      <div className={styles.rays} aria-hidden="true" />
      <div className={styles.embers} aria-hidden="true">
        {EMBERS.map(([left, top, size, delay, duration]) => (
          <span
            key={`${left}-${top}`}
            style={{
              left: `${left}%`,
              top: `${top}%`,
              width: size,
              height: size,
              animationDelay: `${delay}s`,
              animationDuration: `${duration}s`,
            }}
          />
        ))}
      </div>
      <Skyline className={styles.skyline} />
      <Frame className={styles.frame} />
      <Corner className={`${styles.corner} ${styles.cornerTl}`} />
      <Corner className={`${styles.corner} ${styles.cornerTr}`} />
      <Corner className={`${styles.corner} ${styles.cornerBl}`} />
      <Corner className={`${styles.corner} ${styles.cornerBr}`} />

      <main id="main" tabIndex={-1} className={styles.content}>
        <Link className={styles.skip} to="/">
          인트로 건너뛰기
        </Link>
        <h1 className={styles.title}>
          <span className={styles.titleText}>{site.name}</span>
          <Flourish className={`${styles.flourish} ${styles.flourishLeft}`} />
          <Flourish className={`${styles.flourish} ${styles.flourishRight}`} />
        </h1>
        <div className={styles.medal}>
          <Emblem />
        </div>
        <p className={styles.ribbon}>
          <span className={styles.ribbonText} lang="en">
            Subculture Archive
          </span>
        </p>
        <p className={styles.subtitle}>
          {site.koreanName} · 애니메이션, 게임, 소설, 만화, 피규어를 번호 붙여 전시합니다
        </p>
        <div className={styles.actions}>
          <Link className={styles.primary} to="/">
            <span className={styles.sealText}>전시실 들어가기</span>
            <svg className={styles.sealArrow} viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 12h15m-6-6 6 6-6 6" />
            </svg>
          </Link>
          <Link className={styles.secondary} to="/works">
            <span className={styles.sealText}>소장품 찾아보기</span>
          </Link>
        </div>
        <button type="button" className={styles.press} onClick={() => void navigate('/')}>
          <span lang="en">Press</span>
          <span className={styles.pressArrow} aria-hidden="true">
            ▼
          </span>
          <span lang="en">to continue</span>
        </button>
      </main>
    </div>
  );
}
