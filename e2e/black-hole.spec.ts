import { expect, test, type Page } from '@playwright/test';

import { expectNoAxeViolations } from './axe';

/**
 * 블랙홀 화면 요소: 켜면 사이트 전체가 캔버스 안으로 들어가 굽고, 끄면 그대로 돌아옵니다.
 * 주소에 #rec를 붙여 시험이 시간을 직접 넘깁니다(레퍼런스의 도구).
 * CPU로만 그리는 CI에서는 사이트가 블랙홀을 켜지 않으므로, 안내가 나오는지만 봅니다.
 */
declare global {
  interface Window {
    hole: { x: number; y: number; s: number; ret: number; step(dt: number): void };
  }
}

/** 시간을 넘깁니다(초). */
async function pass(page: Page, seconds: number) {
  await page.evaluate(
    (n) => {
      for (let i = 0; i < n; i++) window.hole.step(1 / 30);
    },
    Math.round(seconds * 30),
  );
  // 그사이 바뀐 화면이 그림으로 올라올 때까지 두 프레임 기다립니다.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
}

async function open(page: Page, path = '/about') {
  // 그림을 몇 장 그리는지가 시간을 정하므로 화면을 작게 둡니다.
  await page.setViewportSize({ width: 900, height: 640 });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'hole', { get: () => Reflect.get(window, '__eh') });
  });
  await page.goto(`${path}#rec`);
  await page.evaluate(() => document.fonts.ready);
}

/** 그래픽 카드로 그리는지. CPU로 그리면 한 장에 몇 초씩 걸려 사이트가 블랙홀을 켜지 않습니다. */
async function hasGraphicsCard(page: Page) {
  return page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    return gl && info
      ? !/swiftshader|llvmpipe/i.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))
      : false;
  });
}

async function turnOn(page: Page) {
  await page.getByRole('button', { name: '블랙홀 켜기' }).click();
  await expect(page.getByRole('region', { name: '블랙홀 조절' })).toBeVisible({ timeout: 20_000 });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await pass(page, 6);
}

