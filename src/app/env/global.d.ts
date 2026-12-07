import 'react';

declare module 'react' {
  /** CSS 사용자 정의 속성(--ratio 등)을 style에 타입 단언 없이 넣을 수 있게 합니다. */
  interface CSSProperties {
    [name: `--${string}`]: string | number | undefined;
  }
}

declare global {
  /** .env.example에 적힌 클라이언트 환경 변수(공개해도 되는 값만) */
  interface ImportMetaEnv {
    readonly VITE_SENTRY_DSN?: string;
    readonly VITE_RELEASE?: string;
  }
}
