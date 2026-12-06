#!/usr/bin/env node
/**
 * Storybook(build/client/storybook/index.html)에 기준 주소 `<base href="/storybook/">`를 넣습니다.
 * Cloudflare Workers 정적 자산(`html_handling: drop-trailing-slash`)은 `/storybook/`을 `/storybook`으로 돌려보내는데,
 * 슬래시가 없으면 `./sb-manager/runtime.js` 같은 상대 주소가 `/` 기준으로 풀려 Storybook이 열리지 않습니다.
 * (`/storybook/index.html`로 보내는 리디렉션은 Workers가 `index.html`을 떼어 무한 반복하므로 쓸 수 없습니다.)
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = '<base href="/storybook/" />';

/** <head> 바로 뒤에 기준 주소를 넣습니다. 이미 있으면 그대로 둡니다. */
export function withStorybookBase(html) {
  if (html.includes(BASE)) return html;
  return html.replace('<head>', `<head>\n    ${BASE}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = join(process.cwd(), 'build', 'client', 'storybook', 'index.html');
  await writeFile(file, withStorybookBase(await readFile(file, 'utf8')));
  console.log('Storybook index.html에 기준 주소를 넣었습니다.');
}
