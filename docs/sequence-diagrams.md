# 시퀀스 다이어그램

서버 없이 정적 파일로 배포하는 전시실의 주요 흐름입니다. 데이터는 빌드할 때 한 번 읽고, 방문자의 브라우저는 미리 만든 HTML과 JSON만 받습니다.

## 1. 빌드할 때 사전 렌더링과 이미지

`react-router.config.ts`의 `prerender`에 적힌 주소마다 로더를 한 번씩 실행해 HTML을 만듭니다. 저작권 이미지는 관리자 컴퓨터에만 있으므로, 배포 빌드에서는 이미지 목록이 비어 자리 표시 그래픽이 그려집니다. 빌드 명령(`pnpm build`)은 사전 렌더링 뒤에 정리(`prune-assets.mjs`)와 사이트맵(`sitemap.mjs`)을 차례로 실행합니다.

```mermaid
sequenceDiagram
    actor 관리자
    participant 변환 as 이미지 변환<br/>(scripts/media/build-variants.mjs)
    participant 빌드 as react-router build<br/>(ssr: false, prerender)
    participant 로더 as 페이지 로더<br/>(pages/*/api/loader.server)
    participant 작품 as getWorks<br/>(entities/work/api/get-works.server)
    participant 미디어 as loadMediaIndex<br/>(shared/api/media.server)
    participant 정리 as 빌드 뒤 정리<br/>(scripts/prune-assets.mjs)
    participant 지도 as 사이트맵<br/>(scripts/sitemap.mjs)

    opt 관리자 컴퓨터에서만
        관리자->>변환: pnpm media:build
        변환->>변환: ~/Documents/Archive/Database/Fanatic-Museum 원본을 WebP로 변환<br/>(위치는 FANATIC_MEDIA_DIR로 바꿀 수 있음)
        변환-->>관리자: public/media/:slug/, index.json
    end
    관리자->>빌드: pnpm build
    loop prerender 주소마다 (/, /works, /works/:slug …)
        빌드->>로더: loader()
        로더->>작품: getWorks() / getWork(slug)
        작품->>미디어: 이미지 목록 (처음 한 번만 읽고 재사용)
        alt public/media/index.json 있음
            미디어-->>작품: 작품별 이미지 목록
        else 없음 (CI, 배포)
            미디어-->>작품: 빈 목록
        end
        작품-->>로더: 번호순 소장품 + 이미지(대체 텍스트 포함)
        로더-->>빌드: 화면 데이터
        빌드->>빌드: HTML 생성 (이미지가 없으면 번호·대표색 자리 표시)
    end
    빌드->>정리: 참조 없는 CSS 삭제, 404.html 생성
    alt CI(또는 VERCEL) 환경
        정리->>정리: build/client/media 삭제 (저작권 이미지 배포 방지)
    end
    빌드->>지도: 사전 렌더링된 HTML 목록
    지도->>지도: sitemap.xml, robots.txt 생성
```

## 2. 소장품 검색 조건과 정렬을 주소에 남기기

입력은 화면 상태에 먼저 반영하고 주소(`?q=&c=&s=`)는 뒤따라 맞춥니다. 분류는 여러 개를 고를 수 있어 쉼표로 이어 붙이고(`c=novel,comic`), 정렬은 번호순이 아닐 때만 남깁니다(`s=year`, `s=title`). 결과 목록은 지연값으로 걸러 빠르게 입력해도 버벅이지 않습니다. 검색어에 초성(ㄱ~ㅎ)이 있으면 제목·줄임말·작가 이름을 초성으로도 찾습니다.

`/works`는 조건 없이 미리 그린 HTML 하나뿐이라, 하이드레이션하는 동안에는 조건 없이 그리고 끝난 뒤(`useHydrated`) 주소의 조건을 읽습니다. 하이드레이션 중에 다르게 그리면 React가 문서를 다시 그립니다.

