# 디자인 시스템

v1.8.0부터 공개 전시실은 흰 바탕·거의 검은 글자·청록 강조의 12칸 격자 화면입니다(레퍼런스 riotters.com의 계산값을 옮김). 토큰은 `src/app/styles/global.css`의 CSS 변수이고, 화면마다 CSS 모듈(`*.module.css`)이 이 변수만 씁니다. 글꼴 로딩과 접근성 규칙은 [개발 가이드](DEVELOPMENT.md#글꼴), 레퍼런스 자산 규칙은 [AGENTS.md](../AGENTS.md) 2절에 있습니다.

## 색(밝게 / 어둡게)

머리글의 테마 버튼(`ThemeToggle`)이 시스템 → 밝게 → 어둡게 순서로 바꾸고 `html[data-theme]`에 남깁니다. "시스템"이면 `prefers-color-scheme`을 따릅니다.

| 토큰                                         | 밝게                  | 어둡게                | 쓰임                           |
| -------------------------------------------- | --------------------- | --------------------- | ------------------------------ |
| `--color-bg`                                 | `#fff`                | `#000`                | 바탕                           |
| `--color-surface` / `--color-surface-strong` | `#f8f8f8` / `#ececee` | `#111218` / `#1d1e26` | 카드·버튼 바탕                 |
| `--color-text` / `--color-muted`             | `#0a0b16`             | `#fff`                | 글자(레퍼런스처럼 한 가지 색)  |
| `--color-line` / `--color-rule`              | `#ececed` / `#0a0b16` | `#2c2d36` / `#fff`    | 가는 선, 구역 머리 선          |
| `--color-brand` / `--color-brand-text`       | `#12dcd4` / `#0a0b16` | 같음                  | 청록 강조 면과 그 위 글자      |
| `--color-invert-bg` / `--color-invert-text`  | `#000` / `#fff`       | `#0f1017` / `#fff`    | 화살표 버튼의 밀려 들어오는 판 |
| `--color-focus`                              | `#0b57d0`             | `#8ab4f8`             | 초점 외곽선                    |
| `--color-overlay`                            | `rgb(10 10 10 / 92%)` | 같음                  | 크게 보기 배경                 |

글자 대비는 E2E(`e2e/axe.ts`)와 Storybook(`addon-a11y`)의 axe `color-contrast`가 검사합니다. 백오피스 대시보드 단계 표시(`.mission-phases`)만 사용자 결정(2026-11-23, 레퍼런스 색 그대로)에 따라 색을 바꾸지 않고 대비 검사에서 뺍니다(`e2e/axe.ts`의 `CONTRAST_EXEMPT`). 청록(`#12dcd4`)은 글자색이 아니라 면 색으로만 쓰고, 그 위 글자는 `--color-brand-text`입니다.

## 글꼴·글자 크기

- 영문·숫자 Archivo(가변, `@fontsource-variable/archivo`), 한글 국립박물관문화재단 클래식체(`Museum Classic`, 원본 WOFF 그대로, `src/app/fonts/museum-classic`). `--font-sans`와 `--font-display`가 같은 조합입니다. 다 받을 때까지 로딩 화면(`.font-loader`, `font-loader.tsx`)이 덮습니다.
- 크기: `--text-micro`(11px, 이름표 최소) · `--text-xs` · `--text-sm` · `--text-md` · `--text-lg` · `--text-xl` · `--text-2xl` · `--text-big` · `--text-display`(뒤의 네 단계는 `clamp()`로 화면 폭에 따라 커짐). 숫자는 `.num`.
- 블랙홀 인트로(`/intro`)는 레퍼런스의 글꼴 묶음(Avenir Next·Segoe UI 계열, 한글은 시스템 글꼴)을 그대로 쓰고 글꼴 파일을 받지 않습니다.
- 블랙홀 화면 요소의 단추 줄·힌트·해 보기 묶음은 레퍼런스 치수와 색(둥근 모서리 14px, 스위치 36×21px, 주황 `#f2551c`)을 그대로 쓰고, 어두운 테마에서만 사이트 색 변수를 씁니다. 글꼴은 사이트 글꼴입니다.
- 예전 인트로(`/intro/classic`)는 `intro-classic-page.module.css`의 `--font-intro*` 변수(New Rocker·Marcellus SC·Jacquarda Bastarda 9·민산스), 백오피스는 레퍼런스 자산의 Oxanium·갈무리11과 로딩 화면의 Quantico를 씁니다(출처는 README 웹 폰트 표).

## 격자·모양·움직임

- 12칸 격자, 칸 사이 `--gutter`(8px), 머리글 높이 `--header-height`(48px, 719px 이하 96px), 모서리 `--radius: 0`.
- 움직임: `--ease-out`(`cubic-bezier(0.22, 1, 0.36, 1)`), 화살표 버튼 판이 밀려 들어오는 시간 `--sweep-ms`(420ms). 움직임 줄이기에서는 애니메이션·View Transitions를 끄고, Motion은 `MotionConfig reducedMotion="user"`를 따릅니다.

## 공용 표시·부품

- 클래스(`global.css`): 작은 대문자 이름표 `.label`, 구역 머리 `.rule-head`(가는 선 + 이름표 줄), 화살표 버튼 `.arrow-button`(`data-tone="brand"`면 청록 면), 본문 바로가기 `.skip-link`, 화면 낭독기 전용 `.visually-hidden`, 너비 틀 `.container`.
- `src/shared/ui`: `ArrowLink`(화살표 버튼 링크), `PageHeader`(쪽 머리), `StepButtons`(이전·다음 버튼, 끝에서 비활성되면 반대쪽으로 초점 이동), `NotFoundNotice`(404 안내). `PageHeader`·`StepButtons`는 스토리가 있고 `pnpm test:storybook`이 axe로 검사합니다.
- 버튼·검색·토글·대화상자는 React Aria Components로 만들고, 조작 크기는 24×24px 이상(화살표 버튼 32px)입니다.

## 바꿀 때

- 색·글꼴을 바꾸면 밝게·어둡게 두 묶음(`:root`, `prefers-color-scheme: dark`, `[data-theme='dark']`)을 함께 고칩니다.
- 화면을 바꾸면 `pnpm test:visual:docker --update-snapshots`로 시각 회귀 기준 이미지를 다시 만들고, README 화면은 `pnpm screenshots`로 다시 찍습니다.
