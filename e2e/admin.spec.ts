import { expect, test, type Page } from '@playwright/test';

import { categories } from '../src/entities/category/model/categories';
import { works } from '../src/entities/work/model/works';
import type { WorkList } from '../src/shared/api';
import { expectNoAxeViolations } from './axe';

/**
 * 백오피스 데모(/admin): 인트로 로딩 → 데모 입장 → 대시보드, 전시 콘텐츠 목록·상세·편집, 소장품 통계.
 * 바깥 네트워크가 막힌 곳에서도 떠야 하므로(원본에서 받아 둔 글꼴·이미지·스크립트를 같은 사이트에서 냄)
 * 사이트 밖 요청은 모두 막고, 실패한 요청과 런타임 오류가 없는지 함께 봅니다.
 */
const first = works[0]!;
const deployed = Boolean(process.env.E2E_BASE_URL);

let blocked: string[];
let failed: string[];
let errors: string[];

test.beforeEach(async ({ context, page, baseURL }) => {
  blocked = [];
  failed = [];
  errors = [];
  const site = new URL(baseURL ?? 'http://localhost').hostname;
  const local = new Set(['localhost', '127.0.0.1', site]);
  await context.route(
    (url) => !local.has(url.hostname),
    async (route) => {
      blocked.push(route.request().url());
      await route.abort('internetdisconnected');
    },
  );
  page.on('requestfailed', (request) => {
    if (request.failure()?.errorText === 'net::ERR_ABORTED') return;
    if (deployed && !local.has(new URL(request.url()).hostname)) return;
    failed.push(`${request.url()} (${request.failure()?.errorText ?? ''})`);
  });
  page.on('pageerror', (error) => {
    // 화면 이동이 겹칠 때 브라우저가 문서 간 전환(@view-transition)을 취소하며 남기는 알림입니다. 앱 오류가 아닙니다.
    if (error.message.includes('Transition was aborted')) return;
    errors.push(error.message);
  });
});

test.afterEach(() => {
  if (!deployed) expect(blocked, '사이트 밖으로 요청을 보내면 안 됩니다').toEqual([]);
  expect(failed, '실패한 요청이 없어야 합니다').toEqual([]);
  expect(errors, '런타임 오류가 없어야 합니다').toEqual([]);
});

async function enterDemo(page: Page) {
  await page.addInitScript(() => {
    sessionStorage.setItem('fm-admin-demo', '1');
    sessionStorage.setItem('fm-admin-intro-seen', '1');
  });
}

