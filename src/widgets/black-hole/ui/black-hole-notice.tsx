import { useEffect, useEffectEvent, useRef } from 'react';
import { Link } from 'react-router';

import { site } from '@/shared/config';
import { prefersReducedMotion } from '@/shared/lib';

import { supportLine } from '../model/support';

import styles from './black-hole-notice.module.css';

const VIDEO = '/blackhole-ref/loop.mp4';
const POSTER = '/blackhole-ref/poster.jpg';

/**
 * 블랙홀을 그릴 수 없는 브라우저의 안내(레퍼런스의 unsupported 화면: 제목 · 영상 · 한 줄 · 단추).
 * 레퍼런스는 화면 전체를 덮지만, 여기서는 블랙홀이 있을 자리에만 띄우고 사이트는 그대로 쓰게 둡니다.
 */
export function BlackHoleNotice({ onClose }: { onClose: () => void }) {
  const box = useRef<HTMLElement>(null);
  const close = useEffectEvent(onClose);
  const calm = prefersReducedMotion();

  useEffect(() => {
    // 켜는 단추는 푸터에 있어, 새로 뜬 안내로 초점을 옮기고 닫으면 돌려줍니다.
    const before = document.activeElement;
    box.current?.focus({ preventScroll: true });
    const controller = new AbortController();
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape') close();
      },
      controller,
    );
    return () => {
      controller.abort();
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, []);

  return (
    <section ref={box} tabIndex={-1} className={styles.notice} aria-labelledby="black-hole-notice">
      <button
        type="button"
        className={styles.close}
        aria-label="블랙홀 안내 닫기"
        onClick={onClose}
      >
        ×
      </button>
      <h2 id="black-hole-notice" className={styles.title}>
        {site.name}
      </h2>
      <figure className={styles.media}>
        {/* 소리 없는 반복 영상. 움직임 줄이기에서는 멈춘 채로 두고 조작 단추를 보입니다. */}
        <video
          src={VIDEO}
          poster={POSTER}
          aria-label="글자를 휘게 하며 지나가는 블랙홀 영상"
          muted
          loop
          playsInline
          disablePictureInPicture
          autoPlay={!calm}
          controls={calm}
        />
      </figure>
      <p className={styles.line}>{supportLine(navigator)}</p>
      <Link to="/works" className={styles.what}>
        소장품 둘러보기
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3.5 8.5l5-5M4.5 3.5h4v4" />
        </svg>
      </Link>
    </section>
  );
}
