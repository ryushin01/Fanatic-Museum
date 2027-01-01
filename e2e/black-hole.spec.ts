import { expect, test, type Page } from '@playwright/test';

import { expectNoAxeViolations } from './axe';

/**
 * 블랙홀 화면 요소: 홈에서는 처음부터 보이고, 다른 화면은 아래 가운데의 단추로 부릅니다.
 * 끌거나 화살표 키로 옮기면 둘레의 실제 화면에 필터가 걸려 굽어 보입니다. 끄면 기억합니다.
 */
const toggle = (page: Page) => page.getByRole('button', { name: '블랙홀', exact: true });
const handle = (page: Page) => page.getByRole('button', { name: /^블랙홀\. 끌거나/ });

/** 블랙홀 가운데의 화면 좌표 */
async function center(page: Page) {
  const box = await handle(page).boundingBox();
  if (!box) throw new Error('블랙홀이 보이지 않습니다');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** 쓸려 들어온 뒤 제자리에 설 때까지 기다립니다. */
async function settled(page: Page) {
  await expect(handle(page)).toBeVisible({ timeout: 15_000 });
  await expect(async () => {
    const a = await center(page);
    await page.waitForTimeout(250);
    const b = await center(page);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(2);
  }).toPass({ timeout: 15_000 });
}

test.describe('블랙홀', () => {
  test('홈에서는 처음부터 보이고, 둘레의 실제 화면에 필터가 걸린다', async ({ page }) => {
    await page.goto('/');
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
    await settled(page);
    // 렌즈가 걸친 구획에만 필터가 걸립니다(본문 전체가 아님).
    const lensed = page.locator('[data-black-hole-lens]');
    await expect(lensed.first()).toBeAttached();
    expect(await lensed.count()).toBeLessThanOrEqual(6);
    await expect(lensed.first()).toHaveCSS('filter', /url\(.*fm-black-hole-lens-\d/);
    // 화면 가장자리에 걸쳐도 가로 스크롤이 생기지 않습니다.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await expectNoAxeViolations(page);
  });

  test('화살표 키와 끌기로 옮긴다', async ({ page }) => {
    await page.goto('/');
    await settled(page);
    await handle(page).focus();
    const before = await center(page);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowLeft');
    const moved = await center(page);
    expect(moved.x).toBeCloseTo(before.x - 24, 0);
    expect(moved.y).toBeCloseTo(before.y + 24, 0);

    await page.mouse.move(moved.x, moved.y);
    await page.mouse.down();
    await page.mouse.move(moved.x - 60, moved.y + 80, { steps: 8 });
    // 멈췄다가 놓으면 그 자리에 섭니다.
    await page.waitForTimeout(200);
    await page.mouse.up();
    const dragged = await center(page);
    expect(dragged.x).toBeCloseTo(moved.x - 60, 0);
    expect(dragged.y).toBeCloseTo(moved.y + 80, 0);
  });

  test('켜져 있어도 링크·키보드·글자 선택이 그대로 된다', async ({ page }) => {
    await page.goto('/');
    await settled(page);
    // 제목 글자를 실제 글자로 선택할 수 있습니다.
    await page.getByRole('heading', { level: 1 }).selectText();
    expect(await page.evaluate(() => String(getSelection()))).toContain('Fanatic Museum');
    // 필터가 걸린 머리글의 링크도 키보드로 닿고 눌립니다.
    const link = page.getByRole('banner').getByRole('link', { name: '소개' });
    await link.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/about\/?$/);
    // 고른 적이 없으면 다른 화면에서는 꺼집니다.
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(handle(page)).toBeHidden();
    await expect(page.locator('[data-black-hole-lens]')).toHaveCount(0);
  });

  test('다른 화면에서는 단추로 부르고, 그리는 코드는 그때 받는다', async ({ page }) => {
    const engine: string[] = [];
    page.on('request', (request) => {
      if (/\/assets\/(load|engine)-/.test(request.url())) engine.push(request.url());
    });
    await page.goto('/about');
    await page.waitForLoadState('networkidle');
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
    expect(engine, '켜기 전에는 그리는 코드를 받지 않습니다').toEqual([]);
    await toggle(page).click();
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
    await settled(page);
    expect(engine.length).toBeGreaterThan(0);
    await expectNoAxeViolations(page);
  });

  test('끄면 기억해서 다시 열어도 꺼져 있다', async ({ page }) => {
    await page.goto('/');
    await settled(page);
    await toggle(page).click();
    await expect(handle(page)).toBeHidden();
    await expect(page.locator('[data-black-hole-lens]')).toHaveCount(0);
    await page.reload();
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
    await page.waitForTimeout(2500);
    await expect(handle(page)).toBeHidden();
  });

  test('움직임 줄이기에서는 꺼진 채로 시작하고, 단추로 켜면 제자리에 나타난다', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
    await page.waitForTimeout(2500);
    await expect(handle(page)).toBeHidden();
    await toggle(page).click();
    await expect(handle(page)).toBeVisible();
    const a = await center(page);
    await page.waitForTimeout(600);
    const b = await center(page);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1);
  });

  test('인트로와 백오피스에는 없다', async ({ page }) => {
    for (const path of ['/intro/classic', '/admin']) {
      await page.goto(path);
      await expect(toggle(page)).toHaveCount(0);
    }
  });
});