```mermaid
sequenceDiagram
    actor 방문자
    participant 화면 as 소장품 화면<br/>(pages/works WorkFilter)
    participant 훅 as useWorkFilter<br/>(pages/works/model)
    participant 주소 as 주소 검색 매개변수<br/>(useSearchParams)
    participant 거르기 as filterWorks<br/>(pages/works/model/filter)

    방문자->>화면: /works?q=ㅂㄹㅇㅋ&c=comic&s=year 열기
    화면->>훅: 미리 그린 HTML에 하이드레이션(조건 없이 그림)
    훅->>주소: 하이드레이션 뒤 q, c, s 읽기 (없는 분류·정렬은 버림)
    훅->>거르기: 검색어·분류·정렬
    거르기-->>화면: 결과 목록 (결과 수 알림)
    방문자->>화면: 검색어 입력, 분류·정렬 선택
    화면->>훅: onChange(next)
    훅->>훅: 화면 상태 바로 갱신
    훅->>주소: setParams (replace, 스크롤 유지)
    훅->>거르기: 지연값(useDeferredValue)으로 다시 거르기
    거르기-->>화면: 결과 목록
    방문자->>주소: 뒤로 가기
    주소-->>훅: 주소 변경 (POP)
    훅->>훅: 화면 상태를 주소 값으로 되돌림
```

## 3. 정적 JSON API

API 주소도 사전 렌더링 목록에 있어 빌드할 때 JSON 파일로 만들어집니다. 타입은 `openapi/archive.yaml`에서 생성하고, CI가 생성 결과와 커밋된 파일이 같은지 확인합니다. 사전 렌더링 목록에는 있는 소장품만 들어가므로, 없는 소장품 주소는 정적 호스팅의 404가 됩니다.

```mermaid
sequenceDiagram
    participant 빌드 as react-router build
    participant 라우트 as API 라우트<br/>(app/routes/api.*.ts)
    participant 작품 as getWorks / getWork<br/>(entities/work)
    participant 호스팅 as Cloudflare 정적 호스팅
    actor 이용자 as API 이용자

    loop /api/works.json, /api/works/:slug.json, categories, authors
        빌드->>라우트: loader()
        라우트->>작품: 소장품 조회
        작품-->>라우트: Work (OpenAPI 타입)
        라우트-->>빌드: Response.json
        빌드->>호스팅: build/client/api/*.json
    end
    이용자->>호스팅: GET /api/works.json
    호스팅-->>이용자: { total, items } (JSON, CORS 허용)
```

## 4. 백오피스 데모: 입장·편집·나가기

서버·계정 없이 브라우저 안에서만 돕니다. 목록·상세 화면은 빌드할 때 원본 소장품으로 미리 그려 두고(`admin-works`·`admin-work`의 `loader.server.ts`), 입장 여부는 `sessionStorage`(`fm-admin-demo`, 탭을 닫으면 풀림), 수정본은 `localStorage`(`fm-admin-work-edits`)에만 둡니다. 공개 전시실은 수정본을 읽지 않습니다. 저장소를 쓸 수 없는 브라우저에서는 입장 표시를 메모리에 두고, 저장 실패를 `role="status"` 문구로 알립니다.

```mermaid
sequenceDiagram
    actor 관리자 as 방문자
    participant 틀 as AdminFrame<br/>(widgets/admin-shell)
    participant 세션 as session-flag<br/>(sessionStorage)
    participant 상세 as AdminWorkPage<br/>(pages/admin-work)
    participant 수정본 as work-edits-store<br/>(localStorage)

    관리자->>틀: /admin/works/:slug 열기(미리 그린 HTML)
    틀->>세션: useSessionFlag(DEMO_KEY)
    세션-->>틀: false(하이드레이션 전에도 false)
    틀-->>관리자: DemoGate("관리자로 둘러보기")
    관리자->>틀: 관리자로 둘러보기
    틀->>세션: enterDemo() → fm-admin-demo=1
    세션-->>틀: 변경 이벤트로 다시 그림
    틀->>상세: 화면 열기
    상세->>수정본: useWorkEdits()
    수정본-->>상세: 저장된 수정본(없으면 빈 값)
    상세-->>관리자: applyEdit(원본, 수정본)으로 그린 상세·편집 양식
    관리자->>상세: 수정하고 저장
    상세->>수정본: saveWorkEdit(slug, 수정)
    alt 저장소를 쓸 수 있음
        수정본-->>상세: true(같은 탭 구독자에게 변경 이벤트)
        상세-->>관리자: "저장했습니다…공개 사이트에는 반영되지 않습니다"(role="status")
    else 저장소가 막힘
        수정본-->>상세: false
        상세-->>관리자: "이 브라우저에서는 저장할 수 없습니다"(role="status")
    end
    관리자->>틀: 나가기
    틀->>수정본: leaveDemo() → resetAllWorkEdits()
    틀->>세션: fm-admin-demo 지움
    틀-->>관리자: DemoGate
```
