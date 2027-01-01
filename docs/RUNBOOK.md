# 운영 매뉴얼

## 보는 곳

- 운영 사이트: https://fanatic-museum-ryushin01.ryushin01.workers.dev/ (Cloudflare Worker `fanatic-museum-ryushin01`)
- 오류: Sentry(`VITE_SENTRY_DSN`이 있는 배포에서만 오류와 나쁜 Web Vitals를 받음)
- CI: GitHub Actions `CI` 워크플로(`.github/workflows/ci.yml`)

## 심각도

| 등급  | 정의                      | 예시                                                      |
| ----- | ------------------------- | --------------------------------------------------------- |
| SEV-1 | 사이트 전체가 열리지 않음 | 빈 화면, 배포 실패로 404                                  |
| SEV-2 | 일부 화면·기능 오류       | 특정 작품 주소 404, 하이드레이션 오류, `/admin` 입장 실패 |
| SEV-3 | 사소한 화면 어긋남        | 특정 너비에서 겹침, 글꼴 늦게 도착                        |

## 대응

1. 운영 주소와 `/works`, `/admin`, `/api/works.json`이 200인지 `curl -I`로 확인합니다.
2. 최근 배포(`main` 병합)와 발생 시점을 맞춰 봅니다.
3. 배포 직후 문제면 코드 수정보다 먼저 `npx wrangler rollback`으로 직전 정상 버전으로 되돌립니다([DEPLOYMENT](../DEPLOYMENT.md)).
4. 원인을 고친 PR에는 실패하는 테스트를 함께 넣습니다.

## 자주 만나는 문제

- **병합했는데 배포가 안 올라옴:** Actions의 Deploy 실행 결과와 저장소 시크릿(`CLOUDFLARE_*`)을 확인합니다. 시크릿이 없으면 '시크릿 확인' 단계가 없는 이름을 알리고 실패합니다. Deploy를 수동 실행하거나(`main`에서만 배포됨) 깨끗한 worktree에서 `pnpm deploy`로 올립니다.
- **작품 이미지가 안 보임:** 정상입니다. 배포본에는 이미지가 없고 자리 표시 그래픽을 보여 줍니다. 로컬 이미지가 깨지면 `public/media`와 보관함(`~/Documents/Archive/Database/Fanatic-Museum/`)을 확인합니다.
- **CI의 E2E가 가끔 실패:** 하이드레이션이 끝나기 전에 입력하는 테스트가 원인인 경우가 있었습니다(v1.12.1). 초점·하이드레이션을 기다리게 고칩니다.
- **시각 회귀가 어긋남:** macOS 이미지는 쓰지 않습니다. `pnpm test:visual:docker --update-snapshots`로 다시 만듭니다.
- **이미지 다운로더가 멈춤:** `pnpm media:agent status`로 확인하고, 잠시 멈출 때는 `pause`, 다시 켤 때는 `resume`을 씁니다.
- **"받은 목록이 사라져 멈췄습니다" 알림:** `~/Library/Application Support/Downloaders/fanatic-museum/.ledger/`가 지워졌거나 크게 줄었습니다. 백업에서 되돌려 놓으면 이어 받습니다. 처음부터 받아도 되면 `pnpm media:download --accept-ledger`를 한 번 실행합니다([개발 가이드](DEVELOPMENT.md)).

## 사후 분석

SEV-1·2는 복구 뒤 원인, 복구 시각, 재발 방지(테스트·린트 추가)를 CHANGELOG의 해당 버전 행이나 PR 본문에 남깁니다.
