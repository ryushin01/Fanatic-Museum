# 개발 가이드

## 구조 (Feature-Sliced Design)

React Router 8 프레임워크 모드의 `appDirectory`를 FSD의 `app` 계층(`src/app`)으로 둡니다.

| 계층           | 내용                                                                                                                                                                                                                                                |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app`      | 루트 레이아웃(`root.tsx`), 라우트 설정(`routes.ts`), 라우트 모듈(`routes/`), 전역 스타일, 모니터링, `entry.client.tsx`                                                                                                                              |
| `src/pages`    | 홈, 소장품, 작품 상세, 카테고리, 작가, 연표, 소개, 인트로(`intro`·`intro-classic`), 404, 백오피스(`admin`·`admin-works`·`admin-work`·`admin-stats`). 한 페이지에서만 쓰는 부품(갤러리, 크게 보기, 검색 필터, 전시 띠)은 그 페이지 슬라이스에 둡니다 |
| `src/widgets`  | 헤더, 푸터, 번호가 붙은 소장품 목록, 백오피스 틀(`admin-shell`)                                                                                                                                                                                     |
| `src/entities` | 소장품(`work`), 카테고리(`category`), 작가(`author`) 데이터와 표지. 소장품 데이터(`works`)는 빌드할 때만 쓰므로 `index.server.ts`로만 내보냅니다                                                                                                    |
| `src/shared`   | OpenAPI 타입(`api`), 설정, 유틸리티, 공용 UI                                                                                                                                                                                                        |

- 라우트 모듈(`src/app/routes/*.tsx`)은 페이지 슬라이스를 다시 내보내기만 합니다. 로더는 페이지의 `index.server.ts`에서 내보냅니다.
- 서버(빌드)에서만 도는 코드는 `*.server.ts`로 두고 `index.server.ts`로 공개합니다. 클라이언트 번들에 들어가지 않습니다.
- `pnpm lint:fsd`(Steiger)로 계층 규칙을 검사합니다.

## 렌더링과 배포

`ssr: false`와 `prerender`로 모든 주소를 빌드할 때 HTML로 미리 그립니다(`build/client`). 서버 없이 정적 호스팅(Cloudflare Workers 정적 자산)에 올립니다.

- 없는 주소는 `404.html`(앱 셸)이 404 화면을 그립니다. 없는 작품·카테고리·작가(`/works/없는-slug` 등)는 그 라우트의 404 경계(`NotFoundBoundary`)가 같은 안내(`NotFoundNotice`)를 그립니다. 루트 오류 경계까지 올라가면 문서 전체를 다시 그리므로, 404는 라우트에서 받고 다른 오류만 루트로 넘깁니다.
- 미리 그린 HTML과 다르게 그려야 하는 값(주소의 검색 조건 등)은 하이드레이션이 끝난 뒤(`useHydrated()`가 true)에 씁니다. 하이드레이션 중에 다르게 그리면 React가 문서를 다시 그리며 `html`의 테마 속성 같은 것을 지웁니다.
- 루트 로더는 빌드할 때 푸터의 소장품 수만 넘깁니다. 화면 JS에 소장품 데이터가 실리지 않게 하려는 것입니다.
- 보안 헤더는 `public/_headers`에 둡니다. 모든 주소에 `nosniff`·Referrer-Policy·Permissions-Policy·HSTS(`max-age=31536000`, Storybook 규칙도 떼어 내지 않음)를 보냅니다. 사이트 화면에는 CSP(`frame-ancestors 'none'`, Sentry 수집 주소 허용)를 보냅니다. 인라인 스크립트(테마·글꼴 로더·React Router 하이드레이션 데이터)가 페이지마다 달라 `script-src`에 `'unsafe-inline'`을 둡니다. Storybook(`/storybook/`)은 미리보기 iframe 때문에 `frame-ancestors 'self'`만 둡니다.
- 미리보기는 `pnpm preview`(sirv)로 합니다. `vite preview`는 폴더의 `index.html` 대신 루트 `index.html`을 돌려줘서 하이드레이션 오류가 납니다.

## 글꼴

모두 같은 사이트에서 냅니다(외부 CDN 없음). 출처·라이선스는 README의 [웹 폰트](../README.md#웹-폰트) 표에 있습니다.

| 화면                          | 영문·숫자                                                                                                     | 한글                                                    |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 전시실                        | Archivo(표준 너비)                                                                                            | 국립박물관문화재단 클래식체                             |
| 예전 인트로(`/intro/classic`) | New Rocker, 하단 버튼 Marcellus SC, "Press ▼ to continue" 문구 Jacquarda Bastarda 9(`public/intro-ref/fonts`) | 민산스(`pnpm fonts:intro-ko`로 쓰는 글자만 남긴 서브셋) |
| 백오피스                      | Oxanium, 인트로 로딩은 Quantico(`public/admin-ref/fonts`)                                                     | 갈무리11(`pnpm fonts:galmuri` 서브셋)                   |
| 공유 이미지(`pnpm og:build`)  | MedievalSharp(영문 제목만)                                                                                    | —                                                       |

- 클래식체는 수정할 수 없는 글꼴이라 원본 WOFF(굵기마다 약 0.7MB)를 서브셋이나 변환 없이 그대로 씁니다. `src/app/fonts/museum-classic`에 두면 Vite가 내용은 그대로 두고 이름에 해시를 붙여 `/assets`로 내보내므로, 한 번 받으면 1년 동안 다시 받지 않습니다.
- 페이지를 열자마자 받기 시작하고(`preload`), 글자가 중간에 바뀌지 않게 다 받을 때까지 빈 액자에 조명이 지나가는 로딩 화면("전시실 조명을 켜는 중입니다")으로 덮습니다(`src/app/fonts/font-loader.tsx`).
- 8초가 지나거나 받지 못하면 글꼴 정의를 꺼서 늦게 도착해도 글자가 바뀌지 않게 하고 운영체제 글꼴로 엽니다. 자바스크립트가 꺼져 있으면 로딩 화면 없이 바로 보입니다.
- 느린 모바일 망(Lighthouse Slow 4G)에서는 첫 방문 때 로딩 화면이 8~10초 보입니다. 공식 배포처에 WOFF2가 생기면 바꾸는 것이 가장 효과가 큽니다.

## 정적 JSON API와 OpenAPI 타입

`openapi/archive.yaml`이 API 문서이고, 화면의 데이터 타입은 이 문서에서 생성합니다.

```bash
pnpm api:types   # src/shared/api/schema.d.ts 다시 생성
pnpm api:check   # 생성 결과가 커밋된 파일과 다르면 실패 (CI)
```

| 주소                     | 내용                 |
| ------------------------ | -------------------- |
| `/api/works.json`        | 소장품 전체          |
| `/api/works/{slug}.json` | 소장품 하나          |
| `/api/categories.json`   | 카테고리와 소장품 수 |
| `/api/authors.json`      | 작가                 |

TypeScript 7에는 JS API가 없어서 `typescript` 패키지는 TypeScript 6 호환판(`@typescript/typescript6`)으로 두고 openapi-typescript·typescript-eslint가 씁니다. 타입 검사(`tsc`)는 TypeScript 7(`@typescript/native`)이 합니다.

## 소장품 이미지

작품 이미지는 저작권자에게 권리가 있어 저장소와 배포본에 넣지 않습니다. 관리자 컴퓨터에만 보관합니다.

```bash
pnpm media:download   # 원본을 ~/Documents/Archive/Database/Fanatic-Museum/<작품>/ 에 내려받기 (기본 200GB 한도)
pnpm media:build      # 작품별로 골라 public/media/에 WebP 변환본과 index.json 만들기
pnpm media:folders    # 작품마다 어느 폴더(slug)에 넣을지 적은 표(보관함의 폴더이름.csv) 만들기
pnpm build && pnpm preview
```

- **직접 구한 이미지로 교체하기(코드 수정 없음):** 보관함의 `<slug>/` 폴더에 `1.png`, `2.jpg`, `3.webp`처럼 **숫자 이름**의 파일(png·jpg·webp)을 넣고 `pnpm media:build`를 실행합니다.
  - 받은 이미지보다 앞(숫자 순서, 1번이 대표 이미지)에 놓이고, `manifest.jsonl`에 적지 않아도 됩니다. 같은 이름에 다른 그림을 넣어도 달라진 내용을 알아채 새로 변환합니다.
  - 파일을 빼고 다시 실행하면 받은 이미지(없으면 자리 표시 그래픽)로 돌아갑니다.
  - 폴더 이름(slug)은 `pnpm media:folders`가 만드는 `폴더이름.csv`(엑셀에서 열림)에 있습니다.
  - 이 이미지도 저장소·배포본에는 들어가지 않고 이 Mac의 로컬 화면에서만 보입니다(`CI` 빌드는 `build/client/media`를 지움).
- 보관함 기본 위치는 `~/Documents/Archive/Database/Fanatic-Museum/`입니다. 다른 곳에 두면 `FANATIC_MEDIA_DIR`로 알려 줍니다.
- 원본을 백업으로 옮겨 보관함에 없어도 `pnpm media:build`는 이미 만든 변환본(`public/media/`)을 목록에 그대로 둡니다. 원본도 변환본도 없는 그림과 `manifest.jsonl`에서 빠진 그림만 목록에서 빠집니다.

- **출처:** 출처와 검색 태그는 `scripts/media/sources.json`에서 작품 slug별로 정합니다.

  | 출처 종류                   | 받는 것                                                                                                                         |
  | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
  | yande.re·Konachan·Safebooru | 이미지 게시판(Konachan은 전체 이용가 판)                                                                                        |
  | Steam                       | 공식 스크린샷                                                                                                                   |
  | 교보문고                    | 표지                                                                                                                            |
  | 네이버 웹툰                 | 작품 포스터와 회차 썸네일(본문 원고는 받지 않음)                                                                                |
  | pixiv                       | 작가 사용자 ID로 공개 전체 연령 작품만(성인 등급·AI 생성 작품 제외)                                                             |
  | Wallhaven                   | 공식 API 검색, 로그인 없이 전체 이용가만. 즐겨찾기 많은 순서로 한 쪽 24장·기본 30쪽(출처에 `query`와 선택 `categories`·`pages`) |

- **모음(`collections/<slug>/`에 받음):** 회사·시리즈 모음(`collections`: TYPE-MOON, FF7 컴필레이션), 상품 모음(`merch-*`: 윙건담, 사이버 포뮬러, 고죠 사토루, FF7, 사에카노 피규어·프라모델 등 HobbyLink Japan 상품 사진, 성인 상품 제외), 보드게임 모음(`boardgame-*`: 미식 배틀, 이클립스 2판, 에이언즈 엔드, 타임 스토리즈, 히어로 렐름, 테인티드 그레일, 패스파인더 ACG, 어센션, 도라스레의 기본판·확장, BoardGameGeek 갤러리 원본).
- **거르는 기준:** 일반 등급만 받고 선정적 태그를 거릅니다. 해상도·점수 하한은 없고, 이미지 게시판은 점수 높은 순서로 받다가 전체 한도(200GB)에서 멈춥니다. 출처에 `minLongEdge`·`minScore`를 주면 그 출처만 기준을 둡니다. 이미지마다 출처 페이지를 `manifest.jsonl`에 남깁니다.
- **작가 모음**(`sources.json`의 `artists`, `pnpm media:download --only artists`로 따로 받을 수 있음): 보관함의 `artists/<작가>/`에 박성우, 김형태, 미사키 쿠레히토, 쿠로야 시노부, 시라비, 박진환, 이경영, BUNBUN, Oh! great, 박건의 작가 태그와 참여작 표지·스크린샷을 받습니다. 이미 있는 이미지와 다른 사이트의 같은 그림(MD5가 같은 파일)은 하드 링크로 연결해 용량을 쓰지 않습니다.
- **이어 받기:** 중간에 멈춰도 다시 실행하면 이어서 받습니다. 인터넷이 끊기거나 맥이 잠들어 받던 파일이 끊기면 연결될 때까지 30초마다 확인하고, 못 받은 파일만 다음 차례에 다시 받습니다(목록은 다시 묻지 않음).
- **받은 목록과 진행 기록:** 보관함 밖 `~/Library/Application Support/Downloaders/fanatic-museum/`에 둡니다(`FANATIC_RECORD_DIR`로 바꿈, `scripts/media/record-dir.mjs`). 보관함을 비우거나 외장 디스크로 옮겨도 여기 남아 있어 같은 그림을 다시 받지 않습니다. macOS가 백그라운드 작업의 접근을 막는 `~/Documents`가 아니라서 이 자리를 골랐습니다.
  - `.ledger/<slug>.txt`는 받은 그림의 key와 MD5, `.download-state.json`은 쪽 번호, `.ledger-counts.json`은 모음마다의 개수(보관함에도 같은 사본)입니다. 보관함 안의 예전 `.ledger/`와 `manifest.jsonl`은 시작할 때마다 빠진 것만 합칩니다.
  - **목록이 사라지면 멈춤:** 모음의 목록이 지난번의 반도 안 남았으면 받지 않고 알림을 보낸 뒤 끝냅니다. 목록을 되돌려 놓으면 이어 받고, 일부러 비웠으면 `pnpm media:download --accept-ledger`를 한 번 실행한 뒤 `launchctl kickstart gui/$(id -u)/com.ryushin0.fanatic-museum-download`로 켭니다. 목록을 읽지 못할 때도 빈 목록으로 여기지 않고 오류로 멈춥니다.
- `public/media/`가 없으면(CI, 배포) 로더가 빈 목록을 받고, 화면은 번호와 대표색으로 만든 자리 표시 그래픽을 보여 줍니다.
- 외부 자료의 출처는 화면이 아니라 README의 `## 출처`에 모읍니다(모든 프로젝트 공통 규칙). 출처 종류를 더하면(`sources.json`) README의 표도 고칩니다. 이미지마다의 원본 페이지는 로컬 목록(`manifest.jsonl`, `public/media/index.json`의 `sourcePage`)에만 있어 README에 두지 않고, 로컬 뷰어의 '원본 출처'로 보여 줍니다.
- wrangler는 `build/client` 전체를 올리므로 `VERCEL`·`CI` 환경의 빌드는 `build/client/media`를 지웁니다(`scripts/prune-assets.mjs`).

### 다운로더 자동 실행(macOS LaunchAgent)

`scripts/media/launch-agent.sh`를 `pnpm media:agent <명령>`으로 부릅니다.

| 명령               | 하는 일                                                                                                                                        |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `install [한도GB]` | 로그인 항목에 등록(기본 200). 로그인할 때 시작하고, 비정상 종료되면 1분 뒤 다시 시작. 다 받았거나 한도에 닿아 정상 종료하면 다시 시작하지 않음 |
| `pause [시간]`     | 등록은 두고 다운로더와 진행 알림만 내림(기본 6시간, `FANATIC_PAUSE_HOURS`). 정한 시각이 되거나 맥을 다시 켜면 저절로 이어 받음                 |
| `resume`           | 바로 다시 켬                                                                                                                                   |
| `status`           | 상태(멈춘 동안에는 다시 켜질 시각)                                                                                                             |
| `uninstall`        | 완전히 해제(다시 켜지지 않음). 잠시 멈출 때는 `pause`를 씀                                                                                     |

- **진행 알림:** 2시간마다(`FANATIC_NOTIFY_INTERVAL` 초, 기록 `notify.log`) 받은 용량·비율, 지난 알림 뒤 늘어난 양, 지금 받는 모음을 알림 센터로 알립니다. 다운로더가 멈췄거나 인터넷을 기다리는 중이면 그 사실을 알립니다.
- **멈춤·재시작 알림:** 다운로더가 멈추거나 다시 시작하는 순간 바로 알립니다. 다시 시작할 때는 이유(재부팅, 오류, 다시 등록·잠시 멈춤 뒤 다시 켬, 종료 신호, 강제 종료)와 멈춘 시간을, 멈출 때는 종료 신호·오류·완료를, 잠자기에서 깨면 멈췄던 시간을, 인터넷이 2분 넘게 끊기면 끊김과 복구를 알립니다. 오류로 1분마다 다시 시작해도 같은 알림은 10분에 한 번만 보냅니다. 이유는 30초마다 남기는 실행 기록(`.download-run.json`)과 수동 정지 표시(`.download-stop-requested`)로 판단합니다(`scripts/media/run-state.mjs`, 테스트 포함).
- **잠자기:** 잠자기 중에는 멈추고 깨어나면 이어 받습니다(`caffeinate -i`로 자동 잠자기는 막지만 덮개를 닫으면 잠듭니다). 다 받고 쉬던 다운로더를 깨어난 뒤 다시 켜는 일은 저장소 밖의 이 맥 전용 도우미 `~/Library/Application Support/Downloaders/wake-watch.sh`(LaunchAgent `com.ryushin0.downloaders-wake`, 1분마다)가 맡습니다. 키보드·트랙패드 입력이 있을 때만 켜고(Power Nap 제외), 잠시 멈춘 다운로더는 건드리지 않습니다.
- **예약 항목:** 정한 시각에 다시 켜는 `com.ryushin0.fanatic-museum-resume`은 macOS 접근 제한 때문에 `~/Documents` 밖(`~/Library/Application Support/Downloaders`)의 파일과 명령만 씁니다.
- **남은 공간:** 맥의 남은 공간이 20GB보다 적으면 받기 전에 멈추고 5분마다 다시 확인합니다. 처음 부족해질 때 `download.log`에 기록하고 알림을 한 번 보내며, 공간을 비우면 저절로 이어 받습니다. 여러 작업자가 동시에 받아도 기다림·로그·알림은 하나만 둡니다. 기준은 공통 설정 파일(`~/Documents/Archive/Database/.tools/downloaders.conf`의 `MIN_FREE_GB`, 경로는 `DOWNLOADERS_CONF`)로 바꾸고, 시작할 때 한 번 읽으므로 바꾼 뒤 다운로더를 다시 시작합니다. 파일이 없거나 값이 올바르지 않으면 20GB를 씁니다.
- **보관함을 옮긴 뒤:** 받은 그림만 다른 곳으로 옮기고 같은 위치에 계속 받을 때는 할 일이 없습니다. 받는 위치를 바꿀 때는 `FANATIC_MEDIA_DIR=<새 위치> pnpm media:agent install 200`으로 다시 등록합니다. 위치가 등록할 때 에이전트 설정에 들어가서, 다시 등록하지 않으면 다운로더와 진행 알림이 옛 위치를 계속 씁니다. `pnpm media:build`는 보관함 폴더가 없으면 `public/media/index.json`을 그대로 두고 오류로 멈춥니다.

## 검색·공유 정보

페이지마다 `meta`에서 `pageMeta()`(`shared/lib/meta.ts`)를 돌려줍니다. 제목·설명, canonical(검색 조건 없는 대표 주소), Open Graph·X 미리보기, 구조화 데이터를 한 모양으로 만듭니다.

| 페이지          | 구조화 데이터(schema.org)                                                   |
| --------------- | --------------------------------------------------------------------------- |
| 홈              | `WebSite`                                                                   |
| 소장품·카테고리 | `CollectionPage`, `BreadcrumbList`                                          |
| 작품            | `CreativeWork`(원제, 처음 나온 해, 나라, 분류, 만든 사람), `BreadcrumbList` |
| 작가            | `Person`, `BreadcrumbList`                                                  |

- 작품의 만든 사람은 사람으로 볼 수 있는 역할(글·그림·만화·감독·기획·각색)만 `creator`로, 회사(제작·키트)는 `producer`로 넣습니다. '원작'은 작품일 때도 있어 넣지 않습니다.
- 없는 주소와 오류 화면은 `robots: noindex`이고 canonical을 두지 않습니다.
- 공유 미리보기 이미지는 `pnpm og:build`(`scripts/og-images.mjs`)가 사이트 글꼴·색으로 그린 HTML을 Chromium으로 찍어 `public/og/`에 만듭니다. 사이트 이름이나 소장품이 바뀌면 다시 만들어 커밋합니다.
- 웹 앱 매니페스트(`public/manifest.webmanifest`)의 아이콘은 `pnpm icons:build`(`scripts/app-icons.mjs`)가 박물관 로고로 만듭니다.
- 사이트 주소는 `shared/config/site.ts`의 `url`입니다. 주소가 바뀌면 이 값과 사이트맵의 `SITE_URL`을 함께 바꿉니다.

## 모니터링

`src/app/monitoring`이 Sentry와 web-vitals를 첫 화면 뒤에 따로 불러옵니다.

- Sentry는 페이지를 다 받은 뒤(load) 브라우저가 한가할 때 받고(load가 10초 안에 오지 않으면 그때 바로), 쓰는 함수만 다시 내보내는 `sentry.ts`를 거칩니다. 그 사이 난 오류는 20개까지 모았다가 처리되지 않은 오류로 보냅니다.
- 오류 내용만 보냅니다. 사용자 정보·쿠키·헤더·쿼리 문자열·스택 변수는 모으지 않고(`dataCollection`), 방문 세션·이동 기록·콘솔 기록도 끕니다. 감싼 콜백의 인수와 주소의 `#` 뒤는 지웁니다.
- DSN이 없는 배포에서는 web-vitals도 받지 않습니다.

| 환경 변수         | 설명                                                                                            |
| ----------------- | ----------------------------------------------------------------------------------------------- |
| `VITE_SENTRY_DSN` | 있으면 오류와 나쁜(poor) Web Vitals를 Sentry로 보냅니다. 없으면 개발 모드에서 콘솔에만 찍습니다 |
| `VITE_RELEASE`    | Sentry release 이름(선택)                                                                       |

## 접근성

- 갤러리는 WAI-ARIA APG 캐러셀 패턴(자동 넘김 없음)입니다. 터치 스와이프는 CSS scroll-snap이 처리하고, 이전·다음 버튼과 위치 안내(`aria-live`)를 함께 둡니다. 썸네일을 누르면 Motion `layoutId` 공유 레이아웃 전환으로 그 자리에서 커지며 크게 보기가 열리고, 닫으면 보던 이미지의 썸네일 자리로 돌아갑니다(크게 보기 안에서 넘길 때는 전환 없이 바로 바꿈). 초점 가두기·되돌리기는 React Aria `Dialog`가 그대로 맡습니다.
- 홈 전시 띠는 Motion `drag`(`useStripDrag`)로 손가락·마우스로 끌어 넘기고, 놓으면 관성으로 가장 가까운 표지에 붙습니다. 트랙패드 가로 스크롤은 띠를 옮긴 뒤 멈추면 붙이고, Tab으로 띠 밖의 표지에 초점이 가면 그 표지를 보여 줍니다. 띠를 감싼 창은 하이드레이션 뒤 `overflow-x: clip`이라 브라우저가 몰래 스크롤하지 않습니다. 끈 뒤 놓은 자리의 링크는 열리지 않습니다.
- Motion: 루트의 `MotionProvider`(`src/app/motion`)가 `MotionConfig reducedMotion="user"`(움직임 줄이기에서 위치·크기 전환을 끔)로 감싸고, Storybook도 같은 공급자로 그립니다. 끌기·`layoutId`를 쓰는 부품(전시 띠, 갤러리)은 `shared/motion`의 `MotionFeatures`(`LazyMotion strict` + `domMax`)로 감싸 `m` 컴포넌트만 씁니다. 기능 묶음은 쓰는 페이지 조각에 함께 싣습니다(하이드레이션 뒤에 비동기로 받으면 그 전에 바꾼 위치가 처음 값으로 돌아가고, `shared/ui`·`shared/lib`에 넣으면 모든 페이지 JS에 실림). 전시 띠는 하이드레이션 전에는 브라우저 가로 스크롤(scroll-snap)로 넘기고, 그 뒤 끌기로 바꾸며 그 자리와 Tab 초점을 이어 받습니다.
- 전시 띠·갤러리·크게 보기의 이전·다음 버튼은 `shared/ui`의 `StepButtons` 하나입니다. 초점이 있던 버튼이 끝에서 비활성되면 반대쪽 버튼으로 초점을 옮깁니다. 버튼으로 옮기는 동안(부드러운 스크롤)에는 지나가는 항목으로 번호를 바꾸지 않아(갤러리 `useSnapIndex`, 전시 띠 `useStripDrag`), 빠르게 연달아 눌러도 누른 만큼 넘어갑니다.
- 화면을 옮기면 `RouteAnnouncer`가 새 페이지 제목을 상태 영역(`role="status"`)으로 알립니다. 누른 링크가 사라져 초점을 잃었으면 본문(`main`)으로 초점을 옮깁니다.
- 움직임 줄이기에서는 화면 전환(View Transitions) 애니메이션도 끕니다. 원제는 `lang="ja"`/`"en"`으로 표시합니다(`OriginalTitle`).
- 버튼·검색·토글·대화상자는 React Aria Components로 만듭니다.
- **상태 관리(MobX):** 소장품 찾기(`/works`)의 검색 조건과 결과만 MobX로 다룹니다(`src/pages/works/model/work-filter-store.ts`). 검색어·분류·정렬은 `observable`(통째로 바꾸는 값이라 `observableRef`), 거른 결과·개수는 `computed`이고, `WorksPage`는 `observer`로 감쌉니다. 주소(`?q=&c=&s=`) 읽기·쓰기와 하이드레이션 규칙은 `useWorkFilter`가 맡습니다. 스토어는 모듈 전역에 두지 않고 화면마다 `useState`로 하나씩 만들어 서버 요청·화면 사이에 공유하지 않습니다(사전 렌더링 HTML과 첫 렌더는 항상 조건 없는 상태). 상태를 더 옮기려면 같은 방식(스토어 클래스 + 단위 테스트 + `observer`)을 따릅니다.
- `eslint-plugin-jsx-a11y`(strict)로 코드를 쓸 때 검사하고, E2E에서 모든 페이지를 axe로 검사합니다.
- 디자인(v1.8.0~): 흰 바탕·거의 검은 글자·청록 강조의 12칸 격자이고, 색·글꼴·공용 부품(`.label`, `.rule-head`, `ArrowLink`)은 [디자인 시스템](DESIGN_SYSTEM.md)에 있습니다. 글자 대비(axe `color-contrast`)는 디자인 개편(v1.8.0) 때 사용자 지시로 E2E·Storybook에서 껐다가 2026-12-23에 다시 켰습니다. 사용자 결정에 따라 레퍼런스 색을 그대로 둔 백오피스 대시보드 단계 표시(`.mission-phases`)만 `e2e/axe.ts`의 `CONTRAST_EXEMPT`로 뺍니다.
- 홈 첫 화면의 선 그림(`LineField`)은 캔버스로 그리는 꾸밈 그림입니다(`aria-hidden`). 마우스를 따라 휘는 중심이 조금 움직이고, 움직임 줄이기에서는 멈춘 그림입니다. 자바스크립트가 없으면 가운데 글자만 보입니다.
- 홈 전시관은 옅은 회색 카드입니다. 마우스를 올리면 걸어 둔 소장품이 차례로 떠오르고, 움직임 줄이기에서는 움직이지 않습니다.

## 테스트와 품질

| 명령                                                                 | 내용                                                                                                |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `pnpm test`                                                          | Vitest 단위·컴포넌트 테스트, 모든 스토리 렌더 검사                                                  |
| `pnpm test:storybook`                                                | 모든 스토리를 실제 브라우저(Chromium)에서 그리고 play 함수와 접근성 검사(addon-a11y)                |
| `pnpm test:e2e`                                                      | 프로덕션 빌드에서 axe 접근성, 320~1440px 가로 넘침, 글자 200%, 키보드·검색·이동, 정적 API, 오프라인 |
| `pnpm size`                                                          | 번들 크기 예산(size-limit)                                                                          |
| `pnpm lhci`                                                          | Lighthouse CI 예산(성능 0.9, 접근성 1.0, LCP 2.5초 등)                                              |
| `pnpm format:check` / `lint` / `lint:css` / `lint:fsd` / `typecheck` | Prettier / ESLint / Stylelint / Steiger / 타입 검사                                                 |
| `pnpm test:coverage`                                                 | 단위 테스트 + 커버리지 기준(로직 계층 80%, 전체 기준선)                                             |
| `pnpm test:visual:docker`                                            | 시각 회귀(Playwright 공식 Linux 이미지에서 화면·스토리 비교)                                        |
| `pnpm check`                                                         | CI와 같은 검사 전부(`pnpm check static build`처럼 단계를 고를 수 있음)                              |

**오프라인 검사**(`e2e/offline.spec.ts`, `pnpm test:offline`)는 localhost 밖 요청을 모두 막고(`route.abort`) `.env`와 로컬 보관함 이미지 없이 빌드한 결과를 봅니다. 모든 화면의 axe 검사도 이 파일이 맡습니다(예전 `e2e/a11y.spec.ts`를 합침).

- 사전 렌더링한 모든 화면(홈·소장품·카테고리 전시관·작품 상세 33점·작가·연표·소개)과 없는 주소(404)가 h1과 본문을 보여 주는지, 글꼴 로딩 화면이 걷히는지, 막히거나 실패한 요청·런타임 오류·axe 위반이 없는지.
- 주요 상태: 홈 전시 띠 넘기기, 초성 검색·분류·정렬·결과 없음·새로 고침, 작품 상세의 자리 표시 그래픽과 이전·다음, 어두운 테마, 404에서 돌아가기, 갤러리 크게 보기와 이미지 파일을 받지 못한 경우(같은 사이트의 Storybook 스토리, 코드로 만든 예시 이미지).
- `E2E_BASE_URL`을 주면(`pnpm test:offline:prod`) 그 주소만 열고 나머지 바깥 요청(Sentry 등)을 막은 채 같은 검사를 돌립니다.
- 바깥에서 무언가를 불러오는 코드(CDN 글꼴·스크립트, 외부 이미지, 분석 도구)를 더하면 실패합니다. 꼭 필요하면 요청이 실패해도 화면이 그대로 보이게 만들고 검사에서 그 주소만 허용합니다.
- 다른 서버와 포트가 겹치면 `E2E_PORT=4300 pnpm test:e2e`처럼 바꿉니다.

백오피스 데모(`/admin`)는 `e2e/admin.spec.ts`가 같은 방식(바깥 요청 차단, 실패 요청·런타임 오류·axe 위반 0)으로 인트로(스크롤 다운 버튼이 화면 정중앙인지, Esc, 움직임 줄이기), 데모 입장, 대시보드, 전시 콘텐츠 목록·상세·편집·저장 유지·키보드, 소장품 통계(공개 API 집계와 대조)를 검사합니다. 원본 자산은 `public/admin-ref/`에 받아 두고 쓰므로 바깥 네트워크가 필요 없습니다.

커밋할 때는 Husky(`.husky/pre-commit`)가 lint-staged(`.lintstagedrc.json`)를 돌려 바뀐 파일에만 ESLint(--fix)·Stylelint(--fix)·Prettier를 적용합니다. `pnpm install`의 `prepare` 스크립트가 설치하고(`husky || true`라 CI·Git이 없는 환경에서도 실패하지 않음), `--no-verify`로 건너뛰지 않습니다. Stylelint는 `stylelint-config-standard`를 쓰되 CSS 모듈의 camelCase 클래스 이름과 맞지 않는 `selector-class-pattern` 등 이름 규칙은 끄고, CSS 모듈의 `:global`은 허용합니다.

CI(GitHub Actions, PR에서만 돎)는 `pnpm check <단계>`를 작업별로 나눠 함께 돌립니다: `static`(형식·린트·타입·커버리지)·`build`(빌드·번들 예산)·`storybook`은 바로 시작하고, `e2e`(2개로 샤딩)·`visual`(Playwright 공식 이미지 컨테이너)·`lighthouse`는 `build`가 올린 `build/client`를 받아 다시 씁니다. 문서만 바꾼 PR은 `changes` 작업이 빌드·Storybook과 그 뒤 단계를 건너뛰어 필수 검사 `check`가 통과로 끝나고, `main` 병합 뒤에는 다시 돌리지 않습니다(배포는 `deploy.yml`). pnpm 저장소·Vite·Storybook·Playwright 브라우저는 캐시하고(토큰이 필요한 원격 캐시는 쓰지 않음), 같은 브랜치에 새로 푸시하면 이전 실행을 취소합니다(`concurrency`). 커버리지 표는 실행 요약에 쓰고, 실패할 때만 리포트·차이 이미지를 7일 보관으로 올립니다.

시각 회귀 기준 이미지(`e2e/visual/__screenshots__`)는 CI와 같은 `mcr.microsoft.com/playwright` 이미지에서 만듭니다. 로컬에는 colima 등 Docker가 있어야 하고 `pnpm test:visual:docker --update-snapshots`로 갱신합니다. 컨테이너의 `/tmp`는 `--tmpfs`로 메모리에 두어 Docker 디스크가 가득 차도 브라우저가 뜨게 합니다. 개발 도구가 끌어오는 옛 버전의 보안 권고(`pnpm audit`)는 `pnpm-workspace.yaml`의 `overrides`로 고쳐진 버전에 맞춥니다.

Dependabot(`.github/dependabot.yml`)은 npm을 매주, GitHub Actions를 매달 확인합니다.

- 부·수 버전은 생태계마다 묶음 PR 하나(`minor-patch`, `actions-minor-patch`)로 올라오고, 주 버전은 그 묶음에 섞이지 않고 따로 올라옵니다. 함께 올려야 하는 React Router·Storybook·린트 도구는 주 버전끼리 묶습니다.
- 보안 수정 PR은 이 묶음에 들어가지 않고 패키지마다 따로 올라옵니다.
- Playwright를 올릴 때는 이미지 태그 두 곳(`package.json`의 `test:visual:docker`, `.github/workflows/ci.yml`의 `visual` 컨테이너)을 설치된 버전과 같게 함께 올립니다. 다르면 시각 회귀가 브라우저를 찾지 못합니다.

## PR 미리보기 배포

PR 미리보기 배포는 없습니다. `main`에 머지할 때만 운영으로 배포하고(`.github/workflows/deploy.yml`, 수동 실행도 `main`만), PR에서는 CI 검사만 돕니다. 미리보기가 꼭 필요하면 이 Mac에서 `wrangler versions upload`로 올립니다.
