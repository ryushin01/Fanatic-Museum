import { useEffect, ViewTransition } from 'react';
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
  useRouteLoaderData,
  type LinksFunction,
} from 'react-router';

import { getWorks } from '@/entities/work/index.server';
import { site } from '@/shared/config';
import { themeInitScript, useTheme } from '@/shared/lib';
import { errorMeta, NotFoundNotice, PageHeader } from '@/shared/ui';
import { BlackHole, BlackHoleSwitch, useBlackHoleOn } from '@/widgets/black-hole';
import { SiteFooter } from '@/widgets/site-footer';
import { SiteHeader } from '@/widgets/site-header';

import { FONT_FACE_CSS, FontLoader, MUSEUM_CLASSIC_FILES } from './fonts/font-loader';
import { reportError } from './monitoring';
import { MotionProvider } from './motion/motion-provider';
import { RouteAnnouncer } from './navigation/route-announcer';
import './styles/global.css';

/** 빌드할 때 한 번 실행됩니다. 푸터의 소장품 수만 넘겨, 소장품 데이터가 모든 페이지의 JS에 실리지 않게 합니다. */
export async function loader() {
  return { workCount: (await getWorks()).length };
}

export const links: LinksFunction = () => [
  { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
  { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
  { rel: 'manifest', href: '/manifest.webmanifest' },
  // 한글 클래식체(통파일): 바로 받기 시작하고, 다 받을 때까지 FontLoader가 로딩 화면을 보여 줌
  ...MUSEUM_CLASSIC_FILES.map((href) => ({
    rel: 'preload',
    href,
    as: 'font',
    type: 'font/woff',
    crossOrigin: 'anonymous' as const,
  })),
];

/**
 * 루트에서 그리는 화면(오류 화면, 페이지를 받기 전의 앱 셸)의 제목.
 * 페이지가 그려지면 각 페이지의 meta가 이것을 대신합니다.
 */
export function meta({ error }: { error?: unknown }) {
  if (error) return errorMeta(error);
  return [{ title: `${site.name} — ${site.tagline}` }];
}

/** 페이지 바탕색(global.css의 --color-bg)과 같은 주소창 색 */
const THEME_COLOR = { light: '#ffffff', dark: '#000000' } as const;

export function Layout({ children }: { children: React.ReactNode }) {
  // 사용자가 고른 테마(시스템·라이트·다크)입니다.
  const [theme] = useTheme();
  // 푸터에 쓸 소장품 수를 루트 로더에서 가져옵니다.
  const root = useRouteLoaderData<typeof loader>('root');
  // 백오피스(/admin)와 인트로(/intro)는 공개 사이트의 머리글·푸터·글꼴 로딩 화면 없이 자기 화면을 그립니다.
  const { pathname } = useLocation();
  // 블랙홀이 켜져 있으면 화면이 캔버스 안에 있어, 전환 효과가 안쪽 조각을 캔버스 밖에 따로 그립니다. 그동안은 끕니다.
  const blackHole = useBlackHoleOn();
  const admin = /^\/(admin|intro)(\/|$)/.test(pathname);
  return (
    // 저장된 테마는 그리기 전에 인라인 스크립트가 data-theme으로 적용하므로 html 속성 차이는 허용합니다.
    // 하이드레이션 뒤에는 React도 같은 값을 그려, 오류 등으로 문서를 다시 그려도 테마가 풀리지 않습니다.
    <html lang="ko" data-theme={theme === 'system' ? undefined : theme} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        {/* 그리기 전에 저장된 테마를 적용해 첫 화면에서 색이 번쩍이지 않게 합니다. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* 모바일 주소창 색: 테마를 고르면 그 색, 시스템이면 운영체제 설정을 따릅니다 */}
        {theme === 'system' ? (
          <>
            <meta
              name="theme-color"
              content={THEME_COLOR.light}
              media="(prefers-color-scheme: light)"
            />
            <meta
              name="theme-color"
              content={THEME_COLOR.dark}
              media="(prefers-color-scheme: dark)"
            />
          </>
        ) : (
          <meta name="theme-color" content={THEME_COLOR[theme]} />
        )}
        <meta property="og:site_name" content={site.name} />
        <Meta />
        <Links />
        {/* 글꼴 선언을 문서에 직접 넣어 로딩 화면과 함께 쓰입니다. */}
        <style id="font-faces" dangerouslySetInnerHTML={{ __html: FONT_FACE_CSS }} />
      </head>
      <body>
        {admin ? (
          <>
            <a className="skip-link" href="#main">
              본문 바로가기
            </a>
            {children}
          </>
        ) : (
          <>
            <FontLoader />
            <MotionProvider>
              <a className="skip-link" href="#main">
                본문 바로가기
              </a>
              {/* 블랙홀을 켜면 안쪽 상자째 캔버스 안으로 옮겨 그립니다. 바깥 상자는 그동안 문서 높이를 지킵니다. */}
              <div data-site-slot="">
                <div data-site="">
                  <SiteHeader />
                  <main id="main" tabIndex={-1}>
                    {/* 화면 전환 효과입니다. 움직임 줄이기에서는 꺼집니다. */}
                    {/* 경로가 바뀔 때만 전환하고, 같은 화면 안의 변화(검색 조건 등)는 전환 없이 바로 바꿉니다. */}
                    <ViewTransition
                      key={pathname}
                      default={blackHole ? 'none' : 'auto'}
                      update="none"
                    >
                      {children}
                    </ViewTransition>
                  </main>
                  <SiteFooter workCount={root?.workCount} extra={<BlackHoleSwitch />} />
                </div>
              </div>
              <BlackHole />
              <RouteAnnouncer />
            </MotionProvider>
          </>
        )}
        {/* 이동한 뒤 스크롤 위치를 기억하고 되살립니다. */}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function HydrateFallback() {
  return (
    <p className="container" style={{ paddingBlock: 80 }}>
      불러오는 중…
    </p>
  );
}

export function ErrorBoundary({ error }: { error: unknown }) {
  // 없는 주소(404)는 오류 보고 없이 안내 화면만 보여 줍니다.
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  // 렌더는 여러 번 돌 수 있어, 화면에 나온 뒤 한 번만 보냅니다.
  useEffect(() => {
    if (!notFound) reportError(error);
  }, [error, notFound]);

  if (notFound) return <NotFoundNotice />;
  return (
    <PageHeader
      eyebrow="Error"
      title="문제가 생겼습니다"
      description="잠시 뒤 다시 시도해 주세요. 문제가 이어지면 GitHub 저장소에 알려 주세요."
    >
      <p style={{ marginTop: 24 }}>
        {/* 화면 상태가 망가졌을 수 있어 새로 불러오는 일반 링크로 둡니다. */}
        <a href="/">홈으로 가기</a>
      </p>
    </PageHeader>
  );
}
