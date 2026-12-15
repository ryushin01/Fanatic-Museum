import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

/*
 * 이슈 #95 AC1: 모든 응답에 HSTS(Strict-Transport-Security)를 보낸다.
 * - 로컬(sirv)은 `_headers`를 읽지 않으므로, 배포에 올라가는 빌드 결과물(build/client/_headers)을 본다.
 * - 배포본(E2E_BASE_URL=https://…)에서는 실제 응답 헤더를 본다(배포 뒤 확인용).
 */
const deployed = Boolean(process.env.E2E_BASE_URL);
const HSTS = 'max-age=31536000';

// 화면·Storybook·정적 API·없는 주소까지, 규칙이 서로 다른 주소를 고른다
const PATHS = ['/', '/works', '/storybook/index.html', '/api/works.json', '/nope'];

test('모든 주소의 응답에 HSTS가 1년으로 붙는다(preload·하위 도메인 없음)', async ({ request }) => {
  if (deployed) {
    for (const path of PATHS) {
      const response = await request.get(path);
      expect(response.headers()['strict-transport-security'], path).toBe(HSTS);
    }
    return;
  }
  // 빌드 결과물의 `/*` 규칙에 HSTS가 있고, 다른 규칙이 `!`로 떼어 내지 않아야 운영에도 붙는다
  const headers = readFileSync('build/client/_headers', 'utf8');
  const blocks = headers.split(/\n(?=\S)/);
  const all = blocks.find((block) => block.startsWith('/*\n'));
  expect(all, '/* 규칙').toContain(`Strict-Transport-Security: ${HSTS}\n`);
  expect(headers).not.toMatch(/^\s*!\s*Strict-Transport-Security/im);
});