test.describe('인트로와 데모 입장', () => {
  test('인트로 한가운데의 스크롤 다운 버튼으로 들어가고, 데모 안내와 입장 버튼이 나온다', async ({
    page,
  }) => {
    await page.goto('/admin');
    const dialog = page.getByRole('dialog', { name: '백오피스 불러오는 중' });
    await expect(dialog).toBeVisible();
    const button = page.getByRole('button', { name: '인트로 건너뛰고 아래로 스크롤' });
    await expect(button).toBeFocused();
    // 버튼은 화면 정중앙에 있다
    const box = (await button.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(Math.abs(box.x + box.width / 2 - viewport.width / 2)).toBeLessThan(2);
    expect(Math.abs(box.y + box.height / 2 - viewport.height / 2)).toBeLessThan(2);
    await expectNoAxeViolations(page);

    await button.click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('heading', { level: 1, name: '백오피스 데모' })).toBeVisible();
    await expect(page.getByText(/공개 사이트에는 반영되지 않습니다/)).toBeVisible();
    await expectNoAxeViolations(page);
  });

  for (const width of [1920, 1440, 1024, 390]) {
    test(`인트로 안내 문구는 ${width}px에서 한 줄이라 아래 상태 문구와 겹치지 않는다`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/admin');
      const notice = page.getByText('travel arrangements in progress');
      await expect(notice).toBeVisible();
      // 글꼴(Quantico)이 바뀐 뒤의 너비로 재야 하므로 글꼴을 다 받은 뒤에 잽니다.
      await page.evaluate(() => document.fonts.ready);
      const { height, lineHeight } = await notice.evaluate((element) => {
        const style = getComputedStyle(element);
        // 줄 높이는 글자 크기의 1.3배(원본 값)입니다.
        return {
          height: element.getBoundingClientRect().height,
          lineHeight: parseFloat(style.fontSize) * 1.3,
        };
      });
      // 두 줄로 꺾이면 높이가 줄 높이의 두 배가 되어 바로 아래 타자 문구를 덮습니다.
      expect(height).toBeLessThan(lineHeight * 1.5);
    });
  }

  test('Esc로도 인트로를 건너뛰고, 건너뛴 뒤 같은 탭에서 다시 열면 인트로가 없다', async ({
    page,
  }) => {
    await page.goto('/admin');
    // 하이드레이션이 끝나 Esc 처리기가 붙기 전에 누르면 무시되므로, 버튼이 초점을 받은 뒤에 누릅니다.
    await expect(page.getByRole('button', { name: '인트로 건너뛰고 아래로 스크롤' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: '백오피스 데모' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('움직임 줄이기에서는 인트로가 움직이지 않고 금방 지나간다', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/admin');
    await expect(page.getByRole('dialog')).toBeVisible();
    const running = await page.evaluate(
      () => document.getAnimations().filter((a) => a.effect && 'target' in a.effect).length,
    );
    expect(running, '인트로의 단계별 애니메이션이 꺼져 있어야 합니다').toBe(0);
    await expect(page.getByRole('dialog')).toBeHidden({ timeout: 5000 });
  });

  test('관리자로 둘러보기를 누르면 대시보드가 뜨고 화면 효과가 그려진다', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('fm-admin-intro-seen', '1'));
    await page.goto('/admin');
    await page.getByRole('button', { name: '관리자로 둘러보기' }).click();
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByText('MUSEUM CORE / FM', { exact: false })).toHaveCount(0); // CSS 문구라 DOM에는 없다
    // 원본 모듈이 단계 표시와 카드를 채운다
    await expect(page.locator('#crew-status')).not.toBeEmpty();
    await expect(page.locator('.mission-core canvas').first()).toHaveAttribute('data-phase', /.+/);
    await expect(page.getByRole('link', { name: '전시 콘텐츠' })).toHaveAttribute(
      'href',
      '/admin/works',
    );
    await expectNoAxeViolations(page);
  });

  test('데모 나가기·초기화는 입장 상태를 풀고 저장된 수정을 지운다', async ({ page }) => {
    await enterDemo(page);
    await page.goto(`/admin/works/${first.slug}`);
    await page.getByRole('textbox', { name: '제목(필수)' }).fill('수정한 제목');
    await page.getByRole('button', { name: '저장' }).click();
    await expect(page.getByText(/저장했습니다/)).toBeVisible();

    await page.getByRole('button', { name: '데모 나가기·초기화' }).click();
    await expect(page.getByRole('button', { name: '관리자로 둘러보기' })).toBeVisible();
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
  });
});