test.describe('블랙홀', () => {
  // 레퍼런스처럼 컴퓨터에서만 그립니다. 휴대폰의 안내는 아래 묶음에서 봅니다.
  test.skip(({ isMobile }) => isMobile, '컴퓨터에서만 그림');
  test.beforeEach(async ({ page }) => {
    // 그래픽 카드가 있는 컴퓨터에서만 돕니다. CPU로 그리면 사이트가 블랙홀을 켜지 않습니다.
    test.skip(!(await hasGraphicsCard(page)), 'CPU로만 그리는 환경');
  });

  test('끄면 켜기 전과 구조·글·스크롤이 똑같다', async ({ page }) => {
    await open(page);
    const snapshot = () =>
      page.evaluate(() => ({
        html: document
          .querySelector('[data-site-slot]')
          ?.outerHTML.replace(/블랙홀 (켜기|끄기)/, '')
          .replace(/ (aria-pressed|data-\w+)="[^"]*"/g, ''),
        height: document.documentElement.scrollHeight,
        scroll: window.scrollY,
        canvas: document.querySelectorAll('canvas').length,
        root: document.documentElement.dataset.blackHole,
      }));
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    const before = await snapshot();
    await turnOn(page);
    expect((await snapshot()).canvas).toBe(before.canvas + 1);
    await page.getByRole('heading', { level: 1 }).click();
    await page.keyboard.press('End');
    await page.keyboard.type('!');
    await page.getByRole('switch', { name: '중력' }).click();
    await pass(page, 3);
    await expect(page.getByRole('region', { name: '블랙홀 조절' })).toBeHidden();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    expect(await snapshot()).toEqual(before);
  });

  test('긴 화면을 스크롤하면 그 자리의 화면이 굽고, 문서 스크롤과 머리글 고정이 그대로다', async ({
    page,
  }) => {
    await open(page, '/timeline');
    await turnOn(page);
    await page.mouse.move(600, 500);
    await page.mouse.wheel(0, 700);
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(700);
    const header = page.getByRole('banner');
    await expect.poll(async () => (await header.boundingBox())?.y).toBe(0);
    // 키보드로도 끝까지 갑니다.
    await page.keyboard.press('End');
    await expect
      .poll(() =>
        page.evaluate(() =>
          Math.round(document.documentElement.scrollHeight - innerHeight - scrollY),
        ),
      )
      .toBe(0);
    await expect(page.getByRole('contentinfo')).toBeInViewport();
  });

  test('링크로 화면을 옮기고 뒤로 오면 스크롤이 되살아난다', async ({ page }) => {
    await open(page, '/timeline');
    await turnOn(page);
    await page.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }));
    // 마우스로 누르면 시험 도구가 먼저 화면을 움직이므로, 링크의 클릭만 일으킵니다.
    await page
      .getByRole('navigation', { name: '주 메뉴' })
      .getByRole('link', { name: '작가' })
      .dispatchEvent('click');
    await expect(page).toHaveURL(/\/authors/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.getByText('해 보기')).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/timeline/);
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(900);
  });

  test('끌면 옮겨지고, 화살표 키로도 옮긴다', async ({ page }) => {
    await open(page);
    await turnOn(page);
    const at = () => page.evaluate(() => ({ x: window.hole.x, y: window.hole.y }));
    const from = await at();
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - 120, from.y + 90, { steps: 6 });
    await page.waitForTimeout(120);
    await page.mouse.up();
    const to = await at();
    expect(to.x).toBeCloseTo(from.x - 120, 0);
    expect(to.y).toBeCloseTo(from.y + 90, 0);
    await expect(page.getByRole('checkbox', { name: '블랙홀 끌어 보기' })).toBeChecked();
    const handle = page.getByRole('button', { name: /블랙홀 옮기기/ });
    await handle.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Shift+ArrowUp');
    const moved = await at();
    expect(moved.x).toBeCloseTo(to.x + 24, 0);
    expect(moved.y).toBeCloseTo(to.y - 96, 0);
  });

  test('낱말을 넣으면 삼키고, 배고프면 전시실을 먹고, 되돌리면 모두 돌아온다', async ({ page }) => {
    await open(page);
    await turnOn(page);
    const back = page.getByRole('button', { name: '전시실 되돌리기' });
    await expect(back).toBeDisabled();
    await page.getByRole('textbox', { name: '블랙홀에 넣을 낱말' }).fill('아스라다');
    await page.keyboard.press('Enter');
    await pass(page, 0.1);
    await expect(page.getByText('아스라다')).toBeHidden();
    await expect(back).toBeEnabled();
    await back.click();
    await pass(page, 4);
    await expect(page.getByText('아스라다')).toBeVisible();
    await expect(back).toBeDisabled();

    const eaten = () => page.evaluate(() => CSS.highlights.get('black-hole-eaten')?.size ?? 0);
    const title = await page.getByRole('heading', { level: 1 }).boundingBox();
    await page.evaluate(
      ([x, y]) => Object.assign(window.hole, { x, y }),
      [(title?.x ?? 0) + 40, (title?.y ?? 0) + 20],
    );
    await page.getByRole('switch', { name: '배고픔' }).click();
    await pass(page, 0.5);
    expect(await eaten()).toBeGreaterThan(0);
    await expect(page.getByRole('checkbox', { name: '배고픔을 켜고 전시실 먹이기' })).toBeChecked();
    await back.click();
    await expect(page.getByRole('switch', { name: '배고픔' })).not.toBeChecked();
    await pass(page, 5);
    expect(await eaten()).toBe(0);
  });

  test('휘어 보이는 자리를 누르면 그 자리에 보이는 것이 눌린다', async ({ page }) => {
    await open(page);
    await turnOn(page);
    const link = page
      .getByRole('navigation', { name: '주 메뉴' })
      .getByRole('link', { name: '소장품' });
    const box = await link.boundingBox();
    if (!box) throw new Error('메뉴를 찾지 못했습니다');
    // 메뉴 아래쪽에 블랙홀을 두면 메뉴는 위로 밀려 보입니다. 원래 자리에는 다른 것이 보입니다.
    await page.evaluate(
      ([x, y]) => Object.assign(window.hole, { x, y }),
      [box.x + box.width / 2, 190],
    );
    await pass(page, 0.1);
    await page.mouse.move(700, 500);
    await page.mouse.move(box.x + box.width / 2, 30);
    await pass(page, 0.1);
    const shifted = await link.boundingBox();
    expect(Math.abs((shifted?.y ?? 0) - box.y)).toBeGreaterThan(2);
  });

  test('켜진 채로 axe 위반이 없고, 글자를 고를 수 있다', async ({ page }) => {
    await open(page);
    await turnOn(page);
    await expectNoAxeViolations(page, { drawable: true });
    const text = page.getByText('브라운관 앞에서 본', { exact: false });
    await text.scrollIntoViewIfNeeded();
    await text.dblclick({ position: { x: 30, y: 12 } });
    expect(await page.evaluate(() => String(getSelection()).trim().length)).toBeGreaterThan(1);
  });

  test('끈 것을 기억해 홈에서도 스스로 켜지지 않는다', async ({ page }) => {
    await open(page);
    await turnOn(page);
    await page.getByRole('switch', { name: '중력' }).click();
    await pass(page, 3);
    await page.goto('/');
    await page.waitForTimeout(2500);
    await expect(page.getByRole('region', { name: '블랙홀 조절' })).toBeHidden();
  });
});

