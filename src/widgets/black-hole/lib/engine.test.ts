import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildDeflectionTable } from '../model/physics';

import { createEngine } from './engine';
import type { Engine } from './engine';

/*
 * jsdom에는 WebGL도 화면 배치도 없습니다. 부르는 대로 답하는 가짜 WebGL과 정해진 네모로,
 * 본체가 사이트를 어떻게 옮기고 되돌리는지를 봅니다. 그림 자체는 E2E와 픽셀 대조가 봅니다.
 */
interface Hole {
  x: number;
  y: number;
  s: number;
  ret: number;
  step(dt: number): void;
}

const al = buildDeflectionTable();
const tables = { al, tab: new Float32Array(512 * 256) };

function fakeGL(canvas: HTMLCanvasElement) {
  const calls: string[] = [];
  const gl = new Proxy(
    {},
    {
      get(_, name) {
        if (name === 'canvas') return canvas;
        if (typeof name !== 'string') return undefined;
        // 상수는 이름마다 다른 수로 답합니다.
        if (name === name.toUpperCase()) return name.length;
        return (...args: unknown[]) => {
          calls.push(name);
          if (name === 'getProgramParameter') return 1;
          if (name === 'getParameter') return 4096;
          if (name === 'getActiveUniform') return { name: `u${String(args[1])}` };
          if (name === 'getExtension') return null;
          return {};
        };
      },
    },
  );
  return { gl, calls };
}

const rect = (x: number, y: number, width: number, height: number) =>
  new DOMRect(x, y, width, height);

let site: HTMLElement;
let slot: HTMLElement;
let hint: HTMLElement;
let handle: HTMLElement;
let engine: Engine;
let calls: string[];
const events = { onEaten: vi.fn(), onHungry: vi.fn(), onGone: vi.fn(), onLost: vi.fn() };

const hole = (): Hole => {
  const value: unknown = Reflect.get(window, '__eh');
  if (!isHole(value)) throw new Error('블랙홀이 없습니다');
  return value;
};
function isHole(value: unknown): value is Hole {
  return typeof value === 'object' && value !== null && 'step' in value;
}

function pass(seconds: number) {
  for (let i = 0; i < seconds * 30; i++) hole().step(1 / 30);
  paint();
}
/** 브라우저가 "화면이 바뀌었다"고 알리는 것을 흉내 냅니다. */
function paint() {
  document.querySelector<HTMLCanvasElement>('canvas')?.onpaint?.();
}

function pointer(type: string, x: number, y: number, target: Element) {
  target.dispatchEvent(
    new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0 }),
  );
}

beforeEach(() => {
  location.hash = '#rec';
  Object.values(events).forEach((fn) => fn.mockReset());
  // 화면 배치: 낱말은 제목 줄에, 나머지 요소는 본문에 있는 것으로 답합니다.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return this.tagName === 'IMG' ? rect(600, 400, 40, 40) : rect(0, 0, 0, 0);
  });
  Object.assign(Range.prototype, {
    getBoundingClientRect(this: Range) {
      return rect(100 + this.startOffset * 20, 100, (this.endOffset - this.startOffset) * 20, 40);
    },
    getClientRects: () => [rect(100, 100, 300, 40)],
  });
  vi.stubGlobal('Highlight', class extends Set {});
  vi.stubGlobal('CSS', { highlights: new Map() });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('DOMMatrix', class {});
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} }));
  window.scrollTo = vi.fn();
  Element.prototype.scrollTo = vi.fn();
  Object.assign(Element.prototype, {
    moveBefore(this: Element, node: Node) {
      this.append(node);
    },
    setPointerCapture() {},
  });
  document.elementFromPoint = () => null;
  // 가짜 WebGL은 진짜 타입이 아니라, 타입을 거치지 않고 자리에 끼웁니다.
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value(this: HTMLCanvasElement) {
      const fake = fakeGL(this);
      calls = fake.calls;
      return fake.gl;
    },
  });
  Object.defineProperty(document.documentElement, 'clientWidth', {
    value: 1000,
    configurable: true,
  });

  document.body.innerHTML = `
    <div id="slot"><div id="site"><main><header><h1><span>파나틱 뮤지엄</span></h1><p>한 사람의 대장정</p></header>
    <img alt=""></main></div></div><div id="hint"></div><button id="handle"></button>`;
  const get = (id: string) => document.getElementById(id)!;
  [slot, site, hint, handle] = [get('slot'), get('site'), get('hint'), get('handle')];
  engine = createEngine(
    { slot, site, hint, handle },
    { reduced: false, gentle: false, labStyles: {}, ...events },
    tables,
    { quad: '', lens: '', emission: '', strandVertex: '', strand: '' },
  )!;
});

