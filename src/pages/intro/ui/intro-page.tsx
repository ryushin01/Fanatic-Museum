import { useEffect, useEffectEvent, useRef } from 'react';
import type { LinksFunction } from 'react-router';

import { site } from '@/shared/config';
import { pageMeta } from '@/shared/lib';

/** 레퍼런스("Fall Into a Black Hole")를 옮겨 둔 폴더. 번들 밖 정적 파일이라 이 화면에서만 받습니다. */
const BASE = '/intro-ref/blackhole';

/** 원본과 같은 순서로 불러야 합니다(뒤 파일이 앞 파일의 전역 이름을 씀). */
const SCRIPTS = ['pace', 'sound', 'kerr', 'shaders', 'main'];

export const introLinks: LinksFunction = () => [
  { rel: 'stylesheet', href: `${BASE}/intro.css` },
  // 캔버스가 뜨기 전에 보이는 정지 그림(가로·세로 화면용)을 먼저 받습니다.
  { rel: 'preload', as: 'image', href: `${BASE}/first.jpg`, media: '(min-aspect-ratio: 21/20)' },
  {
    rel: 'preload',
    as: 'image',
    href: `${BASE}/first-tall.jpg`,
    media: '(max-aspect-ratio: 21/20)',
  },
];

export function meta() {
  return pageMeta({
    title: `인트로 — ${site.name}`,
    description: `${site.name} 전시실에 들어가기 전의 첫 화면입니다. 회전하는 블랙홀을 돌려 보고 별을 던져 볼 수 있습니다.`,
    path: '/intro',
    noindex: true,
  });
}

export interface IntroPageProps {
  /** 전시실로 나가는 동작. 기본은 문서를 새로 읽어(블랙홀 그리기를 확실히 멈춤) `/`로 갑니다. */
  onLeave?: () => void;
}

/**
 * 인트로(`/intro`): 회전하는 커 블랙홀을 실시간으로 그리는 첫 화면.
 * 레퍼런스의 스크립트를 그대로 불러 돌리고(문구만 한국어), 여기서는 같은 구조의 요소와 건너뛰기만 둡니다.
 * 건너뛰기: 왼쪽 위 링크, 아래 줄의 "전시실 들어가기", Esc. 화살표·Enter·휠은 블랙홀 조작에 씁니다.
 * WebGL2가 없으면 스크립트가 정지 그림과 안내 한 줄만 남깁니다.
 */
export function IntroPage({ onLeave }: IntroPageProps) {
  const started = useRef(false);
  const about = useRef<HTMLDialogElement>(null);

  const leave = useEffectEvent(() => {
    if (onLeave) onLeave();
    else window.location.assign('/');
  });

  useEffect(() => {
    const controller = new AbortController();
    document.addEventListener(
      'keydown',
      (event) => {
        // 출처 창이 열려 있으면 Esc는 그 창을 닫는 데 씁니다.
        if (event.key === 'Escape' && !about.current?.open) leave();
      },
      controller,
    );
    return () => controller.abort();
  }, []);

  useEffect(() => {
    // 개발 모드의 효과 두 번 실행을 거릅니다.
    if (started.current) return;
    started.current = true;
    const root = document.documentElement;
    // 같은 문서에서 이미 한 번 돌았으면(화면 안 이동으로 다시 옴) 전역 이름이 겹치므로 문서를 새로 읽습니다.
    if (root.dataset.blackholeIntro) {
      window.location.reload();
      return;
    }
    root.dataset.blackholeIntro = 'on';
    for (const name of SCRIPTS) {
      const script = document.createElement('script');
      script.src = `${BASE}/${name}.js`;
      // 넣은 순서대로 실행되게 합니다.
      script.async = false;
      document.body.append(script);
    }
  }, []);

  return (
    <main id="main" tabIndex={-1}>
      <h1 className="visually-hidden">{site.name}</h1>
      {/* 문서를 새로 읽는 일반 링크: 블랙홀 그리기와 소리를 확실히 멈춥니다. */}
      <a id="skip" href="/">
        인트로 건너뛰기
      </a>
      {/* 화살표 키·Enter 등으로 직접 다루는 조작 화면이라 application으로 알려, 화면 읽기 프로그램이 키를 가로채지 않게 합니다. */}
      <div
        role="application"
        aria-label="회전하는 블랙홀과 빛나는 원반. 화살표 키로 둘레를 돌고, 더하기로 다가가며 한 번 더 누르면 사건의 지평선으로 떨어지고, 빼기로 돌아옵니다. Enter는 별 던지기, 대괄호는 회전 바꾸기, F는 영화 보기, L은 이름표, M은 소리, 스페이스는 멈춤, Esc는 전시실로 나가기입니다."
      >
        <canvas id="view" tabIndex={0} aria-label="블랙홀 조작 화면" />
      </div>
      <div id="glow" />
      <canvas id="light" width={1} height={1} aria-hidden="true" />
      <div id="ghost" aria-hidden="true" />
      <div id="pins" aria-hidden="true" />
      <div id="ringpin" aria-hidden="true">
        광자 고리. 블랙홀 뒤를 돌아 나온 빛으로 원반 전체가 한 번 더 보입니다
      </div>
      <div id="name" role="status" />
      <div id="foot">
        <button id="sound" type="button" hidden aria-pressed="true" aria-label="소리">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.500z" />
            <path
              className="w"
              d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"
            />
            <path className="x" d="M16 10l4.500 4.500M20.500 10L16 14.500" />
          </svg>
        </button>
        <button id="show" type="button" hidden>
          시연 보기
        </button>
        <button id="film" type="button" hidden aria-pressed="false">
          영화
        </button>
        <button id="labels" type="button" hidden aria-pressed="false">
          이름표
        </button>
        <a id="credits" href={`${BASE}/credits.txt`} target="_blank" rel="noopener">
          출처
        </a>
        <a id="enter" href="/">
          전시실 들어가기
        </a>
      </div>
      <dialog id="about" ref={about} aria-label="출처">
        <button id="shut" type="button" aria-label="닫기">
          ×
        </button>
        <div id="aboutT" />
      </dialog>
    </main>
  );
}
