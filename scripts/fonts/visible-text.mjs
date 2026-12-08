/**
 * 글꼴 서브셋에 담을 글자를 모을 때, 화면에 나오지 않는 주석을 뺀 글을 돌려줍니다.
 * 소스에 한국어 주석을 자세히 달아도 서브셋 글꼴 파일이 커지지 않게 합니다.
 * - .ts/.tsx/.js/.mjs: 블록 주석과 줄 주석(주소의 "https://"처럼 콜론 뒤의 //는 남김)
 * - .css: 블록 주석, .html: <!-- --> 주석
 */
export function stripComments(text, file) {
  if (/\.(css)$/.test(file)) return text.replace(/\/\*[\s\S]*?\*\//g, '');
  if (/\.(html)$/.test(file)) return text.replace(/<!--[\s\S]*?-->/g, '');
  if (/\.(m?js|tsx?)$/.test(file)) {
    return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\'"`])\/\/.*$/gm, '$1');
  }
  return text;
}
