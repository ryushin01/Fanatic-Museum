# 아키텍처

한 사람의 서브컬처 대장정을 소장품처럼 전시하는 정적 사이트입니다. 서버·데이터베이스·계정이 없습니다. 선택 이유는 [ADR-001](adr/001-react-router-정적-사전-렌더링.md), 구체적인 규칙은 [개발 가이드](DEVELOPMENT.md), 색·글꼴·부품은 [디자인 시스템](DESIGN_SYSTEM.md), 흐름별 그림은 [시퀀스 다이어그램](sequence-diagrams.md), 운영은 [운영 매뉴얼](RUNBOOK.md)에 있습니다.

## 화면 축

| 축            | 주소                                                                                                    | 설명                                                                                                                                                                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 공개 전시실   | `/`, `/works`, `/works/:slug`, `/categories/:slug`, `/authors`, `/authors/:slug`, `/timeline`, `/about` | 소장품·작가·연표                                                                                                                                                                                                                              |
| 인트로        | `/intro`, `/intro/classic`                                                                              | `/intro`: 블랙홀 인트로. 레퍼런스 스크립트(`public/intro-ref/blackhole/`)를 이 화면에서만 불러 WebGL2로 그림, 건너뛰기 링크·Esc로 `/`에 들어감(문서를 새로 읽음). `/intro/classic`: 예전 타이틀 화면(CSS 연출). 둘 다 `noindex`·사이트맵 제외 |
| 백오피스 데모 | `/admin`, `/admin/works`, `/admin/works/:slug`                                                          | 브라우저 안에서만 도는 데모. 입장 표시는 `sessionStorage`, 수정은 `localStorage`에만 남고 공개 사이트에 반영되지 않음. `noindex`·`robots.txt`·사이트맵 제외                                                                                   |
| 정적 JSON API | `/api/works.json`, `/api/works/:file`, `/api/categories.json`, `/api/authors.json`                      | 빌드할 때 만든 파일. 스키마는 `openapi/archive.yaml`                                                                                                                                                                                          |
| Storybook     | `/storybook/index.html`                                                                                 | 공용 부품 스토리와 axe 검사                                                                                                                                                                                                                   |

## 계층(Feature-Sliced Design)

`src/app` → `pages` → `widgets` → `entities` → `shared` 순서로 위 층만 아래 층을 가져옵니다(`pnpm lint:fsd`, Steiger).

- `app`: 루트 레이아웃(`root.tsx`), 라우트 설정(`routes.ts`)과 라우트 모듈(`routes/`), 전역 스타일, 모니터링, Motion 설정.
- `pages`: 화면마다 슬라이스. 백오피스 화면은 `admin`, `admin-works`, `admin-work`.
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

## 블랙홀 화면 요소

`src/widgets/black-hole`이 공개 전시실 레이아웃(`app/root.tsx`)에 하나 붙습니다. 분석과 대조 결과는 [blackhole-reference.md](blackhole-reference.md)에 있습니다.

| 곳                              | 하는 일                                                                                                                                                |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ui/black-hole.tsx`             | 아래 가운데의 단추 줄(블랙홀·질량·소리)과 엔진이 쓸 요소(캔버스 두 장, 잡는 단추, 힌트, 필터 정의). 켜짐 여부는 저장된 값·홈인지·움직임 줄이기로 정함  |
| `model/`                        | 순수 계산: 빛의 휨 표와 변위 지도(`physics`), 움직임 규칙(`motion`), 켜고 끄기 기억(`preference`), 필터 대상 고르기(`targets`)                         |
| `lib/`(처음 켤 때만 받음)       | `engine`(상태·프레임·끌기·키보드·누름 옮기기), `renderer`·`shaders`(WebGL2 두 층), `lens-filter`(SVG 변위 필터 여섯 개), `load`(표를 나눠 만들고 붙임) |
| `public/blackhole-ref/sound.js` | 레퍼런스의 소리 스크립트. 소리를 켤 때만 받음                                                                                                          |

굽히는 차례: 렌즈(반지름 3 × 아인슈타인 반지름)에 닿는 구획을 고름 → 구획마다 `filter: url(#fm-black-hole-lens-N)`과 `translate: 0 0 0`(WebKit의 필터 좌표 기준) → 원 안은 변위 지도대로 민 그림으로 바꿈 → 그 위에 곱하기 층(`mix-blend-mode: multiply`)과 더하기 층(`plus-lighter`). 블랙홀의 자리는 문서 좌표라 페이지와 함께 스크롤됩니다. 보안 헤더는 그대로입니다(변위 지도는 `img-src data:`, 스크립트는 같은 사이트).