test.describe('전시 콘텐츠', () => {
  test.beforeEach(async ({ page }) => enterDemo(page));

  test('목록: 모든 소장품이 번호순으로 나오고 검색으로 거를 수 있다', async ({ page }) => {
    await page.goto('/admin/works');
    await expect(page.getByRole('heading', { level: 1, name: '전시 콘텐츠' })).toBeVisible();
    await expect(page.getByRole('row')).toHaveCount(works.length + 1);
    await expect(page.getByRole('status').first()).toHaveText(`소장품 ${works.length}점`);
    await expectNoAxeViolations(page);

    await page.getByRole('searchbox', { name: /검색/ }).fill(first.title.slice(0, 4));
    await expect(page.getByRole('link', { name: first.title, exact: true })).toBeVisible();
    await expect(page.getByRole('row').nth(1)).toContainText(first.title);
  });

  test('셀렉트 화살표는 오른쪽 테두리에서 글자 여백만큼 떨어져 있다', async ({ page }) => {
    for (const path of ['/admin/works', `/admin/works/${first.slug}`]) {
      await page.goto(path);
      const select = page.getByRole('combobox').first();
      // 네이티브 화살표를 끄고, 오른쪽 9px 자리의 그림과 긴 글이 겹치지 않을 안쪽 여백을 둔다
      await expect(select).toHaveCSS('appearance', 'none');
      await expect(select).toHaveCSS('background-position', 'calc(100% - 9px) 50%');
      await expect(select).toHaveCSS('padding-right', '32px');
    }
  });

  test('상세·편집: 오류는 그 칸에 연결되고, 저장한 수정은 새로 열어도 남는다', async ({ page }) => {
    await page.goto('/admin/works');
    await page.getByRole('link', { name: first.title, exact: true }).click();
    await expect(page).toHaveURL(`/admin/works/${first.slug}`);
    await expect(page.getByRole('heading', { level: 1, name: first.title })).toBeVisible();
    await expectNoAxeViolations(page);

    const title = page.getByRole('textbox', { name: '제목(필수)' });
    await title.fill('');
    await page.getByRole('button', { name: '저장' }).click();
    await expect(title).toHaveAttribute('aria-invalid', 'true');
    await expect(title).toBeFocused();
    await expect(page.getByText('제목을 입력해 주세요.')).toBeVisible();
    await expectNoAxeViolations(page);

    await title.fill('백오피스에서 고친 제목');
    await page.getByRole('combobox', { name: '공개 상태' }).selectOption('초안');
    await page.getByRole('button', { name: '저장' }).click();
    await expect(page.getByText(/저장했습니다/)).toBeVisible();

    await page.goto('/admin/works');
    await expect(page.getByRole('link', { name: '백오피스에서 고친 제목' })).toBeVisible();
    await expect(page.getByText('수정함')).toBeVisible();

    // 공개 사이트의 같은 소장품은 그대로다
    await page.goto(`/works/${first.slug}`);
    await expect(page.getByRole('heading', { level: 1, name: first.title })).toBeVisible();
  });

  test('없는 소장품은 찾을 수 없다고 알린다', async ({ page }) => {
    const response = await page.goto('/admin/works/does-not-exist');
    expect(response?.status()).toBe(200); // 정적 호스팅의 SPA 대체 문서
    await expect(page.getByRole('heading', { level: 1 })).toContainText('찾을 수 없');
    // 미리 그려 두지 않은 주소는 공개 사이트 틀의 대체 문서로 열리므로 React가 백오피스 틀로 다시 그립니다(#418, 화면은 정상).
    expect(errors.every((message) => message.includes('#418'))).toBe(true);
    errors.length = 0;
  });

  test('키보드만으로 목록에서 상세로 가고 저장할 수 있다', async ({ page }) => {
    await page.goto('/admin/works');
    await page.getByRole('link', { name: first.title, exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(`/admin/works/${first.slug}`);
    await page.getByRole('textbox', { name: '소개(필수)' }).focus();
    await page.keyboard.type(' 키보드로 덧붙임');
    await page.getByRole('button', { name: '저장' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText(/저장했습니다/)).toBeVisible();
  });
});

test('소장품 통계: 분류별 수·비율이 공개 API의 집계와 같고 표로 읽을 수 있다', async ({
  page,
  request,
}) => {
  await enterDemo(page);
  const { total, items }: WorkList = await (await request.get('/api/works.json')).json();
  await page.goto('/admin/works');
  await page.getByRole('link', { name: '소장품 통계' }).click();
  await expect(page).toHaveURL('/admin/stats');
  await expect(page.getByRole('heading', { level: 1, name: '소장품 통계' })).toBeVisible();
  await expect(page.getByText(`전체 ${total}점`)).toBeVisible();

  const rows = page.getByRole('rowgroup').nth(1).getByRole('row');
  await expect(rows).toHaveCount(categories.length);
  let sum = 0;
  for (const [index, category] of categories.entries()) {
    const count = items.filter((item) => item.categories[0] === category.slug).length;
    sum += count;
    await expect(rows.nth(index).getByRole('rowheader')).toHaveText(category.name);
    await expect(rows.nth(index).getByRole('cell').first()).toHaveText(`${count}점`);
    await expect(rows.nth(index)).toContainText(`${Math.round((count / total) * 1000) / 10}%`);
  }
  expect(sum).toBe(total);
  await expectNoAxeViolations(page);
});
