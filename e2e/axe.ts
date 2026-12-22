import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/**
 * 사이트 전체에 쓰는 axe 검사(WCAG 2.2 AA + 모범 사례).
 * story: Storybook 스토리 한 조각만 그린 문서라 페이지 단위 규칙(본문 영역·h1 하나)은 빼고 봅니다.
 */
export async function expectNoAxeViolations(page: Page, { story = false } = {}) {
  // 글자 대비(color-contrast)도 검사합니다(2026-11-23에 껐다가 위반이 없어 2026-12-23에 다시 켬).
  const disabled: string[] = [];
  if (story) disabled.push('landmark-one-main', 'page-has-heading-one', 'region');
  const builder = new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .disableRules(disabled);
  // Storybook 스토리 화면은 addon-a11y가 스스로 axe를 돌리므로, 겹치면 한 번 기다렸다가 다시 돌립니다.
  const result = await builder.analyze().catch(async (error: unknown) => {
    if (!(error instanceof Error) || !error.message.includes('Axe is already running')) throw error;
    await page.waitForTimeout(1000);
    return builder.analyze();
  });
  expect(
    result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`),
  ).toEqual([]);
}
