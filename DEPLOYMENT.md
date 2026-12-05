# 배포

## 환경

| 환경 | 브랜치 | 주소                                        | 방식                                                                     |
| ---- | ------ | ------------------------------------------- | ------------------------------------------------------------------------ |
| 운영 | `main` | https://fanatic-museum-ryushin01.vercel.app | `main` 병합 시 Vercel 자동 배포(`vercel.json`의 `git.deploymentEnabled`) |

PR 미리보기 배포는 끕니다. Vercel 프로젝트는 `fanatic-museum`(팀 `ryushin0s-projects`)입니다.

## 빌드 설정(`vercel.json`)

- 설치 `pnpm install --frozen-lockfile`, 빌드 `pnpm build:all`(앱 + Storybook), 출력 `build/client`.
- 빌드는 `react-router build`(사전 렌더링) → `scripts/prune-assets.mjs`(`VERCEL`·`CI`에서 `build/client/media` 삭제) → `scripts/sitemap.mjs`(사이트맵, `/admin` 제외)입니다.
- 환경 변수: `VITE_SENTRY_DSN`(선택), `VITE_RELEASE`(선택). 없어도 빌드됩니다.

## 배포 전 점검

- [ ] `pnpm check`가 통과했다(시각 회귀는 Docker가 필요).
- [ ] `package.json` 버전, README 배지, `CHANGELOG.md` 행이 같다.
- [ ] 새 외부 출처를 쓰면 `vercel.json`의 CSP를 고쳤다.

## 배포와 릴리스 순서

1. 작업 브랜치 → PR → CI 통과 → squash 병합(`제목 (#번호)`).
2. 병합 커밋(전체 SHA)에 태그 `vX.Y.Z`와 GitHub 릴리스(본문은 CHANGELOG의 해당 내용).
3. Vercel 운영 배포가 READY인지, 운영·`/admin`·`/storybook/index.html`·`/api/works.json`이 200인지 확인한다. 운영 배포본의 오프라인 검사는 `pnpm test:offline:prod`.

Vercel Hobby는 계정 전체 하루 100회 배포 한도가 있습니다. 한도에 걸리면 병합·릴리스까지만 하고 다음 날 배포합니다.

## 롤백

- Vercel 대시보드 Deployments에서 직전 정상 배포를 Promote to Production 합니다.
- 코드로 되돌릴 때는 문제가 된 병합 커밋을 `git revert`하는 PR을 만들어 병합합니다.
