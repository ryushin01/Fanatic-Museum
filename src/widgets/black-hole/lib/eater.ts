/*
 * 삼킬 거리 찾기와 숨기기. 글은 낱말 하나씩, 단추·그림은 통째로 삼킵니다(레퍼런스의 eating).
 *
 * 레퍼런스는 낱말을 <span>으로 감싸 숨기지만, 여기서는 React가 그린 글자 마디를 쪼개면 다음 렌더가 깨집니다.
 * 그래서 DOM은 그대로 두고 CSS 강조(Custom Highlight)로 그 글자만 투명하게 칠합니다.
 */
import type { Rect } from './renderer';

const NAME = 'black-hole-eaten';
const ATOMS = 'button,input,select,textarea,img,svg,canvas,video,.arrow-button,[data-atom]';

export interface Item {
  r: Rect;
  /** 글자 마디와 낱말의 시작·끝 */
  word?: { node: Text; from: number; to: number };
  element?: Element;
}

export class Eater {
  private readonly highlight = new Highlight();
  /** 이미 삼킨 낱말(마디마다 시작 자리) */
  private gone = new Map<Text, Set<number>>();
  private elements = new Set<Element>();
  count = 0;

  constructor() {
    CSS.highlights.set(NAME, this.highlight);
  }

  /** 지금 화면에 보이는 삼킬 거리. 좌표는 page 왼쪽 위가 기준입니다. */
  find(root: Element, page: Element, height: number): Item[] {
    const o = page.getBoundingClientRect();
    const rel = (r: DOMRect): Rect => ({
      x: r.left - o.left,
      y: r.top - o.top,
      w: r.width,
      h: r.height,
    });
    const items: Item[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => {
        if (!(node instanceof Element)) return NodeFilter.FILTER_ACCEPT;
        if (this.elements.has(node) || node.classList.contains('visually-hidden')) {
          return NodeFilter.FILTER_REJECT;
        }
        const r = rel(node.getBoundingClientRect());
        // 긴 화면이라, 보이지 않는 구역은 통째로 건너뜁니다.
        if (r.h > 0 && (r.y + r.h < -50 || r.y > height + 50)) return NodeFilter.FILTER_REJECT;
        if (!node.matches(ATOMS)) return NodeFilter.FILTER_SKIP;
        if (r.w > 0 && r.h > 0) items.push({ r, element: node });
        return NodeFilter.FILTER_REJECT;
      },
    });
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!(node instanceof Text)) continue;
      const gone = this.gone.get(node);
      for (const match of node.data.matchAll(/\S+/g)) {
        const from = match.index;
        const to = from + match[0].length;
        if (gone?.has(from)) continue;
        range.setStart(node, from);
        range.setEnd(node, to);
        const r = range.getBoundingClientRect();
        if (r.width > 0) items.push({ r: rel(r), word: { node, from, to } });
      }
    }
    return items;
  }

  hide(item: Item) {
    if (item.element) {
      item.element.setAttribute('data-eaten', '');
      this.elements.add(item.element);
    } else if (item.word) {
      const { node, from, to } = item.word;
      const range = document.createRange();
      range.setStart(node, from);
      range.setEnd(node, to);
      this.highlight.add(range);
      const gone = this.gone.get(node) ?? new Set<number>();
      gone.add(from);
      this.gone.set(node, gone);
    }
    this.count++;
  }

  restore() {
    this.highlight.clear();
    this.elements.forEach((element) => element.removeAttribute('data-eaten'));
    this.elements.clear();
    this.gone = new Map();
    this.count = 0;
  }
}
