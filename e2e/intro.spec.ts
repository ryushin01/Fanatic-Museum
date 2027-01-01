import { expect, test } from '@playwright/test';

import { expectNoAxeViolations } from './axe';

/**
 * 인트로(/intro): 회전하는 블랙홀을 실시간으로 그리는 첫 화면. 건너뛰기 링크·Esc로 전시실(/)에 들어가고,
 * 사이트 밖으로 요청을 보내지 않습니다(스크립트·하늘 그림·별 목록 모두 같은 사이트에서 냄).
 * 예전 인트로(타이틀 연출)는 /intro/classic에 남아 있습니다.
 */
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
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/intro');
    await expect(page.getByRole('heading', { level: 1, name: 'Fanatic Museum' })).toBeAttached();
    await expect(page.getByRole('link', { name: '인트로 건너뛰기' })).toBeVisible();
    await expect(page.getByRole('link', { name: '전시실 들어가기' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    // 그릴 수 있으면 캔버스가 나타나고, 못 그리면 정지 그림과 안내 한 줄이 남습니다.
    await expect(async () => {
      const live = await page.locator('#view.on').count();
      const still = await page.getByRole('status').textContent();
      expect(live > 0 || /정지 그림/.test(still ?? '')).toBe(true);
    }).toPass({ timeout: 20_000 });
    await expectNoAxeViolations(page);
    expect(outside, '사이트 밖으로 요청을 보내면 안 됩니다').toEqual([]);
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
    await page.goto('/intro');
    await page.locator('#view').focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.mouse.wheel(0, 300);
    await expect(page).toHaveURL(/\/intro\/?$/);
  });

  test('출처 창을 열면 설명이 한국어로 나오고, Esc는 창만 닫는다', async ({ page }) => {
    await page.goto('/intro');
    await page.getByRole('link', { name: '출처' }).click();
    const box = page.getByRole('dialog', { name: '출처' });
    await expect(box).toContainText('우주에는 소리가 없습니다');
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
