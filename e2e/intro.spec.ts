import { expect, test } from '@playwright/test';

import { expectNoAxeViolations } from './axe';

/**
 * 인트로(/intro): 어두운 타이틀 화면. 건너뛰기·Esc·"Press ▼ to continue"로 전시실(/)에 들어가고,
 * 움직임 줄이기에서는 처음부터 완성된 모습이며, 사이트 밖으로 요청을 보내지 않습니다(글꼴·그림 모두 같은 사이트에서 냄).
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
    await expect(page.getByRole('heading', { level: 1, name: 'Fanatic Museum' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Press.*to continue/ })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await page.evaluate(() => document.fonts.ready);
    await expectNoAxeViolations(page);
    expect(outside, '사이트 밖으로 요청을 보내면 안 됩니다').toEqual([]);
  });

  test('"Press ▼ to continue" 버튼으로 전시실에 들어간다', async ({ page }) => {
    await page.goto('/intro');
    const press = page.getByRole('button', { name: /Press.*to continue/ });
    await expect(press).toBeVisible({ timeout: 10_000 });
    await press.click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('banner')).toBeVisible();
  });

  test('Esc로 건너뛰고, 건너뛰기 링크도 키보드로 닿는다', async ({ page }) => {
    await page.goto('/intro');
    // 첫 Tab은 본문 바로가기, 다음이 인트로 건너뛰기입니다.
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: '인트로 건너뛰기' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/$/);
  });

  test('푸터의 "인트로 다시 보기" 링크로 인트로를 직접 연다', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: '인트로 다시 보기' }).click();
    await expect(page).toHaveURL(/\/intro\/?$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Fanatic Museum' })).toBeVisible();
  });
});
