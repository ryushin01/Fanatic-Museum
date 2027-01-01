import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/**
 * 글자 대비(color-contrast) 검사에서 빼는 선택자입니다.
 * 백오피스 대시보드 단계 표시(.mission-phases, 레퍼런스 자산 mission-control.css)는
 * 사용자 결정(2026-11-23, 레퍼런스 색 그대로·대비 맞추지 않음)에 따라 색을 바꾸지 않습니다.
 * 다른 요소의 대비는 그대로 검사합니다(2026-12-23 검사를 다시 켜며 이 선택자만 뺌).
 */
const CONTRAST_EXEMPT = ['.mission-phases'];

/**
 * 사이트 전체에 쓰는 axe 검사(WCAG 2.2 AA + 모범 사례).
 * drawable: 블랙홀이 켜진 화면. 머리글·본문·푸터가 <canvas> 안에 있는데, axe는 캔버스 자체를 영역 밖의 그림으로 셉니다.
 *   안의 글은 저마다 제 영역에 있으므로 region 규칙만 뺍니다.
 * story: Storybook 스토리 한 조각만 그린 문서라 페이지 단위 규칙(본문 영역·h1 하나)은 빼고 봅니다.
 */
export async function expectNoAxeViolations(page: Page, { story = false, drawable = false } = {}) {
  const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
  // 글자 대비는 아래에서 예외 영역만 빼고 따로 돌리므로 첫 검사에서는 끕니다.
  const disabled = ['color-contrast'];
  if (story) disabled.push('landmark-one-main', 'page-has-heading-one', 'region');
  if (drawable) disabled.push('region');
  const all = new AxeBuilder({ page }).withTags(tags).disableRules(disabled);
  // 글자 대비만: CONTRAST_EXEMPT 영역을 뺀 나머지 전부를 검사합니다(2026-12-23 다시 켬).
  const contrast = new AxeBuilder({ page }).withRules(['color-contrast']);
  for (const selector of CONTRAST_EXEMPT) contrast.exclude(selector);
  const violations = [];
  for (const builder of [all, contrast]) {
    // Storybook 스토리 화면은 addon-a11y가 스스로 axe를 돌리므로, 겹치면 한 번 기다렸다가 다시 돌립니다.
    const result = await builder.analyze().catch(async (error: unknown) => {
      if (!(error instanceof Error) || !error.message.includes('Axe is already running'))
        throw error;
      await page.waitForTimeout(1000);
      return builder.analyze();
    });
    violations.push(...result.violations);
  }
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
}
