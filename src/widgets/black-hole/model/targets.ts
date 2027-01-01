/*
 * 렌즈가 걸친 요소 가운데 필터를 걸 대상을 고릅니다.
 * 필터 비용은 면적에 비례하므로(파이어폭스·사파리는 본문 전체에 걸면 수백 ms), 렌즈에 닿는 작은 구획만 고릅니다.
 */

export interface Circle {
  /** 화면(뷰포트) 좌표의 가운데와 반지름 */
  x: number;
  y: number;
  r: number;
}

export interface PickOptions {
  /** 대상 하나의 면적 상한(CSS px²). 넘으면 자식으로 내려갑니다. */
  budget: number;
  /** 대상 수 상한(필터 수). 넘으면 더 큰 단위로 다시 고릅니다. */
  max: number;
}

const SKIP = new Set(['SCRIPT', 'STYLE', 'LINK', 'TEMPLATE', 'NOSCRIPT']);

function touches(rect: DOMRect, lens: Circle): boolean {
  const cx = Math.max(rect.left, Math.min(lens.x, rect.right));
  const cy = Math.max(rect.top, Math.min(lens.y, rect.bottom));
  return (cx - lens.x) ** 2 + (cy - lens.y) ** 2 < lens.r * lens.r;
}

/** 요소 바로 아래에 글자가 있는지. 있으면 자식으로 쪼개지 못합니다(글자가 빠짐). */
function hasOwnText(el: Element): boolean {
  for (const node of el.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && node.nodeValue && node.nodeValue.trim()) return true;
  }
  return false;
}

/** 이미 필터가 걸린 요소는 건드리지 않고 자식으로 내려갑니다(우리가 건 것은 표시로 구분). */
function filterTaken(el: Element): boolean {
  if (el.hasAttribute('data-black-hole-lens')) return false;
  return getComputedStyle(el).filter !== 'none';
}

function collect(el: Element, lens: Circle, budget: number, out: Element[], depth: number): void {
  if (SKIP.has(el.tagName) || el.hasAttribute('data-black-hole')) return;
  const rect = el.getBoundingClientRect();
  const empty = rect.width === 0 || rect.height === 0;
  // 크기가 없는 상자(display: contents 등)는 자식만 봅니다.
  if (!empty && !touches(rect, lens)) return;
  const children = Array.from(el.children);
  const small = rect.width * rect.height <= budget;
  if (!empty && !filterTaken(el) && (small || depth >= 8 || hasOwnText(el) || !children.length)) {
    out.push(el);
    return;
  }
  for (const child of children) collect(child, lens, budget, out, depth + 1);
}

/**
 * roots(문서 순서) 아래에서 렌즈에 닿는 대상을 고릅니다.
 * 작은 구획으로 쪼갰더니 수가 상한을 넘으면, 상한 안에 들 때까지 면적 상한을 네 배씩 늘려 다시 고릅니다.
 */
export function pickTargets(roots: Element[], lens: Circle, options: PickOptions): Element[] {
  let budget = options.budget;
  for (let round = 0; round < 6; round++) {
    const out: Element[] = [];
    for (const root of roots) collect(root, lens, budget, out, 0);
    if (out.length <= options.max) return out;
    budget *= 4;
  }
  // 그래도 많으면 앞에서부터 상한만큼만 씁니다.
  const out: Element[] = [];
  for (const root of roots) collect(root, lens, budget, out, 0);
  return out.slice(0, options.max);
}