afterEach(() => {
  engine.destroy();
  location.hash = '';
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete window.EHSound;
  document.body.replaceChildren();
});

describe('블랙홀 본체', () => {
  it('켜면 사이트를 캔버스 안으로 옮기고, 끄면 원래 자리와 구조로 돌려놓는다', () => {
    const before = slot.outerHTML;
    engine.setOn(true);
    const canvas = document.querySelector('canvas')!;
    expect(canvas).toHaveAttribute('content', 'drawable');
    expect(canvas.contains(site)).toBe(true);
    expect(document.documentElement.dataset.blackHole).toBe('on');
    paint();
    pass(6);
    expect(calls).toContain('texElementSubImage2D');
    engine.setOn(false);
    pass(4);
    expect(slot.outerHTML).toBe(before);
    expect(document.querySelector('canvas')).toBeNull();
    expect(events.onGone).toHaveBeenCalledTimes(1);
  });

  it('첫 등장에서 제목의 마지막 낱말을 삼켰다가 돌려주고 제목 옆에서 쉰다', () => {
    engine.setOn(true);
    paint();
    pass(1.5);
    expect(events.onEaten).toHaveBeenLastCalledWith(true);
    expect([...CSS.highlights.values()][0]?.size).toBe(1);
    pass(4);
    expect(events.onEaten).toHaveBeenLastCalledWith(false);
    expect([...CSS.highlights.values()][0]?.size).toBe(0);
    // 제목 첫 줄의 오른쪽 끝(400)에서 아인슈타인 반지름의 1.22배
    expect(hole().x).toBeCloseTo(400 + 14.1421 * 6.7823 * 1.22, 0);
    expect(hint).toHaveAttribute('data-on');
  });

  it('잡아끌면 따라오고, 던지면 미끄러지다 멈춘다', () => {
    engine.setOn(true);
    paint();
    pass(6);
    const canvas = document.querySelector('canvas')!;
    const { x, y } = hole();
    pointer('pointermove', x, y, canvas);
    expect(document.documentElement.dataset.holeCursor).toBe('grab');
    pointer('pointerdown', x, y, canvas);
    pointer('pointermove', x - 100, y + 60, canvas);
    expect(hole().x).toBeCloseTo(x - 100);
    expect(hint).not.toHaveAttribute('data-on');
    pointer('pointerup', x - 100, y + 60, canvas);
    pass(0.2);
    expect(hole().x).toBeLessThan(x - 100);
    pass(3);
    const rest = hole().x;
    pass(1);
    expect(hole().x).toBeCloseTo(rest, 1);
    expect(document.querySelector<HTMLInputElement>('input[type=checkbox]')).toBeChecked();
  });

  it('손잡이에서 화살표 키로 옮기고, 화면 밖으로는 나가지 않는다', () => {
    engine.setOn(true);
    pass(6);
    const { x } = hole();
    const press = (key: string, shiftKey = false) =>
      handle.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true }));
    press('ArrowLeft');
    expect(hole().x).toBeCloseTo(x - 24);
    for (let i = 0; i < 20; i++) press('ArrowLeft', true);
    expect(hole().x).toBe(0);
  });

  it('배고프면 닿은 낱말과 그림을 삼키고, 되돌리면 모두 돌려준다', () => {
    engine.setOn(true);
    paint();
    pass(6);
    const img = document.querySelector('img')!;
    engine.setHungry(true);
    // 아무 키나 누르면 떠다니기가 멈춰, 둔 자리에 그대로 있습니다.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }));
    hole().x = 620;
    hole().y = 420;
    hole().step(1 / 30);
    expect(img).toHaveAttribute('data-eaten');
    hole().x = 120;
    hole().y = 120;
    hole().step(1 / 30);
    expect([...CSS.highlights.values()][0]!.size).toBeGreaterThan(0);
    engine.giveBack();
    expect(events.onHungry).toHaveBeenLastCalledWith(false);
    pass(5);
    expect(img).not.toHaveAttribute('data-eaten');
    expect([...CSS.highlights.values()][0]!.size).toBe(0);
  });

  it('고쳐 쓴 제목과 소개는 끄면 원래 글과 마디로 돌아온다', () => {
    const title = document.querySelector('h1')!;
    const text = title.firstElementChild!.firstChild!;
    engine.setOn(true);
    pass(6);
    expect(title).toHaveAttribute('contenteditable', 'plaintext-only');
    title.textContent = '내 박물관';
    title.dispatchEvent(new InputEvent('input', { bubbles: true }));
    const lede = title.nextElementSibling!;
    lede.textContent = '고친 소개';
    lede.dispatchEvent(new InputEvent('input', { bubbles: true }));
    engine.setOn(false);
    pass(3);
    expect(title).not.toHaveAttribute('contenteditable');
    expect(title.firstElementChild!.firstChild).toBe(text);
    expect(title).toHaveTextContent('파나틱 뮤지엄');
    expect(lede).toHaveTextContent('한 사람의 대장정');
    expect(lede).not.toHaveAttribute('contenteditable');
  });

  it('화면을 옮기면 해 보기 묶음을 새 화면의 제목 아래에 다시 끼운다', () => {
    engine.setOn(true);
    pass(6);
    document.querySelector('main')!.innerHTML = '<section><h1>작가</h1></section>';
    engine.relocate();
    expect(document.querySelectorAll('[data-black-hole=lab]')).toHaveLength(1);
    expect(document.querySelector('section')!.nextElementSibling).toHaveAttribute(
      'data-black-hole',
      'lab',
    );
  });

  it('낱말을 넣으면 그려진 뒤에 삼키고 소리를 낸다', () => {
    const sound = {
      enabled: true,
      enable: vi.fn(),
      disable: vi.fn(),
      grab: vi.fn(),
      release: vi.fn(),
      swallow: vi.fn(),
      feed: vi.fn(),
      giveBack: vi.fn(),
      update: vi.fn(),
    };
    window.EHSound = sound;
    engine.setOn(true);
    paint();
    pass(6);
    const input = document.querySelector<HTMLInputElement>('input[type=text]')!;
    input.value = '아스라다';
    input.form!.requestSubmit();
    expect(sound.feed).not.toHaveBeenCalled();
    paint();
    expect(sound.feed).toHaveBeenCalledTimes(1);
    expect(sound.update.mock.lastCall?.[0].gravity).toBeCloseTo(1);
    engine.setMass(100);
    pass(0.1);
    expect(hole().s).toBeGreaterThan(11);
  });

  it.each([
    ['그래픽 맥락을 잃으면', () => document.querySelector('canvas')!, 'webglcontextlost'],
    ['인쇄하면', () => window, 'beforeprint'],
  ])('%s 바로 사이트를 돌려놓고 알린다', (_, target, type) => {
    engine.setOn(true);
    pass(1);
    target().dispatchEvent(new Event(type));
    expect(slot.contains(site)).toBe(true);
    expect(events.onLost).toHaveBeenCalled();
  });
});
