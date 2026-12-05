import { useEffect, useRef, useState } from 'react';
import { Button } from 'react-aria-components';

import styles from './admin-intro.module.css';
import hudMarkup from './markup/hud.html?raw';
import { startHud } from './start-hud';

/** 원본은 페이지를 다 받은 뒤 6초를 더 보여 주고(delay 6000) 0.6초(fadeOut 'slow') 동안 사라집니다. */
export const INTRO_DURATION_MS = 6000;
export const INTRO_FADE_MS = 600;
/** 움직임 줄이기: 움직임 없이 정지한 화면을 잠깐만 보여 줍니다. */
export const INTRO_REDUCED_MS = 1500;

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface AdminIntroProps {
  /** 인트로가 끝나(자동으로 또는 버튼으로) 화면에서 사라진 뒤 부릅니다. */
  onDone: () => void;
}

/**
 * 백오피스 인트로 로딩 화면.
 * https://erikte-travel.space/ 의 HUD 로딩 화면(애니메이션은 hud 효과)에, 정중앙의 스크롤 다운 버튼을 얹었습니다.
 * 버튼·Esc는 바로 들어가기, 가만히 두면 6초 뒤 자동으로 넘어갑니다.
 */
export function AdminIntro({ onDone }: AdminIntroProps) {
  const hudRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [leaving, setLeaving] = useState(false);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  });

  useEffect(() => {
    const reduced = prefersReducedMotion();
    const stopHud = hudRef.current ? startHud(hudRef.current, { reduced }) : undefined;
    buttonRef.current?.focus({ preventScroll: true });
    const autoLeave = window.setTimeout(
      () => setLeaving(true),
      reduced ? INTRO_REDUCED_MS : INTRO_DURATION_MS,
    );
    return () => {
      stopHud?.();
      window.clearTimeout(autoLeave);
    };
  }, []);

  // 안내 대화상자 안 어디에 초점이 있든 Esc로 바로 들어갑니다.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLeaving(true);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(
      () => onDoneRef.current(),
      prefersReducedMotion() ? 0 : INTRO_FADE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [leaving]);

  return (
    <div
      className={leaving ? 'admin-intro is-leaving' : 'admin-intro'}
      role="dialog"
      aria-modal="true"
      aria-label="백오피스 불러오는 중"
    >
      <div ref={hudRef} aria-hidden="true" dangerouslySetInnerHTML={{ __html: hudMarkup }} />
      <p role="status" className={styles.srOnly}>
        백오피스를 불러오는 중입니다. 가운데 버튼을 누르면 바로 들어갑니다.
      </p>
      <div className={styles.scroll}>
        <Button
          ref={buttonRef}
          className={styles.button}
          aria-label="인트로 건너뛰고 아래로 스크롤"
          onPress={() => setLeaving(true)}
        />
      </div>
    </div>
  );
}