test.describe('블랙홀을 그릴 수 없는 브라우저', () => {
  test('켠 자리에만 안내와 영상이 나오고, 사이트는 그대로 쓸 수 있다', async ({
    page,
    isMobile,
  }) => {
    if (!isMobile) {
      await page.addInitScript(() => {
        Reflect.deleteProperty(HTMLCanvasElement.prototype, 'requestPaint');
      });
    }
    const media: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/blackhole-ref/')) media.push(request.url());
    });
    await page.goto('/about');
    await page.waitForLoadState('networkidle');
    // 켜기 전에는 영상을 받지 않습니다.
    expect(media).toEqual([]);
    await page.getByRole('button', { name: '블랙홀 켜기' }).click();
    const notice = page.getByRole('region', { name: 'Fanatic Museum' });
    await expect(notice).toBeFocused();
    await expect(notice).toContainText(/Chrome이나 Edge 157 이상/);
    await expect.poll(() => media.some((url) => url.endsWith('/loop.mp4'))).toBe(true);
    await expectNoAxeViolations(page);
    // 안내를 둔 채로 다른 화면으로 갈 수 있습니다.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page
      .getByRole('navigation', { name: '주 메뉴' })
      .getByRole('link', { name: '작가' })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: /작가/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(notice).toBeHidden();
  });

  test('그래픽 카드 없이 CPU로만 그리는 컴퓨터에서는 홈에서 스스로 켜지지 않고, 켜면 안내가 나온다', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const getParameter = Reflect.get(WebGL2RenderingContext.prototype, 'getParameter');
      // 37446: UNMASKED_RENDERER_WEBGL
      WebGL2RenderingContext.prototype.getParameter = function (name) {
        return name === 37446 ? 'SwiftShader' : Reflect.apply(getParameter, this, [name]);
      };
    });
    await page.goto('/');
    await page.waitForTimeout(2500);
    await expect(page.getByRole('region', { name: '블랙홀 조절' })).toBeHidden();
    await page.getByRole('button', { name: '블랙홀 켜기' }).click();
    await expect(page.getByRole('region', { name: 'Fanatic Museum', exact: true })).toBeFocused();
  });
});
