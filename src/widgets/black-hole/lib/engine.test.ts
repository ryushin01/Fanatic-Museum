import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildDeflectionTable, TAPER1 } from '../model/physics';

import { createEngine, parseColor } from './engine';
import type { Engine } from './engine';

const al = buildDeflectionTable();

/** 엔진이 쓰는 요소들과, 그리기·굽히기 대신 부른 기록만 남기는 가짜를 만듭니다. */
function setup({ reduced = false, withLens = true } = {}) {
  const title = document.createElement('h1');
  title.textContent = 'Fanatic Museum.';
  const main = document.createElement('main');
  main.append(title);
  const host = document.createElement('div');
  host.setAttribute('data-black-hole', '');
  const parts = {
    host,
    multiply: document.createElement('canvas'),
    add: document.createElement('canvas'),
    shade: document.createElement('div'),
    handle: document.createElement('button'),
    hint: document.createElement('span'),
  };
  host.append(parts.shade, parts.multiply, parts.add, parts.handle, parts.hint);
  document.body.append(main, host);
  // jsdom은 배치를 하지 않으므로 제목 첫 줄과 본문의 상자를 정해 줍니다.
  Range.prototype.getClientRects = () => [new DOMRect(8, 225, 344, 50)] as unknown as DOMRectList;
  main.getBoundingClientRect = () => new DOMRect(0, 0, 1024, 768);
  const layers = { resize: vi.fn(), draw: vi.fn(), dispose: vi.fn() };
  const lens = { update: vi.fn(), clear: vi.fn(), slots: 6 };
  const engine = createEngine(parts, {
    reduced,
    layers,
    lens: withLens ? lens : null,
    al,
    roots: () => [main],
    anchor: () => title,
  });
  const step = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) window.__fmBlackHole!.step(1 / 60);
  };
  return { engine, parts, layers, lens, main, title, step, state: window.__fmBlackHole!.state };
}

let engine: Engine | undefined;

