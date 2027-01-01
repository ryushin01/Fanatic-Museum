# Fanatic Museum - 서브컬처 대장정

[![CI](https://github.com/ryushin01/Fanatic-Museum/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ryushin01/Fanatic-Museum/actions/workflows/ci.yml)
![version](https://img.shields.io/badge/version-1.21.0-12dcd4)
![Storybook](https://img.shields.io/badge/Storybook-11-FF4785?logo=storybook&logoColor=white)

애니메이션, 게임, 라이트 노벨, 판타지 소설, 만화·웹툰, 피규어, 프라모델까지. 한 사람의 서브컬처 대장정을 소장품처럼 번호를 붙여 전시하는 박물관입니다.

**[전시실 바로 보기](https://fanatic-museum-ryushin01.ryushin01.workers.dev/)** · [백오피스 데모](https://fanatic-museum-ryushin01.ryushin01.workers.dev/admin) · [Storybook](https://fanatic-museum-ryushin01.ryushin01.workers.dev/storybook/index.html) · [정적 API](https://fanatic-museum-ryushin01.ryushin01.workers.dev/api/works.json)

> **프로젝트 상태:** 포트폴리오 프로젝트입니다. 작품 이미지의 저작권은 각 저작권자에게 있어, 고화질 이미지는 관리자 컴퓨터에만 보관하고 공개 사이트에는 작품 번호와 대표색으로 만든 자리 표시 그래픽을 보여 줍니다. 이미지를 받는 곳과 글꼴의 출처는 아래 [출처](#출처)에 모았습니다.

## 목차

- [핵심 화면](#핵심-화면)
- [주요 기능](#주요-기능)
- [기술 스택](#기술-스택)
- [시작하기](#시작하기)
- [프로젝트 구조](#프로젝트-구조)
- [문서](#문서)
- [웹 폰트](#웹-폰트)
- [출처](#출처)

## 핵심 화면

| 인트로                                                                                               | 모바일 인트로                                                                                    |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| ![회전하는 블랙홀과 주황빛 원반, 분류 이름 여섯 개가 이음선으로 붙은 첫 화면](docs/images/intro.jpg) | <img src="docs/images/mobile-intro.jpg" alt="세로 화면의 블랙홀과 분류 이름 이름표" width="240"> |

| 홈                                                                                               | 소장품 목록                                                              |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| ![Fanatic Museum, 서브컬처 대장정이라는 큰 제목과 소장품·카테고리·나라 수](docs/images/home.jpg) | ![번호가 붙은 표지 전시 띠와 소장품 목록 행](docs/images/home-index.jpg) |

| 작품 상세                                                                      | 소장품 찾기                                                                       |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| ![사이버 포뮬러의 분류·제작·감독 정보와 소개, 전시 메모](docs/images/work.jpg) | ![검색창과 분류·정렬 토글, 만화·웹툰으로 거른 결과](docs/images/works-filter.jpg) |

| 대장정 연표                                                       | 작가                                                                                |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| ![1980년대부터 연대별로 나눈 작품 연표](docs/images/timeline.jpg) | ![박건, 박성우, 박진환, 이경영, 이영도 작가 소개와 소장품](docs/images/authors.jpg) |

| 블랙홀                                                                                             |
| -------------------------------------------------------------------------------------------------- |
| ![홈의 제목 옆에서 글자를 휘게 하는 주황빛 블랙홀과 아래 조절 단추 줄](docs/images/black-hole.jpg) |

| 모바일 홈                                                                                              | 모바일 작품 상세                                                                    | 모바일 다크 모드                                                                           |
| ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| <img src="docs/images/mobile-home.jpg" alt="모바일 홈의 두 줄 제목과 선 그림, 두 줄 헤더" width="240"> | <img src="docs/images/mobile-work.jpg" alt="모바일 브레이커 상세 화면" width="240"> | <img src="docs/images/mobile-dark.jpg" alt="어두운 화면의 이영도 작가 페이지" width="240"> |

| 홈 전시관                                                                                                | 모바일 전시관                                                                                     |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| ![옅은 회색 카드에 대표 소장품 세 점과 이름·설명·전시 수를 담은 여덟 전시관](docs/images/home-halls.jpg) | <img src="docs/images/mobile-halls.jpg" alt="한 줄에 하나씩 쌓인 모바일 전시관 카드" width="240"> |

| Storybook                                                                  |
| -------------------------------------------------------------------------- |
| ![스와이프 갤러리 스토리를 보여 주는 Storybook](docs/images/storybook.jpg) |

### 백오피스 데모

공개 전시실과 별개 화면인 백오피스(`/admin`) 데모입니다. 계정이나 서버는 없고, 화면과 데이터는 모두 브라우저 안에서만 돕니다.

**[백오피스 열기](https://fanatic-museum-ryushin01.ryushin01.workers.dev/admin)**

**들어가는 방법:** `/admin`을 열면 인트로 로딩 화면이 나옵니다(탭마다 처음 한 번). 한가운데의 스크롤 다운 버튼이나 Esc를 누르거나 6초를 기다린 뒤, **관리자로 둘러보기**를 누르면 대시보드로 들어갑니다.

| 되는 것                                                                                                                       | 안 되는 것                                                                |
| ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 대시보드(캔버스 장면과 계기판이 돌아가는 관제 화면)                                                                           | 로그인, 사용자 계정, 서버 저장                                            |
| 전시 콘텐츠 목록(검색·분류·상태·수정한 것만 거르기, 열 머리글 정렬), 상세, 편집(제목·원제·별명·연도·소개·전시 메모·공개 상태) | 수정을 공개 전시실에 반영하기(수정은 이 브라우저의 localStorage에만 남음) |
| 소장품별 수정 되돌리기, 푸터의 데모 나가기·초기화(입장 상태와 저장된 수정을 모두 지움)                                        | 소장품 추가·삭제, 이미지 올리기                                           |

| 인트로 로딩                                                               | 데모 입장                                                                   |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| ![HUD 로딩 화면 한가운데의 스크롤 다운 버튼](docs/images/admin-intro.jpg) | ![관리자로 둘러보기 버튼이 있는 데모 입장 화면](docs/images/admin-gate.jpg) |

| 대시보드                                                                     | 전시 콘텐츠 편집                                       |
| ---------------------------------------------------------------------------- | ------------------------------------------------------ |
| ![유리 두뇌와 계기판 카드가 있는 관제 화면](docs/images/admin-dashboard.jpg) | ![소장품 상세와 편집 양식](docs/images/admin-work.jpg) |

디자인은 허락받은 세 레퍼런스(본 화면 aintronerd.com, 인트로 로딩 erikte-travel.space, 스크롤 다운 버튼 4goal.app)를 그대로 옮겼습니다. 원본 자산을 `public/admin-ref/`에 받아 두어 바깥 네트워크 없이도 뜹니다([출처](#출처)). 검색에는 싣지 않습니다(`noindex`, `robots.txt`의 `Disallow: /admin`).

## 주요 기능

| 메뉴      | 내용                                                                                                                                                                                                                                                                                                                                                                                                              |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 홈        | 마우스를 따라 휘는 선 그림, 카테고리 칩, 밀어서 넘기는 전시 띠, 숫자 줄, 번호순 소장품 목록, 카테고리 전시관 카드                                                                                                                                                                                                                                                                                                 |
| 소장품    | 제목·원제·줄임말·작가 검색(초성도), 분류(여러 개) 필터, 번호·처음 나온 해·가나다 정렬, 조건을 주소에 남겨 공유                                                                                                                                                                                                                                                                                                    |
| 작품 상세 | 만든 사람과 작가 페이지 연결, 전시 메모, 스와이프 갤러리와 크게 보기, 이전·다음 소장품                                                                                                                                                                                                                                                                                                                            |
| 카테고리  | 게임, 소설, 라이트 노벨, 만화·웹툰, 애니메이션, 피규어, 프라모델                                                                                                                                                                                                                                                                                                                                                  |
| 작가      | 박건, 박성우, 박진환, 이경영, 이영도의 소개와 소장품                                                                                                                                                                                                                                                                                                                                                              |
| 연표      | 처음 나온 해 순서로 따라가는 1987년부터의 대장정                                                                                                                                                                                                                                                                                                                                                                  |
| 정적 API  | `/api/works.json`, `/api/works/{slug}.json`, `/api/categories.json`, `/api/authors.json`                                                                                                                                                                                                                                                                                                                          |
| 인트로    | `/intro`: 회전하는 블랙홀을 실시간으로 그리는 첫 화면(WebGL2). 끌어서 돌아보기, 별 던지기, 블랙홀 돌리기, 확대해 떨어지기, 소리. 건너뛰기 링크·Esc로 전시실에 들어감(푸터의 "인트로 다시 보기"). 예전 타이틀 화면은 `/intro/classic`(푸터의 "예전 인트로 보기", [대조표](docs/blackhole-reference.md))                                                                                                            |
| 블랙홀    | 켜면 전시실 전체가 블랙홀 둘레에서 실제로 휘어 보임. 끌어 옮기기, 질량, 낱말 넣기, 배고픔(닿은 글과 그림을 삼킴)과 되돌리기, 소리, 제목 고쳐 쓰기. 글자 선택·링크·키보드·스크롤은 그대로이고 끄면 원래대로 돌아옴. 홈에서는 스스로 켜지고 다른 화면은 푸터의 "블랙홀 켜기". 그래픽 카드가 있는 컴퓨터의 Chrome·Edge 157 이상에서 되고, 다른 브라우저와 휴대폰은 안내와 영상([대조표](docs/black-hole-element.md)) |
| 백오피스  | `/admin` 데모: 인트로 로딩, 관리자로 둘러보기, 대시보드, 전시 콘텐츠 목록(거르기·정렬)·상세·편집, 소장품 통계(위 [백오피스 데모](#백오피스-데모))                                                                                                                                                                                                                                                                 |

소장품 33점(애니메이션·영화·게임·라이트 노벨·한국 판타지 소설·한국 만화와 웹툰·피규어·프라모델), 라이트·다크·시스템 테마, 키보드와 화면 낭독기 사용을 지원합니다. 링크를 공유하면 작품마다 미리보기 그림이 함께 나옵니다.

## 기술 스택

![React, TypeScript, Vite, Vitest, pnpm](https://skillicons.dev/icons?i=react,ts,vite,vitest,pnpm)

| 구분       | 사용 기술                                                                                                                                                                                                                          |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 프레임워크 | React Router 8(프레임워크 모드, 정적 사전 렌더링), React 19, TypeScript 7                                                                                                                                                          |
| 상태 관리  | MobX 7 + mobx-react-lite(소장품 찾기의 검색 조건·결과 스토어)                                                                                                                                                                      |
| UI·접근성  | React Aria Components, CSS Modules, 웹 폰트(전시실 Archivo·국립박물관문화재단 클래식체, 예전 인트로 New Rocker·민산스, 백오피스 Oxanium·갈무리11, 백오피스 인트로 Quantico, 공유 이미지는 MedievalSharp), CSS scroll-snap 스와이프 |
| 애니메이션 | Motion(`motion/react`, `LazyMotion` + `m`): 전시 띠 끌어 넘기기(drag·관성), 갤러리 크게 보기 공유 레이아웃 전환(`layoutId`)                                                                                                        |
| API        | OpenAPI 3.1 문서와 openapi-typescript 타입 생성, 정적 JSON API                                                                                                                                                                     |
| 검색·공유  | canonical·Open Graph·JSON-LD(schema.org), 웹 앱 매니페스트, sitemap·robots                                                                                                                                                         |
| 모니터링   | Sentry(`@sentry/react-router`), web-vitals                                                                                                                                                                                         |
| 성능 예산  | Lighthouse CI, size-limit, 반응형 이미지(`srcset`·`fetchpriority`), sharp WebP 변환                                                                                                                                                |
| 품질       | ESLint(`eslint-plugin-jsx-a11y` strict), Steiger(FSD), Prettier, Vitest + Testing Library, Storybook 11 스토리 테스트, Playwright + axe E2E                                                                                        |
| 배포       | Cloudflare Workers 정적 자산(보안 헤더·CSP), GitHub Actions, Dependabot                                                                                                                                                            |

## 시작하기

Node.js 26(`.nvmrc`)과 pnpm 12가 필요합니다.

```bash
nvm use
corepack enable pnpm
pnpm install
pnpm dev    # http://localhost:5173
```

`.env` 없이 바로 돕니다. 환경 변수는 오류 수집용 `VITE_SENTRY_DSN`(선택, `.env.example`)뿐이고 비워 두면 Sentry를 받지 않습니다.

### 오프라인으로 보기

사이트는 네트워크가 끊겨도 그대로 보입니다. 소장품 데이터는 빌드할 때 HTML과 정적 JSON에 들어가고, 글꼴·아이콘은 같은 사이트에서 주며(외부 CDN 없음), 작품 이미지 자리에는 대표색과 번호로 그린 자리 표시 그래픽을 씁니다([소장품 이미지](docs/DEVELOPMENT.md#소장품-이미지)). 로컬 보관함 이미지를 받지 못해도 그 이미지만 자리 표시 그래픽으로 바뀝니다.

```bash
pnpm build && pnpm preview  # 한 번 빌드한 뒤에는 네트워크 없이 http://localhost:4173
pnpm test:offline           # localhost 밖 요청을 모두 막고 모든 화면·주요 상태를 axe와 함께 검사
pnpm test:offline:prod      # 운영 배포본에서 바깥 요청(Sentry 등)을 막아도 같은 내용이 보이는지 검사
```

| 명령                                        | 설명                                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `pnpm build` / `preview`                    | 정적 사전 렌더링 빌드 / 빌드 결과 미리보기(`http://localhost:4173`)                        |
| `pnpm build:all`                            | 앱과 Storybook(`/storybook`)을 함께 빌드                                                   |
| `pnpm media:download` / `media:build`       | 작품 이미지를 `~/Documents/Archive/Database/Fanatic-Museum/`에 받기 / 화면용 변환본 만들기 |
| `pnpm lint` / `lint:fsd` / `typecheck`      | ESLint / FSD 검사 / 타입 검사                                                              |
| `pnpm test` / `test:e2e`                    | 단위·스토리 테스트 / 프로덕션 빌드 E2E(오프라인 검사 포함)                                 |
| `pnpm size` / `lhci`                        | 번들 크기 예산 / Lighthouse 예산                                                           |
| `pnpm check`                                | CI와 같은 검사 전부(커버리지·시각 회귀 포함)                                               |
| `pnpm test:coverage` / `test:visual:docker` | 커버리지 기준 / 시각 회귀(Playwright 공식 Linux 이미지)                                    |
| `pnpm api:types`                            | OpenAPI 문서에서 타입 다시 생성                                                            |
| `pnpm og:build`                             | 공유 미리보기 이미지(`public/og/`) 다시 만들기                                             |
| `pnpm screenshots`                          | 이 README의 화면(`docs/images/`) 다시 찍기(`pnpm build:all` → `pnpm preview` 뒤)           |

## 프로젝트 구조

```
docs/            개발 가이드·아키텍처·디자인 시스템·운영 문서, README 화면(images/)
openapi/         정적 API 문서(OpenAPI 3.1)
public/          보안 헤더(_headers), 공유 이미지(og/), 인트로·블랙홀·백오피스 레퍼런스 자산(intro-ref/, blackhole-ref/, admin-ref/)
scripts/         검사(check.mjs)·화면 촬영·공유 이미지·사이트맵 스크립트
scripts/media/   이미지 다운로드·변환 스크립트와 작품별 출처
e2e/             E2E 테스트 (접근성·레이아웃·이동·API·오프라인)
src/
├─ app/          루트 레이아웃, 라우트, 전역 스타일, 모니터링
├─ pages/        홈, 소장품, 작품, 카테고리, 작가, 연표, 소개, 인트로, 백오피스(대시보드·전시 콘텐츠·통계)
├─ widgets/      헤더(테마 전환), 푸터, 소장품 목록, 백오피스 틀(데모 입장)
├─ entities/     소장품, 카테고리, 작가
└─ shared/       API 타입, 설정, 유틸리티, 공용 UI
```

## 문서

| 문서                                                                                    | 내용                                                                                              |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| [개발 가이드](docs/DEVELOPMENT.md)                                                      | FSD 구조, 사전 렌더링, 글꼴, 검색·공유 정보, 이미지 보관함, 모니터링, 접근성, 테스트              |
| [아키텍처](docs/ARCHITECTURE.md) · [ADR](docs/adr/001-react-router-정적-사전-렌더링.md) | 화면 축, FSD 계층, 렌더링·데이터 흐름, 백오피스 레퍼런스 자산                                     |
| [디자인 시스템](docs/DESIGN_SYSTEM.md)                                                  | 색(밝게·어둡게)·글꼴·격자 토큰, 공용 표시·부품                                                    |
| [시퀀스 다이어그램](docs/sequence-diagrams.md)                                          | 빌드할 때 사전 렌더링과 이미지, 검색 조건을 주소에 남기기, 정적 JSON API, 백오피스 데모 입장·편집 |
| [배포](DEPLOYMENT.md) · [운영 매뉴얼](docs/RUNBOOK.md)                                  | Cloudflare 배포·롤백, 장애 대응                                                                   |
| [로드맵](ROADMAP.md) · [보안 정책](SECURITY.md) · [결정 기록](docs/DECISIONS.md)        | 지나온 단계와 다음 후보, 취약점 제보 방법, 질문·결정                                              |
| [버전 기록](CHANGELOG.md)                                                               | 버전별 변경 내용                                                                                  |

## 웹 폰트

| 글꼴                        | 쓰는 곳                                     | 굵기         | 저작자                                             | 라이선스                             | 원본                                                                                                                 |
| --------------------------- | ------------------------------------------- | ------------ | -------------------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Archivo                     | 영문·숫자 (제목·본문)                       | 100~900 가변 | Omnibus-Type                                       | SIL OFL 1.1                          | [Google Fonts](https://fonts.google.com/specimen/Archivo) · [Fontsource](https://fontsource.org/fonts/archivo)       |
| New Rocker                  | 영문 (예전 인트로 `/intro/classic`)         | 400          | The New Rocker Project Authors                     | SIL OFL 1.1                          | [Google Fonts](https://fonts.google.com/specimen/New+Rocker) · [Fontsource](https://fontsource.org/fonts/new-rocker) |
| Marcellus SC                | 영문 (예전 인트로 하단 버튼)                | 400          | Astigmatic                                         | SIL OFL 1.1                          | [Google Fonts](https://fonts.google.com/specimen/Marcellus+SC)                                                       |
| 민산스 (Min Sans)           | 한글 (예전 인트로, 쓰는 글자만 남긴 서브셋) | 400·700      | 김진성                                             | SIL OFL 1.1                          | [눈누](https://noonnu.cc/font_page/828)                                                                              |
| Oxanium                     | 영문·숫자 (백오피스)                        | 400·500·700  | Severin Meyer 외 The Oxanium Project Authors       | SIL OFL 1.1                          | [Google Fonts](https://fonts.google.com/specimen/Oxanium) · [Fontsource](https://fontsource.org/fonts/oxanium)       |
| Quantico                    | 영문 (백오피스 인트로 로딩)                 | 400·700      | Rodrigo Fuenzalida 외 The Quantico Project Authors | SIL OFL 1.1                          | [Google Fonts](https://fonts.google.com/specimen/Quantico) · [Fontsource](https://fontsource.org/fonts/quantico)     |
| 갈무리11                    | 한글 (백오피스, 쓰는 글자만 남긴 서브셋)    | 400·700      | Lee Minseo(quiple)                                 | SIL OFL 1.1                          | [galmuri.quiple.dev](https://galmuri.quiple.dev/) · [npm galmuri](https://www.npmjs.com/package/galmuri)             |
| MedievalSharp               | 공유 이미지의 영문 제목                     | 400          | Wojciech Kalinowski                                | SIL OFL 1.1                          | [Google Fonts](https://fonts.google.com/specimen/MedievalSharp)                                                      |
| 국립박물관문화재단 클래식체 | 한글 (제목·본문)                            | 500·700      | 국립박물관문화재단                                 | 무료(배포·웹 임베딩 가능, 수정 금지) | [눈누](https://noonnu.cc/font_page/326)                                                                              |

모두 같은 사이트에서 제공합니다(외부 글꼴 CDN 없음). 갈무리11·민산스 서브셋은 `pnpm fonts:galmuri`·`pnpm fonts:intro-ko`로 만듭니다. 클래식체는 수정 금지라 원본을 그대로 쓰고 다 받을 때까지 로딩 화면으로 덮습니다([개발 가이드](docs/DEVELOPMENT.md#글꼴), 라이선스 요지 `src/app/fonts/museum-classic/LICENSE.txt`).

## 출처

화면에는 출처를 적지 않고 여기에 모읍니다. 소개 화면의 '이미지에 대하여'가 이곳으로 잇습니다.

| 자료                                                       | 저작자                                                                                                                                                                                           | 사용 허락                                                                                                                                       | 원본                                                                                                                                                                                                             |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 박물관 아이콘 (파비콘·로고)                                | Icons8 (Flat Color Icons)                                                                                                                                                                        | MIT ([사본](public/brand/LICENSE-flat-color-icons.txt))                                                                                         | [icons8/flat-color-icons](https://github.com/icons8/flat-color-icons)                                                                                                                                            |
| 작품 이미지 (로컬 보관함에만 둠)                           | 각 작품의 저작권자                                                                                                                                                                               | 개인 보관용. 공개 사이트와 저장소에는 싣지 않음                                                                                                 | yande.re, Konachan, Safebooru, pixiv, Steam 공식 스크린샷, 교보문고 표지, 네이버 웹툰, HobbyLink Japan 상품 사진, BoardGameGeek 갤러리 (작품별 정의: [`scripts/media/sources.json`](scripts/media/sources.json)) |
| 자리 표시 그래픽·공유 이미지                               | 직접 만든 자료 (작품 번호와 대표색, 사이트 글꼴로 그림)                                                                                                                                          | —                                                                                                                                               | —                                                                                                                                                                                                                |
| 소장품 소개 글                                             | 직접 쓴 글 (한국 작가 작품의 연도·연재처는 나무위키 작가 문서와 네이버 웹툰 공식 작품 정보·회차 목록으로 확인)                                                                                   | —                                                                                                                                               | —                                                                                                                                                                                                                |
| 백오피스 본 화면 (스타일·스크립트·3D 모델·이미지)          | aintronerd.com (Achim Loobes). 뇌 모델은 CC BY-SA 4.0 등 모델별 라이선스([목록](public/admin-ref/assets/models/LICENSES.txt), [뇌](public/admin-ref/assets/models/INSTRUMENT-BRAIN-LICENSE.txt)) | 사용자가 레퍼런스 사용을 허락받아 원본을 그대로 받아 씀 (문구만 박물관에 맞게 바꿈)                                                             | [aintronerd.com](https://aintronerd.com/) → `public/admin-ref/src`, `public/admin-ref/assets`, `public/admin-ref/dashboard.html`                                                                                 |
| 백오피스 인트로 로딩 (HUD 요소 SVG)                        | erikte-travel.space (Tilda 제작물)                                                                                                                                                               | 사용자가 레퍼런스 사용을 허락받아 원본을 그대로 받아 씀                                                                                         | [erikte-travel.space](https://erikte-travel.space/) → `public/admin-ref/intro`                                                                                                                                   |
| 블랙홀 인트로(`/intro`) 스크립트·셰이더·소리·정지 그림     | "Fall Into a Black Hole"(Claude 아티팩트). 물리: Gralla & Lupsasca 2020(커 시공간의 빛), Page & Thorne 1974(원반의 열), Blandford & Znajek 1977(제트), Bonnerot et al. 2016(찢기는 별)           | 사용자가 레퍼런스 사용을 허락받아 원본을 그대로 받아 씀(글만 박물관 문구로 바꿈)                                                                | `public/intro-ref/blackhole/`, 화면의 "출처" 글은 [credits.txt](public/intro-ref/blackhole/credits.txt)                                                                                                          |
| 블랙홀 인트로의 은하수 그림(`sky.webp`, `sky-small.webp`)  | NASA Scientific Visualization Studio(ESA Gaia 자료 포함)                                                                                                                                         | NASA 공개 자료                                                                                                                                  | [Deep Star Maps 2020](https://science.nasa.gov/svs/deep-star-maps-2020/)                                                                                                                                         |
| 블랙홀 인트로의 별 목록(`stars.csv`)                       | HYG 목록에서 7.6등급까지 자르고 은하 좌표로 돌려 온도를 붙인 것                                                                                                                                  | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). `stars.csv`도 같은 라이선스로 공유                                             | [codeberg.org/astronexus/hyg](https://codeberg.org/astronexus/hyg)                                                                                                                                               |
| 블랙홀 화면 요소(셰이더·소리·영상·움직임)                  | "Event Horizon"(Claude 아티팩트). 원본에 든 글꼴 Inter·Bricolage Grotesque(SIL OFL 1.1)는 쓰지 않음                                                                                              | 사용자가 레퍼런스 사용을 허락받아 셰이더·소리·영상은 그대로 받아 쓰고 나머지는 옮겨 씀(글은 박물관의 것)                                        | `public/blackhole-ref/`, `src/widgets/black-hole/`                                                                                                                                                               |
| 예전 인트로(`/intro/classic`) 구성 (순서·연출 참고)        | tradmontero.com (David Montero)                                                                                                                                                                  | 연출 순서(프레임 → 광선·불꽃 → 메달 → 제목 → 리본 → 부제·버튼 → "Press ▼ to continue")만 참고. 메달·장식·실루엣은 직접 그린 SVG, 문구는 직접 씀 | [tradmontero.com/en](https://tradmontero.com/en/)                                                                                                                                                                |
| 예전 인트로(`/intro/classic`) 글꼴 (Jacquarda Bastarda 9)  | Google Fonts 공개 글꼴(SIL OFL 1.1, 무료·재배포 가능)                                                                                                                                            | 상업 이용을 포함해 자유롭게 쓸 수 있음                                                                                                          | [Google Fonts](https://fonts.google.com/) → `public/intro-ref/fonts`                                                                                                                                             |
| 백오피스 인트로 한가운데 스크롤 다운 버튼 (붓 자국·화살표) | 4goal.app                                                                                                                                                                                        | 사용자가 레퍼런스 사용을 허락받아 원본을 그대로 받아 씀                                                                                         | [CSS Design Awards 소개 페이지](https://www.cssdesignawards.com/sites/4goal-app/47111/), 파일은 [4goal.app](https://4goal.app/)의 웨이백 사본 → `public/admin-ref/goal`                                          |

공개 사이트와 위 화면 스크린샷에는 작품 이미지 대신 자리 표시 그래픽만 나옵니다. 이미지마다의 원본 페이지는 로컬 보관함의 목록(`manifest.jsonl`)에만 있어 이 표에 두지 않고, 로컬에서 이미지를 볼 때 뷰어의 '원본 출처'로 보여 줍니다.
