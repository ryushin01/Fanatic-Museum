import { expect, test, type Page } from '@playwright/test';

import { expectNoAxeViolations } from './axe';

/**
 * CI는 그래픽 카드 없이 CPU로 그려 실시간 추적의 첫 장에만 1분 가까이 걸립니다(실제 그래픽 카드에서는 0.3초).
 * 레퍼런스에 들어 있는 시험용 고정 걸음으로, 스크립트는 그대로 띄우되 스스로 그리지 않게 합니다.
 */
async function lightRender(page: Page) {
  await page.addInitScript(() => {
    Object.assign(window, { KERR_TEST: { step: 1 / 30, res: 0.05, hold: true } });
  });
}

/**
 * 인트로(/intro): 회전하는 블랙홀을 실시간으로 그리는 첫 화면. 건너뛰기 링크·Esc로 전시실(/)에 들어가고,
 * 사이트 밖으로 요청을 보내지 않습니다(스크립트·하늘 그림·별 목록 모두 같은 사이트에서 냄).
 * 예전 인트로(타이틀 연출)는 /intro/classic에 남아 있습니다.
 */
/** WebGL2를 쓸 수 없는 브라우저 흉내: 스크립트가 정지 그림만 남깁니다. */
async function noWebGL(page: Page) {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
}

test.describe('인트로', () => {
  test('사이트 밖 요청 없이 뜨고, 검색에는 싣지 않으며, axe 위반이 없다', async ({
    page,
    baseURL,
  }) => {
    const outside: string[] = [];
    const host = new URL(baseURL ?? 'http://localhost').hostname;
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (
        !['localhost', '127.0.0.1', host].includes(url.hostname) &&
        url.protocol.startsWith('http')
      ) {
        outside.push(request.url());
      }
    });
    await lightRender(page);
    await page.goto('/intro');
    await expect(page.getByRole('heading', { level: 1, name: 'Fanatic Museum' })).toBeAttached();
    await expect(page.getByRole('link', { name: '인트로 건너뛰기' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    // 레퍼런스 스크립트가 오류 없이 끝까지 떴는지 봅니다.
    await page.waitForFunction(() => 'kerr' in window);
    await expectNoAxeViolations(page);
    expect(outside, '사이트 밖으로 요청을 보내면 안 됩니다').toEqual([]);
  });

  test('WebGL2가 없으면 정지 그림과 글 한 줄, 출처만 남고 axe 위반이 없다', async ({ page }) => {
    await noWebGL(page);
    await page.goto('/intro');
    await expect(page.getByRole('status')).toHaveText('Fanatic Museum — 서브컬처 대장정');
    await expect(page.getByRole('link', { name: '출처' })).toBeVisible();
    await expect(page.getByRole('button', { name: '카테고리' })).toBeHidden();
    await expectNoAxeViolations(page);
  });

  test('그래픽 카드가 있으면 블랙홀이 나타나고 조작 단추까지 axe 위반이 없다', async ({ page }) => {
    await page.goto('/about');
    const hardware = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const info = gl?.getExtension('WEBGL_debug_renderer_info');
      return gl && info
        ? !/swiftshader|llvmpipe/i.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))
        : false;
    });
    // CPU로만 그리는 환경(CI)에서는 첫 장에 1분 가까이 걸려 건너뜁니다. 그래픽 카드가 있는 컴퓨터에서 돕니다.
    test.skip(!hardware, 'CPU로만 그리는 환경');
    await page.goto('/intro');
    await expect(page.locator('#view')).toHaveClass(/\bon\b/, { timeout: 20_000 });
    await expect(page.getByRole('button', { name: '카테고리' })).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('블랙홀을 그리는 자료를 이 화면에서만 받는다', async ({ page }) => {
    const heavy: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/intro-ref/blackhole/')) heavy.push(request.url());
    });
    await page.goto('/about');
    await page.waitForLoadState('networkidle');
    expect(heavy).toEqual([]);
    await page.goto('/intro');
    await expect.poll(() => heavy.some((url) => url.endsWith('/main.js'))).toBe(true);
  });

  test('Esc로 건너뛰고, 건너뛰기 링크도 키보드로 닿는다', async ({ page }) => {
    await noWebGL(page);
    await page.goto('/intro');
    // 첫 Tab은 본문 바로가기, 다음이 인트로 건너뛰기입니다.
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: '인트로 건너뛰기' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('banner')).toBeVisible();
  });

  test('화살표와 Enter는 블랙홀 조작에 쓰므로 화면을 떠나지 않는다', async ({ page }) => {
    await lightRender(page);
    await page.goto('/intro');
    await page.locator('#view').focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.mouse.wheel(0, 300);
    await expect(page).toHaveURL(/\/intro\/?$/);
  });

  test('출처 창을 열면 자료의 저작자가 나오고, Esc는 창만 닫는다', async ({ page }) => {
    await lightRender(page);
    await page.goto('/intro');
    await page.getByRole('link', { name: '출처' }).click();
    const box = page.getByRole('dialog', { name: '출처' });
    await expect(box).toContainText('NASA Scientific Visualization Studio');
    await expect(box.getByRole('link')).toHaveCount(7);
    await page.keyboard.press('Escape');
    await expect(box).toBeHidden();
    await expect(page).toHaveURL(/\/intro\/?$/);
  });

  test('푸터의 "인트로 다시 보기" 링크로 인트로를 직접 연다', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: '인트로 다시 보기' }).click();
    await expect(page).toHaveURL(/\/intro\/?$/);
    await expect(page.getByRole('link', { name: '인트로 건너뛰기' })).toBeVisible();
  });
});

test.describe('예전 인트로', () => {
  test('푸터의 "예전 인트로 보기"로 열고, "Press ▼ to continue"로 전시실에 들어간다', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('link', { name: '예전 인트로 보기' }).click();
    await expect(page).toHaveURL(/\/intro\/classic\/?$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Fanatic Museum' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    const press = page.getByRole('button', { name: /Press.*to continue/ });
    await expect(press).toBeVisible({ timeout: 10_000 });
    await press.click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('banner')).toBeVisible();
  });

  test('움직임 줄이기에서 완성된 모습이고 axe 위반이 없으며, Esc로 건너뛴다', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/intro/classic');
    await expect(page.getByRole('button', { name: /Press.*to continue/ })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expectNoAxeViolations(page);
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/$/);
  });
});
