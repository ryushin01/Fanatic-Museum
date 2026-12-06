import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { withStorybookBase } from './storybook-base.mjs';

describe('Storybook 기준 주소(base)', () => {
  it('index.html의 <head> 바로 뒤에 /storybook/ 기준 주소를 한 번만 넣는다', () => {
    const html =
      '<!doctype html><html><head>\n<link href="./sb-manager/runtime.js" /></head></html>';
    const once = withStorybookBase(html);
    expect(once).toContain('<head>\n    <base href="/storybook/" />');
    expect(withStorybookBase(once).match(/<base /g)).toHaveLength(1);
  });

  it('슬래시 없는 /storybook에서 열려도 ./sb-manager 같은 상대 주소가 /storybook/ 아래로 풀리도록 빌드 스크립트가 이 함수를 부른다', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
    expect(pkg.scripts['build-storybook']).toContain('node scripts/storybook-base.mjs');
  });

  it('/storybook 주소에도 Storybook용 헤더(사이트용 CSP·프레임 금지 해제)를 준다', () => {
    const headers = readFileSync('public/_headers', 'utf8');
    expect(headers).toMatch(/^\/storybook\n(?: {2}.+\n)*? {2}! Content-Security-Policy$/m);
  });
});
