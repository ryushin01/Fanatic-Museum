import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

/*
 * 이슈 #95 AC2: 건너뛴 테스트는 모두 이유가 있어야 한다.
 * - 이유 없는 건너뜀(무조건 건너뜀, xit·xdescribe, todo)은 남기지 않는다.
 * - 조건부 건너뜀은 바로 위 줄에 사유 주석을 두고, 건너뜀 사유 문자열도 넘긴다.
 */

// 테스트 코드가 있는 폴더와 테스트 파일 이름 규칙
const ROOTS = ['src', 'scripts', 'e2e'];
const TEST_FILE = /(\.test\.(ts|tsx|mjs)|\.spec\.ts|\.stories\.tsx)$/;

function testFiles() {
  return ROOTS.flatMap((root) =>
    readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((file) => TEST_FILE.test(file))
      .map((file) => join(root, file)),
  );
}

// 건너뜀 호출 한 건마다 파일·줄 번호·앞줄·그 줄을 모은다
function skipCalls() {
  const calls = [];
  const pattern =
    /\b(test|it|describe)(\.\w+)*\.(skip|fixme|todo|skipIf|runIf)\b|\bx(it|describe|test)\(/;
  // 이 검사 파일 자신의 설명·정규식은 세지 않는다
  for (const file of testFiles().filter((f) => !f.endsWith('skipped-tests.test.mjs'))) {
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, index) => {
      if (pattern.test(line)) {
        calls.push({
          at: `${file}:${index + 1}`,
          line: line.trim(),
          prev: (lines[index - 1] ?? '').trim(),
        });
      }
    });
  }
  return calls;
}

describe('건너뛴 테스트(이슈 #95 AC2)', () => {
  const calls = skipCalls();

  it('이유 없이 무조건 건너뛰는 테스트가 없다', () => {
    // 첫 인자가 문자열이면 테스트 이름이므로 무조건 건너뜀, 인자가 없어도 무조건 건너뜀
    const unconditional = calls.filter(
      ({ line }) =>
        /\.(skip|fixme)\(\s*(['"`]|\))/.test(line) ||
        /\.todo\b/.test(line) ||
        /\bx(it|describe|test)\(/.test(line),
    );
    expect(unconditional.map(({ at, line }) => `${at} ${line}`)).toEqual([]);
  });

  it('조건부 건너뜀은 바로 위 줄에 사유 주석이 있다', () => {
    const noComment = calls.filter(({ prev }) => !prev.startsWith('//') && !prev.endsWith('*/'));
    expect(noComment.map(({ at, line }) => `${at} ${line}`)).toEqual([]);
  });

  it('조건부 건너뜀은 보고서에 남을 사유 문자열을 함께 넘긴다', () => {
    // Playwright의 test.skip(조건, '사유') 형태만 본다(Vitest skipIf는 사유 인자가 없음)
    const noReason = calls
      .filter(({ line }) => /\.(skip|fixme)\(/.test(line))
      .filter(({ line }) => !/\.(skip|fixme)\([^'"`)][^,]*,\s*['"`].+['"`]\s*\)/.test(line));
    expect(noReason.map(({ at, line }) => `${at} ${line}`)).toEqual([]);
  });
});
