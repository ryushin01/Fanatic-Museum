# 아키텍처

한 사람의 서브컬처 대장정을 소장품처럼 전시하는 정적 사이트입니다. 서버·데이터베이스·계정이 없습니다. 선택 이유는 [ADR-001](adr/001-react-router-정적-사전-렌더링.md), 구체적인 규칙은 [개발 가이드](DEVELOPMENT.md), 색·글꼴·부품은 [디자인 시스템](DESIGN_SYSTEM.md), 흐름별 그림은 [시퀀스 다이어그램](sequence-diagrams.md), 운영은 [운영 매뉴얼](RUNBOOK.md)에 있습니다.

## 화면 축

| 축            | 주소                                                                                                    | 설명                                                                                                                                                                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 공개 전시실   | `/`, `/works`, `/works/:slug`, `/categories/:slug`, `/authors`, `/authors/:slug`, `/timeline`, `/about` | 소장품·작가·연표                                                                                                                                                                                                                              |
| 인트로        | `/intro`, `/intro/classic`                                                                              | `/intro`: 블랙홀 인트로. 레퍼런스 스크립트(`public/intro-ref/blackhole/`)를 이 화면에서만 불러 WebGL2로 그림, 건너뛰기 링크·Esc로 `/`에 들어감(문서를 새로 읽음). `/intro/classic`: 예전 타이틀 화면(CSS 연출). 둘 다 `noindex`·사이트맵 제외 |
| 백오피스 데모 | `/admin`, `/admin/works`, `/admin/works/:slug`, `/admin/stats`                                          | 브라우저 안에서만 도는 데모. 입장 표시는 `sessionStorage`, 수정은 `localStorage`에만 남고 공개 사이트에 반영되지 않음. `noindex`·`robots.txt`·사이트맵 제외                                                                                   |
| 정적 JSON API | `/api/works.json`, `/api/works/:file`, `/api/categories.json`, `/api/authors.json`                      | 빌드할 때 만든 파일. 스키마는 `openapi/archive.yaml`                                                                                                                                                                                          |
| Storybook     | `/storybook/index.html`                                                                                 | 공용 부품 스토리와 axe 검사                                                                                                                                                                                                                   |

## 블랙홀 화면 요소

`src/widgets/black-hole`이 루트 레이아웃에 하나 붙습니다. 분석과 대조 결과는 [black-hole-element.md](black-hole-element.md)에 있습니다.

- 루트 레이아웃은 머리글·본문·푸터를 `[data-site-slot]` > `[data-site]` 두 상자로 감쌉니다. 켜면 안쪽 상자를 캔버스 안으로 `moveBefore`로 옮기고, 바깥 상자는 같은 높이로 남아 문서 스크롤을 지킵니다.
- 켜짐 상태는 `model/hole-state`의 작은 저장소 하나입니다. 푸터의 단추(`BlackHoleSwitch`), 단추 줄, 화면 전환을 끄는 루트 레이아웃이 함께 읽습니다.
- 모든 화면에 실리는 것은 켤지 정하는 부분뿐이고, 단추 줄·본체(`black-hole-room`)와 셰이더·소리·영상은 켤 때 받습니다.
- 보안 헤더는 그대로입니다(스크립트·영상·셰이더 모두 같은 사이트).

## 계층(Feature-Sliced Design)

`src/app` → `pages` → `widgets` → `entities` → `shared` 순서로 위 층만 아래 층을 가져옵니다(`pnpm lint:fsd`, Steiger).

- `app`: 루트 레이아웃(`root.tsx`), 라우트 설정(`routes.ts`)과 라우트 모듈(`routes/`), 전역 스타일, 모니터링, Motion 설정.
- `pages`: 화면마다 슬라이스. 백오피스 화면은 `admin`, `admin-works`, `admin-work`, `admin-stats`(분류별 수·비율. 빌드할 때 세어 숫자만 넘김).
- `widgets`: 헤더, 푸터, 소장품 목록, 백오피스 틀(`admin-shell`).
- `entities`: 소장품·카테고리·작가 데이터와 표지.
- `shared`: OpenAPI 타입, 설정, 유틸리티, 공용 UI, Motion 부품.

## 렌더링과 데이터 흐름

1. `react-router.config.ts`의 `ssr: false` + `prerender` 목록(모든 화면과 `/api/*.json`)을 빌드할 때 HTML·JSON으로 그립니다(`build/client`).
2. 소장품 데이터(`works`)는 `*.server.ts`로만 가져와 클라이언트 번들에 싣지 않습니다. 루트 로더는 푸터의 소장품 수만 넘깁니다.
3. 브라우저에서는 하이드레이션한 뒤 이동합니다. 미리 그린 HTML과 달라지는 값(주소의 검색 조건)은 `useHydrated()` 뒤에 씁니다.
4. 없는 주소는 `404.html`(앱 셸)과 라우트의 404 경계가 같은 안내를 그립니다.

## 상태·애니메이션

- 소장품 찾기의 검색 조건·결과만 MobX(`WorkFilterStore`, 화면마다 새로 만듦)로 다룹니다.
- 움직임은 Motion(`MotionConfig reducedMotion="user"`, `LazyMotion strict`). 움직임 줄이기에서는 애니메이션을 끕니다.

## 백오피스 레퍼런스 자산

`public/admin-ref/`에 레퍼런스 사이트(aintronerd.com, erikte-travel.space, 4goal.app)에서 허락받고 받아 둔 원본(HTML·스타일·모듈·3D 모델·이미지·글꼴)이 있습니다. 번들 밖 정적 파일이라 ESLint·Prettier·Stylelint 대상이 아닙니다. 대시보드는 `dashboard.html`을 불러와 그린 뒤 `src/concept.js`를 한 번만 불러 움직이며, 스타일은 백오피스 라우트의 `links`로만 불러옵니다. 백오피스 안 이동은 원본 모듈을 확실히 멈추기 위해 문서를 새로 읽는 `<a href>`입니다.

## 빌드와 배포

`pnpm build:all` = 앱 사전 렌더링 + `scripts/prune-assets.mjs` + `scripts/sitemap.mjs` + Storybook. 결과 `build/client`를 Cloudflare Workers 정적 자산(`main`만 배포)이 올립니다([DEPLOYMENT](../DEPLOYMENT.md)). 보안 헤더는 `public/_headers`에 있습니다.

## 검사

`pnpm check`(`scripts/check.mjs`)가 CI와 같은 검사를 같은 순서로 돌립니다: format, lint(ESLint + jsx-a11y strict), lint:css(Stylelint), lint:fsd, api:check, typecheck, 커버리지 단위 테스트, 빌드와 size-limit, Storybook axe, Playwright E2E(axe·오프라인), 시각 회귀, Lighthouse. 커밋 전에는 Husky + lint-staged가 바뀐 파일에 ESLint·Stylelint·Prettier를 돌립니다.
