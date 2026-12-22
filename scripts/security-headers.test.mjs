import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

// `public/_headers`를 경로 규칙별 줄 목록으로 나눈다(주석·빈 줄 제외).
function parseRules(text) {
  const rules = new Map();
  let current = null;
  for (const line of text.split('\n')) {
    if (line.startsWith('#') || line.trim() === '') continue;
    // 들여쓰기 없는 줄이 경로, 들여쓴 줄이 그 경로의 헤더
    if (!line.startsWith(' ')) {
      current = line.trim();
      rules.set(current, []);
    } else if (current) {
      rules.get(current).push(line.trim());
    }
  }
  return rules;
}

describe('보안 헤더(public/_headers)', () => {
  const rules = parseRules(readFileSync('public/_headers', 'utf8'));

  it('모든 주소에 HTTPS만 쓰라는 HSTS를 1년으로 보낸다(preload·하위 도메인 없음)', () => {
    expect(rules.get('/*')).toContain('Strict-Transport-Security: max-age=31536000');
  });

  it('Permissions-Policy에 브라우저가 모르는 기능을 넣지 않는다(모든 페이지 콘솔 경고)', () => {
    const policy = rules.get('/*').find((line) => line.startsWith('Permissions-Policy:'));
    expect(policy).toBeDefined();
    // Chrome은 Topics API를 걷어 내 browsing-topics를 모르는 기능으로 보고 페이지마다 경고를 남긴다.
    expect(policy).not.toContain('browsing-topics');
  });

  it('Storybook 규칙이 HSTS를 떼어 내지 않는다', () => {
    for (const path of ['/storybook', '/storybook/*']) {
      expect(rules.get(path)).not.toContain('! Strict-Transport-Security');
    }
  });
});
