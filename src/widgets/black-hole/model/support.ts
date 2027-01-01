import '../lib/html-in-canvas';

/** 원본이 안내에 쓰는 가장 낮은 판 */
export const MIN_CHROMIUM = 157;

/**
 * 블랙홀이 그리는 데 쓰는 기능(HTML-in-Canvas + WebGL2)이 이 브라우저에 있는지 봅니다.
 * 이름이나 판 번호가 아니라 기능이 있는지만 봅니다(레퍼런스의 방법).
 */
export function hasHtmlInCanvas(): boolean {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('content', 'drawable');
  return (
    canvas.content === 'drawable' &&
    'requestPaint' in canvas &&
    'updateElementGeometry' in canvas &&
    typeof WebGL2RenderingContext !== 'undefined' &&
    'texElementSubImage2D' in WebGL2RenderingContext.prototype
  );
}

export interface Visitor {
  userAgent: string;
  maxTouchPoints: number;
}

/** 휴대폰·태블릿인지. 레퍼런스처럼 블랙홀은 컴퓨터에서만 그립니다. iPadOS는 자기를 Macintosh라고 적습니다. */
export function isHandheld({ userAgent, maxTouchPoints }: Visitor): boolean {
  return (
    /iPhone|iPad|iPod|Android/.test(userAgent) ||
    (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
  );
}

let able: boolean | undefined;

/** 이 브라우저에서 블랙홀을 그릴 수 있는지. 방문하는 동안 바뀌지 않아 한 번만 봅니다. */
export function canRun(): boolean {
  able ??= !isHandheld(navigator) && hasHtmlInCanvas();
  return able;
}

/** 볼 수 없는 까닭과 방법 한 줄. 레퍼런스의 네 갈래를 그대로 나눕니다. */
export function supportLine(visitor: Visitor): string {
  const range = `Chrome이나 Edge ${MIN_CHROMIUM} 이상`;
  if (isHandheld(visitor)) return `컴퓨터의 ${range}에서 볼 수 있습니다.`;
  const ua = visitor.userAgent;
  const found = /Firefox\//.test(ua) ? null : /(Edg|Chrome)\/(\d+)/.exec(ua);
  if (!found) return `${range}에서 볼 수 있습니다.`;
  const name = /Edg\//.test(ua) ? 'Edge' : 'Chrome';
  const version = Number(/Edg\/(\d+)/.exec(ua)?.[1] ?? found[2]);
  return version < MIN_CHROMIUM
    ? `${name}${name === 'Edge' ? '를' : '을'} ${MIN_CHROMIUM} 이상으로 올려 주세요. 지금은 ${version}입니다.`
    : `이 브라우저에서는 꺼져 있습니다. 보통 창의 ${range}에서 열어 주세요.`;
}
