import type { LinksFunction } from 'react-router';

/**
 * 백오피스 화면 스타일: https://aintronerd.com/ 의 스타일시트(원본)를 public/admin-ref/src에 받아 둔 것입니다.
 * 원본 페이지가 불러오는 순서 그대로입니다. 백오피스 경로에서만 불러오도록 라우트의 links로 내보냅니다.
 */
export const ADMIN_STYLESHEETS = [
  // 백오피스 글꼴: 영문 Oxanium, 한글 갈무리11(쓰는 글자만 남긴 서브셋)
  '/admin-ref/fonts/fonts.css',
  '/admin-ref/src/legal.css',
  '/admin-ref/src/intro.css',
  '/admin-ref/src/concept.css',
  '/admin-ref/src/mission-control.css',
  '/admin-ref/src/dashboard-refresh.css',
  '/admin-ref/src/protocol-windows.css',
  '/admin-ref/src/card-palette.css',
  // 원본 위에 덧씌우는 접근성·데모 안내용 보정(최소한만)
  '/admin-ref/src/fm-overrides.css',
] as const;

/** 인트로 로딩 화면(erikte-travel.space) 스타일 */
export const ADMIN_INTRO_STYLESHEET = '/admin-ref/intro/intro.css';

export const adminLinks: LinksFunction = () =>
  ADMIN_STYLESHEETS.map((href) => ({ rel: 'stylesheet', href }));

export const adminIntroLinks: LinksFunction = () => [
  ...adminLinks(),
  { rel: 'stylesheet', href: ADMIN_INTRO_STYLESHEET },
];
