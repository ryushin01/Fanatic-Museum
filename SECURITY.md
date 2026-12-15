# 보안 정책

## 취약점 제보

저장소 Security 탭 → Report a vulnerability(비공개 제보)로 알려 주세요. 공개 이슈에 취약점 내용을 쓰지 마세요.

- 포함할 내용: 문제가 생기는 주소, 재현 순서, 예상되는 영향 범위.

## 이 사이트의 보안 기준

- 서버·계정·데이터베이스가 없는 정적 사이트입니다(`ssr: false` + 사전 렌더링). 백오피스 데모(`/admin`)도 브라우저 안(`localStorage`·`sessionStorage`)에서만 돌며 서버로 아무것도 보내지 않습니다.
- 보안 헤더는 `public/_headers`에 있습니다: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, 사이트 화면의 CSP(`frame-ancestors 'none'`, 연결은 같은 출처와 Sentry 수집 주소만)와 `X-Frame-Options: DENY`, HTTPS만 쓰게 하는 `Strict-Transport-Security: max-age=31536000`(`preload`·`includeSubDomains` 없음, workers.dev 하위 주소라 의미 없음). 새 외부 출처를 쓰면 CSP를 함께 고칩니다.
- 비밀값과 `.env`는 커밋하지 않습니다. `VITE_*`는 클라이언트 번들에 실리므로 공개해도 되는 값(`VITE_SENTRY_DSN`)만 넣습니다.
- Sentry에는 오류 내용만 보내고 사용자 정보·쿠키·헤더·쿼리를 모으지 않습니다.
- 작품 이미지는 저장소·배포본에 넣지 않습니다(저작권).
- 의존성은 Dependabot(`.github/dependabot.yml`)이 주 단위로 알려 주고, 보안 권고가 있는 간접 의존성은 `pnpm-workspace.yaml`의 `overrides`로 고쳐진 버전에 맞춥니다.