beforeEach(() => {
  // 시간이 스스로 흐르지 않게 하고 step()으로 넘깁니다.
  window.location.hash = '#bh-rec';
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  engine?.destroy();
  engine = undefined;
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('블랙홀 엔진', () => {
  it('켜면 제목 첫 줄 옆에 자라나고, 그리기와 굽히기를 부른다', () => {
    const t = setup({ reduced: true });
    engine = t.engine;
    expect(t.parts.host.dataset.on).toBeUndefined();
    t.engine.setOn(true);
    t.step(1);
    expect(t.parts.host.dataset.on).toBe('');
    expect(t.parts.host.dataset.gl).toBe('on');
    // 1024×768 화면의 배율은 768/115, 쉬는 자리는 글자 끝 + 아인슈타인 반지름 × 1.22
    const scale = 768 / 115;
    expect(t.state.s).toBeCloseTo(scale, 1);
    expect(t.state.x).toBeCloseTo(352 + 14.1421 * scale * 1.22, 0);
    expect(t.state.y).toBeCloseTo(250, 0);
    expect(t.layers.draw).toHaveBeenCalled();
    const [hole, targets] = t.lens.update.mock.lastCall!;
    expect(hole.s).toBeCloseTo(scale, 1);
    expect(targets).toEqual([t.main]);
    // 움직임 줄이기에서는 힌트가 0.8초에 나옵니다.
    expect(t.parts.hint.dataset.on).toBe('');
  });

  it('처음 켤 때 쓸려 들어오면 오른쪽 화면 밖에서 시작해 쉬는 자리에 닿는다', () => {
    const t = setup();
    engine = t.engine;
    t.engine.setOn(true, true);
    t.step(0.05);
    expect(t.state.x).toBeGreaterThan(900);
    t.step(4);
    expect(t.state.x).toBeCloseTo(352 + 14.1421 * (768 / 115) * 1.22, 0);
    // 힌트는 4.1초 뒤에 나옵니다.
    expect(t.parts.hint.dataset.on).toBeUndefined();
    t.step(0.2);
    expect(t.parts.hint.dataset.on).toBe('');
  });

  it('화살표 키로 옮기고 화면 밖으로는 나가지 않는다', () => {
    const t = setup({ reduced: true });
    engine = t.engine;
    t.engine.setOn(true);
    t.step(1);
    const x = t.state.x;
    t.parts.handle.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    expect(t.state.x).toBeCloseTo(x + 24);
    t.parts.handle.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, bubbles: true }),
    );
    expect(t.state.y).toBeCloseTo(250 - 96, 0);
    for (let i = 0; i < 5; i++)
      t.parts.handle.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, bubbles: true }),
      );
    expect(t.state.y).toBe(0);
    // 옮긴 뒤에는 힌트가 사라집니다.
    expect(t.parts.hint.dataset.on).toBeUndefined();
  });

  it('잡고 끌면 따라오고, 던지듯 놓으면 조금 더 미끄러진다', () => {
    const t = setup({ reduced: true });
    engine = t.engine;
    t.engine.setOn(true);
    t.step(1);
    const x = t.state.x;
    const fire = (type: string, clientX: number, clientY: number) =>
      t.parts.handle.dispatchEvent(
        new MouseEvent(type, { clientX, clientY, button: 0, bubbles: true }),
      );
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    fire('pointerdown', x, 250);
    expect(t.parts.handle.dataset.drag).toBe('');
    now += 16;
    fire('pointermove', x + 40, 300);
    expect(t.state.x).toBeCloseTo(x + 40);
    expect(t.state.y).toBeCloseTo(300, 0);
    now += 16;
    fire('pointerup', x + 40, 300);
    expect(t.parts.handle.dataset.drag).toBeUndefined();
    t.step(0.5);
    expect(t.state.x).toBeGreaterThan(x + 41);
  });

  it('멈췄다가 놓으면 그 자리에 있다', () => {
    const t = setup({ reduced: true });
    engine = t.engine;
    t.engine.setOn(true);
    t.step(1);
    const x = t.state.x;
    const fire = (type: string, clientX: number) =>
      t.parts.handle.dispatchEvent(new MouseEvent(type, { clientX, clientY: 250, button: 0 }));
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    fire('pointerdown', x);
    now += 16;
    fire('pointermove', x + 40);
    now += 200;
    fire('pointerup', x + 40);
    t.step(0.5);
    expect(t.state.x).toBeCloseTo(x + 40);
  });

  it('끄면 줄어들다 사라지고 필터를 뗀다', () => {
    const t = setup({ reduced: true });
    engine = t.engine;
    t.engine.setOn(true);
    t.step(1);
    t.engine.setOn(false);
    t.step(2);
    expect(t.state.s).toBe(0);
    expect(t.parts.host.dataset.on).toBe('off');
    expect(t.lens.clear).toHaveBeenCalled();
    // 다시 켜면 쉬는 자리에서 다시 자랍니다.
    t.engine.setOn(true);
    t.step(1);
    expect(t.parts.host.dataset.on).toBe('');
  });

  it('굽히며 움직일 때 프레임이 너무 느리면, 움직이는 동안은 굽히지 않고 멈추면 다시 굽힌다', () => {
    const t = setup({ reduced: true });
    engine = t.engine;
    t.engine.setOn(true);
    t.step(1);
    expect(t.state.lite).toBe(false);
    // 옮길 때마다 프레임이 0.3초씩 걸리는 기기
    for (let i = 0; i < 4; i++) {
      t.parts.handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      window.__fmBlackHole!.step(0.05, 0.3);
    }
    expect(t.state.lite).toBe(true);
    t.lens.update.mockClear();
    t.parts.handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    window.__fmBlackHole!.step(0.05, 0.3);
    expect(t.lens.clear).toHaveBeenCalled();
    expect(t.lens.update).not.toHaveBeenCalled();
    // 멈추고 0.12초가 지나면 다시 굽힙니다.
    t.step(0.3);
    expect(t.lens.update).toHaveBeenCalled();
    expect(t.lens.update.mock.lastCall![1]).toEqual([t.main]);
  });

  it('빠른 기기에서는 움직이는 동안에도 계속 굽힌다', () => {
    const t = setup({ reduced: true });
    engine = t.engine;
    t.engine.setOn(true);
    t.step(1);
    for (let i = 0; i < 6; i++) {
      t.parts.handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      window.__fmBlackHole!.step(1 / 60, 1 / 60);
    }
    expect(t.state.lite).toBe(false);
    expect(t.lens.clear).not.toHaveBeenCalled();
  });

  it('WebGL이 없으면 CSS 그림자로 대신한다', () => {
    const title = document.createElement('h1');
    title.textContent = '제목';
    const host = document.createElement('div');
    const shade = document.createElement('div');
    document.body.append(title, host);
    Range.prototype.getClientRects = () => [new DOMRect(8, 225, 344, 50)] as unknown as DOMRectList;
    engine = createEngine(
      {
        host,
        shade,
        multiply: document.createElement('canvas'),
        add: document.createElement('canvas'),
        handle: document.createElement('button'),
        hint: document.createElement('span'),
      },
      { reduced: true, layers: null, lens: null, al, roots: () => [], anchor: () => title },
    );
    engine.setOn(true);
    for (let i = 0; i < 60; i++) window.__fmBlackHole!.step(1 / 60);
    expect(host.dataset.gl).toBe('off');
    expect(shade.style.width).not.toBe('');
    expect(shade.style.getPropertyValue('--core')).toBe('36.74%');
  });

  describe('렌즈 안에서 누르기', () => {
    function press(target: Element, clientX: number, clientY: number) {
      const init = { clientX, clientY, button: 0, bubbles: true, cancelable: true };
      const down = new MouseEvent('pointerdown', init);
      const click = new MouseEvent('click', init);
      target.dispatchEvent(down);
      target.dispatchEvent(click);
      return { down, click };
    }

    it('굽어 보이는 링크를 누르면 실제 자리가 달라도 그 링크가 눌린다', () => {
      const t = setup({ reduced: true });
      engine = t.engine;
      t.engine.setOn(true);
      t.step(1);
      const link = document.createElement('a');
      link.href = '#seen';
      const other = document.createElement('p');
      t.main.append(link, other);
      const seen = vi.fn((e: Event) => e.preventDefault());
      link.addEventListener('click', seen);
      const wrong = vi.fn();
      other.addEventListener('click', wrong);
      // 빛이 온 곳에는 링크가 있고, 누른 자리에는 다른 문단이 있습니다.
      document.elementsFromPoint = () => [link];
      const at = t.state.x + 20 * t.state.s;
      const { down } = press(other, at, t.state.y);
      expect(down.defaultPrevented).toBe(true);
      expect(seen).toHaveBeenCalledTimes(1);
      expect(wrong).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(link);
    });

    it('글자끼리면 가로채지 않는다(글자 선택이 그대로 됨)', () => {
      const t = setup({ reduced: true });
      engine = t.engine;
      t.engine.setOn(true);
      t.step(1);
      const a = document.createElement('p');
      const b = document.createElement('p');
      t.main.append(a, b);
      document.elementsFromPoint = () => [b];
      const { down, click } = press(a, t.state.x + 20 * t.state.s, t.state.y);
      expect(down.defaultPrevented).toBe(false);
      expect(click.defaultPrevented).toBe(false);
    });

    it('페이지가 보이지 않는 안쪽과 렌즈 밖', () => {
      const t = setup({ reduced: true });
      engine = t.engine;
      t.engine.setOn(true);
      t.step(1);
      const link = document.createElement('a');
      link.href = '#x';
      t.main.append(link);
      const clicked = vi.fn((e: Event) => e.preventDefault());
      link.addEventListener('click', clicked);
      document.elementsFromPoint = () => [link];
      // 안쪽(바탕색으로 덮인 곳)을 누르면 아무것도 눌리지 않습니다.
      const inner = press(link, t.state.x + 6 * t.state.s, t.state.y);
      expect(inner.down.defaultPrevented).toBe(true);
      expect(clicked).not.toHaveBeenCalled();
      // 렌즈 밖은 그대로 눌립니다.
      const outside = press(link, t.state.x + (TAPER1 + 2) * t.state.s, t.state.y);
      expect(outside.down.defaultPrevented).toBe(false);
      expect(clicked).toHaveBeenCalledTimes(1);
    });
  });
});

describe('parseColor', () => {
  it('계산된 색을 0~1 값으로 바꾸고, 투명하면 null이다', () => {
    expect(parseColor('rgb(255, 255, 255)')).toEqual([1, 1, 1]);
    expect(parseColor('rgb(0 0 0)')).toEqual([0, 0, 0]);
    expect(parseColor('rgba(10, 11, 22, 0.5)')![2]).toBeCloseTo(22 / 255);
    expect(parseColor('rgba(0, 0, 0, 0)')).toBeNull();
    expect(parseColor('transparent')).toBeNull();
  });
});
