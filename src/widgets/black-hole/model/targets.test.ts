import { afterEach, describe, expect, it } from 'vitest';

import { pickTargets } from './targets';

/** jsdom은 배치를 하지 않으므로 요소마다 상자를 정해 줍니다. */
function el(
  tag: string,
  rect: [number, number, number, number],
  children: (Element | string)[] = [],
) {
  const node = document.createElement(tag);
  const [left, top, width, height] = rect;
  node.getBoundingClientRect = () => new DOMRect(left, top, width, height);
  node.append(...children);
  return node;
}

const lens = { x: 500, y: 300, r: 200 };

afterEach(() => {
  document.body.replaceChildren();
});

describe('pickTargets', () => {
  it('렌즈에 닿는 작은 구획만 고르고, 닿지 않는 것은 뺀다', () => {
    const header = el('header', [0, 0, 1440, 48]);
    const near = el('section', [0, 150, 1440, 400]);
    const far = el('section', [0, 900, 1440, 400]);
    document.body.append(header, near, far);
    expect(pickTargets([header, near, far], lens, { budget: 1e6, max: 6 })).toEqual([near]);
  });

  it('면적이 상한을 넘으면 자식으로 내려간다', () => {
    const a = el('div', [0, 100, 700, 300]);
    const b = el('div', [800, 100, 600, 300]);
    const main = el('main', [0, 0, 1440, 4000], [a, b]);
    document.body.append(main);
    expect(pickTargets([main], lens, { budget: 5e5, max: 6 })).toEqual([a]);
  });

  it('바로 아래에 글자가 있는 요소는 커도 쪼개지 않는다', () => {
    const child = el('span', [400, 250, 100, 20]);
    const big = el('p', [0, 0, 1440, 4000], ['본문 글자', child]);
    document.body.append(big);
    expect(pickTargets([big], lens, { budget: 5e5, max: 6 })).toEqual([big]);
  });

  it('우리 요소와 스크립트, 이미 다른 필터가 걸린 요소는 대상이 아니다', () => {
    const own = el('div', [400, 200, 200, 200]);
    own.setAttribute('data-black-hole', '');
    const script = el('script', [400, 200, 200, 200]);
    const inner = el('div', [420, 220, 100, 100]);
    const filtered = el('div', [400, 200, 200, 200], [inner]);
    filtered.style.filter = 'blur(2px)';
    document.body.append(own, script, filtered);
    expect(pickTargets([own, script, filtered], lens, { budget: 1e6, max: 6 })).toEqual([inner]);
    // 우리가 걸어 둔 필터는 계속 대상입니다.
    filtered.setAttribute('data-black-hole-lens', '');
    expect(pickTargets([filtered], lens, { budget: 1e6, max: 6 })).toEqual([filtered]);
  });

  it('크기가 없는 상자는 자식만 본다', () => {
    const child = el('div', [400, 200, 200, 200]);
    const wrapper = el('div', [0, 0, 0, 0], [child]);
    document.body.append(wrapper);
    expect(pickTargets([wrapper], lens, { budget: 1e6, max: 6 })).toEqual([child]);
  });

  it('대상이 상한보다 많으면 더 큰 단위로 다시 고른다', () => {
    const cells = Array.from({ length: 9 }, (_, i) =>
      el('div', [400 + (i % 3) * 60, 200 + Math.floor(i / 3) * 60, 60, 60]),
    );
    const grid = el('div', [400, 200, 180, 180], cells);
    document.body.append(grid);
    // 칸 하나(3,600)만 들어가는 상한이면 아홉 칸이 되므로, 상한을 늘려 격자 하나로 고릅니다.
    expect(pickTargets([grid], lens, { budget: 4000, max: 4 })).toEqual([grid]);
  });

  it('더 큰 단위가 없으면 앞에서부터 상한만큼만 쓴다', () => {
    const roots = Array.from({ length: 5 }, (_, i) => el('div', [400 + i * 30, 250, 30, 30]));
    document.body.append(...roots);
    expect(pickTargets(roots, lens, { budget: 1e6, max: 3 })).toEqual(roots.slice(0, 3));
  });
});
