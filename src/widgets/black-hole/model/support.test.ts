import { describe, expect, it } from 'vitest';

import { canRun, hasHtmlInCanvas, isHandheld, supportLine } from './support';

const ua = (userAgent: string, maxTouchPoints = 0) => ({ userAgent, maxTouchPoints });
const CHROME = (version: number) =>
  ua(`Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/${version}.0.0.0 Safari/537.36`);

describe('블랙홀을 그릴 수 있는지', () => {
  it('기능이 없는 브라우저(jsdom)에서는 그릴 수 없다', () => {
    expect(hasHtmlInCanvas()).toBe(false);
    expect(canRun()).toBe(false);
  });

  it('휴대폰·태블릿을 가려낸다', () => {
    expect(isHandheld(ua('iPhone'))).toBe(true);
    expect(isHandheld(ua('Linux; Android 16'))).toBe(true);
    // iPadOS는 자기를 Macintosh라고 적습니다.
    expect(isHandheld(ua('Macintosh', 5))).toBe(true);
    expect(isHandheld(CHROME(160))).toBe(false);
  });

  it('까닭에 맞는 한 줄을 고른다', () => {
    expect(supportLine(ua('iPhone'))).toBe('컴퓨터의 Chrome이나 Edge 157 이상에서 볼 수 있습니다.');
    expect(supportLine(ua('Macintosh Version/27.2 Safari/605'))).toBe(
      'Chrome이나 Edge 157 이상에서 볼 수 있습니다.',
    );
    expect(supportLine(ua('Firefox/162.0'))).toBe('Chrome이나 Edge 157 이상에서 볼 수 있습니다.');
    expect(supportLine(CHROME(150))).toBe('Chrome을 157 이상으로 올려 주세요. 지금은 150입니다.');
    expect(supportLine(ua(`${CHROME(150).userAgent} Edg/151.0`))).toBe(
      'Edge를 157 이상으로 올려 주세요. 지금은 151입니다.',
    );
    expect(supportLine(CHROME(160))).toContain('꺼져 있습니다');
  });
});
