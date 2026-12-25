# 배포

2026-12-06 Vercel 팀이 무료 사용량을 넘겨 일시 중지되어(2027-01-05까지) Cloudflare Workers 정적 자산으로 옮겼습니다. 서버 코드가 없는 정적 사이트(`ssr: false` + 사전 렌더링)라 앱 코드는 그대로입니다.

## 환경

| 환경 | 브랜치 | 주소                                                   | 방식                                                                                                          |
| ---- | ------ | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| 운영 | `main` | https://fanatic-museum-ryushin01.ryushin01.workers.dev | `main` 병합 시 `.github/workflows/deploy.yml`이 `pnpm deploy`(Worker `fanatic-museum-ryushin01`, 정적 자산만) |

PR 미리보기 배포는 없고, PR에서는 CI 검사만 돕니다. Pages 프로젝트가 계정 한도(20개)에 닿아 Pages 대신 Workers 정적 자산을 씁니다.

## 빌드·배포 설정

- 설정은 `wrangler.jsonc`(Worker 이름, 출력 `build/client`, `html_handling: drop-trailing-slash`, `404-page`), 응답 헤더는 `public/_headers`(보안 헤더·CSP·캐시·`/api/*`), 이 파일은 빌드 때 `build/client/_headers`로 복사됩니다. 규칙은 모두 합쳐 적용되므로 `/storybook/*`는 사이트용 CSP·`X-Frame-Options`를 `!`로 떼어 내고 자기 것을 붙입니다. 리디렉션 파일은 두지 않습니다(`/storybook/` → `index.html` 리디렉션은 Workers가 `index.html`을 떼어 무한 반복합니다). Workers는 `/storybook/`을 `/storybook`으로 돌려보내 Storybook의 상대 주소(`./sb-manager/…`)가 깨지므로, `build-storybook`이 `scripts/storybook-base.mjs`로 `index.html`에 `<base href="/storybook/">`를 넣고 `/storybook`(슬래시 없음)에도 Storybook용 헤더를 줍니다.
- `pnpm deploy` = `CI=1 pnpm build:all && npx wrangler@4.161.0 deploy`. 빌드는 `react-router build`(사전 렌더링) → `scripts/prune-assets.mjs`(`VERCEL`·`CI`에서 `build/client/media` 삭제) → `scripts/sitemap.mjs`(사이트맵, `/admin` 제외) → Storybook입니다. **저작권 이미지가 배포에 들어가지 않도록 반드시 `CI=1`로 빌드합니다**(`pnpm deploy`가 넣음).
- 환경 변수: `VITE_SENTRY_DSN`(선택), `VITE_RELEASE`(선택). 없어도 빌드됩니다.
- 시크릿: 저장소 `CLOUDFLARE_API_TOKEN`(Workers 편집 권한)·`CLOUDFLARE_ACCOUNT_ID`. 없으면 `deploy.yml`이 무엇이 없는지 알리고 실패합니다. GitHub `production` 환경은 `main`에서만 쓸 수 있습니다. 수동 실행(`gh workflow run deploy.yml`)도 `main`에서만 배포하고, 올린 뒤 `/`·`/admin`·`/api/works.json`이 응답하지 않으면 실패합니다. 손으로 올릴 때는 깨끗한 worktree에서 `wrangler login`(OAuth)이 된 Mac에서 `pnpm deploy`를 돌립니다.

## 배포 전 점검

- [ ] `pnpm check`가 통과했다(시각 회귀는 Docker가 필요).
- [ ] `package.json` 버전, README 배지, `CHANGELOG.md` 행이 같다.
- [ ] 새 외부 출처를 쓰면 `public/_headers`의 CSP를 고쳤다.

## 배포와 릴리스 순서

1. 작업 브랜치 → PR → CI 통과 → squash 병합(`제목 (#번호)`).
2. 병합 커밋(전체 SHA)에 태그 `vX.Y.Z`와 GitHub 릴리스(본문은 CHANGELOG의 해당 내용).
3. Deploy 워크플로(`gh run list -w deploy.yml`)가 성공했는지, 운영·`/admin`·`/storybook/`·`/api/works.json`이 200이고 `https://fanatic-museum-ryushin01.ryushin01.workers.dev/media/`가 404인지 확인한다. 운영 배포본의 오프라인 검사는 `pnpm test:offline:prod`.

## 롤백

- `npx wrangler versions list`로 직전 버전을 찾아 `npx wrangler rollback`합니다(Cloudflare 대시보드 Workers → 배포에서도 됩니다).
- 코드로 되돌릴 때는 문제가 된 병합 커밋을 `git revert`하는 PR을 만들어 병합합니다.

## Vercel로 되돌리는 방법(2027-01-05 이후)

마지막 Vercel 판은 태그 `v1.13.0`입니다(`git show v1.13.0:vercel.json`, `.vercelignore`). 새 브랜치에서 그 두 파일을 되살리고 `public/_headers`·`wrangler.jsonc`·`deploy.yml`을 지운 뒤 주소(`src/shared/config/site.ts`, `scripts/sitemap.mjs`, `e2e/seo.spec.ts`, `package.json`의 `test:offline:prod`, README·문서)를 `https://fanatic-museum-ryushin01.vercel.app`으로 되돌립니다. Vercel 프로젝트 `fanatic-museum`(팀 `ryushin0s-projects`)은 지우지 않았고 Git 연동만 끊어 두었으니, 프로젝트 설정 → Git에서 저장소를 다시 연결합니다. Worker를 내리려면 `npx wrangler@4.161.0 delete --name fanatic-museum-ryushin01`입니다.
