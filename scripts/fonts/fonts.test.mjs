import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { hangulOf } from './build-intro-ko.mjs';
import { stripComments } from './visible-text.mjs';

/** CSS 안의 url('...') 중 상대 경로 글꼴 파일 */
function fontUrls(cssPath) {
  const css = readFileSync(cssPath, 'utf8');
  return [...css.matchAll(/url\(['"]?([^'")]+\.woff2?)['"]?\)/g)].map((m) => m[1]);
}

describe('백오피스·인트로 글꼴 파일', () => {
  it('백오피스 글꼴 선언(fonts.css)이 가리키는 파일이 모두 있다(갈무리11은 pnpm fonts:galmuri)', () => {
    const css = join('public', 'admin-ref', 'fonts', 'fonts.css');
    const urls = fontUrls(css);
    expect(urls.length).toBeGreaterThanOrEqual(5);
    expect(urls.filter((u) => !existsSync(resolve(dirname(css), u)))).toEqual([]);
  });

  it('백오피스 인트로 로딩이 가리키는 Quantico 파일이 모두 있다', () => {
    const css = join('public', 'admin-ref', 'intro', 'intro.css');
    expect(fontUrls(css).filter((u) => !existsSync(resolve(dirname(css), u)))).toEqual([]);
  });

  it('예전 인트로(/intro/classic) 글꼴이 public 파일을 가리키고 모두 있다', () => {
    const css = join('src', 'pages', 'intro-classic', 'ui', 'intro-classic-page.module.css');
    const missing = fontUrls(css).filter((u) => !existsSync(join('public', u)));
    expect(missing).toEqual([]);
  });

  it('유료 원본 글꼴(TT Squares·Anonymous Pro)을 더 이상 쓰지 않는다', () => {
    const css = readFileSync(join('public', 'admin-ref', 'intro', 'intro.css'), 'utf8');
    expect(css).not.toMatch(/SquaresAnonymus|TTSquares|AnonymousPro/);
  });
});

describe('인트로 한글 서브셋', () => {
  it('글에서 한글 자모·음절만 중복 없이 모은다', () => {
    expect(hangulOf('ab 가나가 ㅎ! 1')).toBe('ㅎ가나');
  });
});

describe('서브셋 글자에서 주석 빼기', () => {
  it('코드의 블록·줄 주석은 빼고 문자열과 주소는 남긴다', () => {
    const code = "/** 설명 */\nconst a = '전시'; // 메모\nconst u = 'https://예시';\n{/* 장식 */}";
    expect(hangulOf(stripComments(code, 'a.tsx'))).toBe(hangulOf('전시예시'));
  });

  it('CSS·HTML 주석을 뺀다', () => {
    expect(stripComments('a{} /* 주석 */', 'a.css')).toBe('a{} ');
    expect(stripComments('<p>글</p><!-- 주석 -->', 'a.html')).toBe('<p>글</p>');
  });
});
