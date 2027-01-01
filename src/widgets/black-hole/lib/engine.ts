/*
 * 블랙홀의 본체. 레퍼런스("Event Horizon")의 상태·누르기·첫 등장·프레임 흐름을 값 그대로 옮겼습니다.
 * 더한 것: 긴 화면의 스크롤, 화면 이동(라우터), 끄면 사이트를 제자리로 돌려놓기, 키보드로 옮기기.
 */
import './html-in-canvas';
import {
  along,
  DEFAULT_MASS,
  grabRadius,
  keyStep,
  massToScale,
  openingPath,
  Pace,
} from '../model/motion';
import type { PathPoint } from '../model/motion';
import { sourceOf, THE } from '../model/physics';
import type { LightTables } from '../model/physics';

import { Eater } from './eater';
import type { Item } from './eater';
import { createLab } from './lab';
import type { Lab, LabClasses } from './lab';
import { createRenderer, SWALLOW } from './renderer';
import type { Rect } from './renderer';
import type { Shaders } from './shaders';
import { createStage } from './stage';
import { Strands } from './strands';

/** 레퍼런스의 소리 모듈(EHSound) */
export interface HoleSound {
  enabled: boolean;
  enable(): void;
  disable(): void;
  grab(): void;
  release(): void;
  swallow(size: number): void;
  feed(): void;
  giveBack(): void;
  update(state: {
    speed: number;
    mass: number;
    gravity: number;
    x: number;
    eating: number;
    returning: boolean;
  }): void;
}

declare global {
  interface Window {
    EHSound?: HoleSound;
    /** 시험용: 주소에 #rec가 있으면 손으로 시간을 넘깁니다(레퍼런스의 도구). */
    __eh?: unknown;
  }
}

export interface EngineParts {
  slot: HTMLElement;
  site: HTMLElement;
  hint: HTMLElement;
  handle: HTMLElement;
}

export interface EngineOptions {
  reduced: boolean;
  labStyles: LabClasses;
  /** 스스로 켜질 때는 그래픽 카드가 없는 컴퓨터를 거릅니다. */
  gentle: boolean;
  /** 삼킨 것이 있는지(되돌리기 단추) */
  onEaten(any: boolean): void;
  onHungry(on: boolean): void;
  /** 블랙홀이 다 사라져 사이트가 제자리로 돌아온 뒤 */
  onGone(): void;
  /** 그래픽 맥락을 잃었거나 인쇄함 */
  onLost(): void;
}

export interface Engine {
  setOn(on: boolean): void;
  setMass(mass: number): void;
  setHungry(on: boolean): void;
  giveBack(): void;
  /** 화면을 옮긴 뒤: 삼킨 것을 비우고 새 화면의 제목에 다시 붙습니다. */
  relocate(): void;
  destroy(): void;
}

function parseColor(color: string): [number, number, number] {
  const [r = 255, g = 255, b = 255] = (color.match(/[\d.]+/g) ?? []).map(Number);
  return [r / 255, g / 255, b / 255];
}

export function createEngine(
  parts: EngineParts,
  options: EngineOptions,
  tables: LightTables,
  shaders: Shaders,
): Engine | null {
  const { slot, site, hint, handle } = parts;
  const root = document.documentElement;
  const stage = createStage(
    slot,
    site,
    () => {
      items = null;
      // 첫 등장은 화면에 자리를 맞춘 것이라, 스크롤하면 끝냅니다.
      if (Math.abs(window.scrollY - intro.scroll) > 4) stopIntro();
    },
    () => resize(),
  );
  const { canvas, page } = stage;
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
    premultipliedAlpha: true,
    failIfMajorPerformanceCaveat: options.gentle,
  });
  if (!gl) return null;

  let paper: [number, number, number] = [1, 1, 1];
  const readPaper = () => {
    paper = parseColor(getComputedStyle(document.body).backgroundColor);
  };
  const renderer = createRenderer(gl, tables, shaders, () => paper);
  const strands = new Strands();
  const eater = new Eater();
  const pace = new Pace();
  let sound: HoleSound | undefined;

  const S = {
    x: 0,
    y: 0,
    s: 0,
    base: massToScale(DEFAULT_MASS),
    g: 0,
    gT: 0,
    bonus: 0,
    bonusT: 0,
    W: 0,
    H: 0,
    t: 0,
    drag: false,
    touched: false,
    vx: 0,
    vy: 0,
    ret: -1,
    retEnd: 0,
    hungry: false,
    flare: 0,
    flareT: 0,
    speed: 0,
    manual: /\brec\b/.test(location.hash),
  };
  let mounted = false;
  let opened = false;
  let items: Item[] | null = null;
  let afterPaint: (() => void)[] = [];
  let controller = new AbortController();

  canvas.onpaint = () => {
    if (!S.W) return;
    if (renderer.upload(page)) finishAll();
    const jobs = afterPaint;
    afterPaint = [];
    jobs.forEach((job) => job());
  };
  /** 사라지는 모션 없이 바로 사이트를 돌려놓고 끕니다(그래픽 맥락을 잃음, 인쇄). */
  function quit() {
    if (mounted) leave();
    options.onLost();
  }
  canvas.addEventListener('webglcontextlost', quit);

  // ---- 삼키기와 돌려주기
  function tear(box: Rect, slow: boolean) {
    if (!renderer.ready) return;
    const r = { x: box.x - 2, y: box.y - box.h * 0.1, w: box.w + 4, h: box.h * 1.2 };
    if (renderer.snapshot(r, S.W, window.scrollY)) strands.add(r, S, S.t, slow, window.scrollY);
  }

  function swallow(item: Item, slow = false) {
    tear(item.r, slow);
    eater.hide(item);
    const area = item.r.w * item.r.h;
    S.flareT = Math.min(1.6, S.flareT + 0.35 + area / 60000);
    if (!intro.eat) {
      if (slow) sound?.feed();
      else sound?.swallow(Math.min(1, area / 40000));
    }
    S.bonusT = Math.min(0.55, S.bonusT + Math.min(0.03, area / 400000));
    options.onEaten(true);
  }

  /** 배고플 때, 블랙홀에 닿은 것을 삼킵니다. */
  function graze() {
    const main = site.querySelector('main');
    if (!S.hungry || S.s < 1 || S.ret !== -1 || !renderer.ready || !main) return;
    items ??= eater.find(main, page, S.H);
    const R = S.s * SWALLOW;
    const hit = items.filter(({ r }) => {
      const cx = Math.max(r.x, Math.min(S.x, r.x + r.w));
      const cy = Math.max(r.y, Math.min(S.y, r.y + r.h));
      return (cx - S.x) ** 2 + (cy - S.y) ** 2 < R * R;
    });
    if (!hit.length) return;
    // 한꺼번에 닿으면 문장의 뒤쪽 낱말부터 삼킵니다(소리의 차례가 됩니다).
    hit.sort((a, b) => (b.word?.from ?? 0) - (a.word?.from ?? 0));
    hit.forEach((item) => swallow(item));
    items = null;
    lab?.tick('eat');
  }

  function restore() {
    eater.restore();
    options.onEaten(false);
    items = null;
  }

  function finishAll() {
    restore();
    strands.clear();
    S.ret = -1;
    S.bonusT = 0;
  }

  function giveBack() {
    if (!eater.count || S.ret >= 0) return;
    S.ret = S.t;
    S.bonusT = 0;
    S.hungry = false;
    options.onHungry(false);
    S.flareT = 1.2;
    sound?.giveBack();
    S.retEnd = S.t + strands.longest() * 0.9 + 0.55;
  }

  // ---- 제목·소개 고쳐 쓰기와 해 보기 묶음
  let lab: Lab | null = null;
  let title: HTMLElement | null = null;
  /** 고쳐 쓸 수 있는 글과 고치기 전의 모습. React가 그린 마디를 그대로 되돌리려고 적어 둡니다. */
  let editable: {
    element: HTMLElement;
    children: [Element, Node[]][];
    texts: [Text, string][];
    edited: boolean;
  }[] = [];

  function remember(element: HTMLElement) {
    const children: [Element, Node[]][] = [];
    const texts: [Text, string][] = [];
    const walk = (parent: Element) => {
      children.push([parent, [...parent.childNodes]]);
      parent.childNodes.forEach((node) => {
        if (node instanceof Element) walk(node);
        else if (node instanceof Text) texts.push([node, node.data]);
      });
    };
    walk(element);
    return { element, children, texts, edited: false };
  }

  function decorate() {
    title = site.querySelector<HTMLElement>('main h1');
    if (!title) return;
    const lede = title.nextElementSibling;
    editable = [title, ...(lede instanceof HTMLParagraphElement ? [lede] : [])].map(remember);
    editable.forEach(({ element }) => {
      element.setAttribute('contenteditable', 'plaintext-only');
      element.setAttribute('spellcheck', 'false');
    });
    lab = createLab(options.labStyles, feed);
    title.parentElement?.after(lab.root);
  }

  function undecorate() {
    lab?.root.remove();
    lab = null;
    editable.forEach(({ element, children, texts, edited }) => {
      element.removeAttribute('contenteditable');
      element.removeAttribute('spellcheck');
      if (!edited) return;
      children.forEach(([parent, nodes]) => parent.replaceChildren(...nodes));
      texts.forEach(([text, data]) => {
        text.data = data;
      });
    });
    title = null;
    editable = [];
  }

  function feed(word: HTMLElement) {
    lab?.tick('feed');
    if (S.gT <= 0 || S.ret >= 0) return;
    // 낱말이 화면에 그려진 뒤라야 그 그림을 떠낼 수 있습니다.
    afterPaint.push(() => {
      if (!word.isConnected) return;
      const o = page.getBoundingClientRect();
      const r = word.getBoundingClientRect();
      swallow(
        { element: word, r: { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height } },
        true,
      );
    });
  }

  // ---- 누르기: 보이는 것이 눌리게, 실제 페이지를 포인터 밑으로 밀어 맞춥니다.
  let tx = 0;
  let ty = 0;
  let px = -1e4;
  let py = -1e4;
  let grabX = 0;
  let grabY = 0;
  let lastMove = 0;
  let moved = 0;
  let flip = false;
  let userDown = false;
  let redo: HTMLElement | null = null;

  function setGeometry(x: number, y: number) {
    if (Math.abs(x - tx) < 0.2 && Math.abs(y - ty) < 0.2) return;
    tx = x;
    ty = y;
    canvas.updateElementGeometry?.(page, { canvasTransform: new DOMMatrix([1, 0, 0, 1, x, y]) });
    // 크롬은 누른 자리 찾기 결과를 기억해 두고 위 호출로는 지우지 않습니다. 캔버스 밖 요소를 건드리면 지워집니다.
    flip = !flip;
    hint.setAttribute('data-g', flip ? '1' : '0');
  }

  function aim(x: number, y: number) {
    const from = sourceOf(tables.al, S, x, y);
    if (from) setGeometry(x - from[0], y - from[1]);
  }

  const overHole = (x: number, y: number) =>
    S.s > 1 && Math.hypot(x - S.x, y - S.y) < grabRadius(S.s);
  const inStage = (target: EventTarget | null) => target instanceof Node && canvas.contains(target);

  function clampHole() {
    S.x = Math.max(0, Math.min(S.W, S.x));
    S.y = Math.max(0, Math.min(S.H, S.y));
  }

  function count(distance: number) {
    moved += distance;
    if (moved > 50) lab?.tick('drag');
  }

  function touch() {
    S.touched = true;
    hint.removeAttribute('data-on');
  }

  function onPointerMove(event: PointerEvent) {
    px = event.clientX;
    py = event.clientY;
    if (S.drag) {
      const nx = px - grabX;
      const ny = py - grabY;
      const now = performance.now();
      const dt = Math.max(1, now - lastMove);
      S.vx = 0.6 * S.vx + ((0.4 * (nx - S.x)) / dt) * 1000;
      S.vy = 0.6 * S.vy + ((0.4 * (ny - S.y)) / dt) * 1000;
      lastMove = now;
      const distance = Math.hypot(nx - S.x, ny - S.y);
      S.x = nx;
      S.y = ny;
      clampHole();
      count(distance);
      event.preventDefault();
      return;
    }
    if (!inStage(event.target)) {
      delete root.dataset.holeCursor;
      return;
    }
    aim(px, py);
    if (overHole(px, py)) root.dataset.holeCursor = 'grab';
    else delete root.dataset.holeCursor;
  }

  function onPointerDown(event: PointerEvent) {
    userDown = true;
    stopIntro();
    if (!inStage(event.target)) return;
    const { clientX: x, clientY: y } = event;
    if (event.button === 0 && overHole(x, y)) {
      S.drag = true;
      touch();
      grabX = x - S.x;
      grabY = y - S.y;
      S.vx = S.vy = 0;
      lastMove = performance.now();
      sound?.grab();
      root.dataset.holeCursor = 'grabbing';
      canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    aim(x, y);
    // 포인터가 움직이지 않고 바로 눌리면(탭, 아주 빠른 클릭) 페이지를 밀기 전에 자리가 정해집니다.
    // 보이는 것과 다른 것이 잡혔으면 눌림을 직접 옮겨 줍니다.
    const seen = event.isTrusted ? document.elementFromPoint(x, y) : null;
    redo = null;
    if (!(seen instanceof HTMLElement) || seen === event.target || !page.contains(seen)) return;
    redo = seen;
    event.preventDefault();
    event.stopPropagation();
    const field = seen.closest<HTMLElement>('input,button,a,[contenteditable]');
    if (field) {
      field.focus({ preventScroll: true });
      const caret = field.isContentEditable ? document.caretPositionFromPoint(x, y) : null;
      if (caret) getSelection()?.collapse(caret.offsetNode, caret.offset);
    } else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  function onClick(event: MouseEvent) {
    if (!redo || !event.isTrusted) return;
    const target = redo;
    redo = null;
    event.preventDefault();
    event.stopPropagation();
    if (document.elementFromPoint(event.clientX, event.clientY) === target) target.click();
  }

  function endDrag() {
    if (!S.drag) return;
    S.drag = false;
    sound?.release();
    root.dataset.holeCursor = 'grab';
    // 멈춰 있다 놓으면 미끄러지지 않습니다.
    if (performance.now() - lastMove > 90) S.vx = S.vy = 0;
  }

  function onHandleKey(event: KeyboardEvent) {
    const step = keyStep(event.key, event.shiftKey);
    if (!step) return;
    event.preventDefault();
    touch();
    S.vx = S.vy = 0;
    S.x += step[0];
    S.y += step[1];
    clampHole();
    count(Math.hypot(...step));
  }

  function listen() {
    controller = new AbortController();
    const { signal } = controller;
    const early = { capture: true, signal };
    window.addEventListener('pointermove', onPointerMove, early);
    window.addEventListener('pointerdown', onPointerDown, early);
    window.addEventListener('click', onClick, early);
    window.addEventListener('pointerup', endDrag, early);
    window.addEventListener('pointercancel', endDrag, early);
    window.addEventListener('keydown', () => stopIntro(), early);
    handle.addEventListener('keydown', onHandleKey, { signal });
    // 터치 화면이 달린 컴퓨터: 블랙홀을 잡았을 때만 화면 스크롤을 막습니다.
    canvas.addEventListener(
      'touchstart',
      (event) => {
        const finger = event.touches[0];
        if (finger && overHole(finger.clientX, finger.clientY)) event.preventDefault();
      },
      { passive: false, signal },
    );
    document.addEventListener(
      'selectionchange',
      () => {
        const selection = getSelection();
        if (!userDown || !selection || selection.isCollapsed || S.s <= 1) return;
        if (String(selection).length > 2) lab?.tick('select');
      },
      { signal },
    );
    page.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Enter' && event.target === title) event.preventDefault();
      },
      { signal },
    );
    page.addEventListener(
      'input',
      (event) => {
        items = null;
        const target = editable.find(({ element }) => element === event.target);
        if (!target) return;
        target.edited = true;
        if (target.element === title) lab?.tick('type');
      },
      { signal },
    );
    // 테마가 바뀌면 바탕색을 다시 읽습니다.
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readPaper, { signal });
    // 인쇄는 캔버스가 아니라 원래 화면으로 합니다.
    window.addEventListener('beforeprint', quit, { signal });
  }
  const themeWatcher = new MutationObserver(readPaper);

  // ---- 크기
  function resize() {
    const { width, height } = stage.size();
    S.W = width;
    S.H = height;
    page.style.width = `${width}px`;
    page.style.height = `${height}px`;
    canvas.style.width = `${width}px`;
    const dpr = Math.min(devicePixelRatio || 1, 2) * pace.quality;
    const w = Math.max(1, Math.round(width * dpr));
    const h = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    clampHole();
    items = null;
    canvas.requestPaint?.();
  }

  // ---- 첫 등장
  const intro: {
    on: boolean;
    t0: number;
    x0: number;
    y0: number;
    eat: boolean;
    stage: number;
    path: PathPoint[];
    word: Item | null;
    scroll: number;
  } = { on: false, t0: 0, x0: 0, y0: 0, eat: false, stage: 4, path: [], word: null, scroll: 0 };
  let hintAt = 0;

  function stopIntro() {
    if (!intro.on) return;
    intro.on = false;
    intro.eat = false;
    if (intro.stage < 3) {
      S.x = intro.x0;
      S.y = intro.y0;
      if (eater.count) giveBack();
    }
    intro.stage = 4;
  }

  /** 제목 첫 줄과 그 줄의 마지막 낱말. 제목이 없거나 화면 밖이면 null */
  function firstLine() {
    if (!title) return null;
    const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT, (node) =>
      node instanceof Text && node.data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP,
    );
    const node = walker.nextNode();
    if (!(node instanceof Text)) return null;
    const range = document.createRange();
    range.selectNodeContents(node);
    const line = range.getClientRects()[0];
    if (!line || line.bottom < 0 || line.top > S.H) return null;
    let found: { box: DOMRect; item: Item } | null = null;
    for (const match of node.data.matchAll(/\S+/g)) {
      const from = match.index;
      const to = from + match[0].length;
      range.setStart(node, from);
      range.setEnd(node, to);
      const box = range.getBoundingClientRect();
      // 둘째 줄로 넘어간 낱말은 빼고, 첫 줄의 마지막 낱말을 고릅니다.
      if (box.top > line.top + line.height / 2) break;
      found = {
        box,
        item: {
          word: { node, from, to },
          r: { x: box.left, y: box.top, w: box.width, h: box.height },
        },
      };
    }
    return { line, word: found };
  }

  function begin() {
    const R = THE * S.base;
    const first = firstLine();
    // 제목 첫 줄 옆, 읽을 것을 가리지 않는 자리에서 쉽니다.
    intro.x0 = first
      ? Math.min(S.W - 60, first.line.right + R * 1.22)
      : Math.max(60, S.W - R * 1.22);
    intro.y0 = first ? first.line.top + first.line.height * 0.5 : S.H * 0.38;
    S.x = intro.x0;
    S.y = intro.y0;
    S.g = 0;
    S.vx = S.vy = 0;
    intro.on = true;
    intro.t0 = S.t;
    intro.stage = 3;
    intro.scroll = window.scrollY;
    hintAt = options.reduced ? 0.8 : 4.1;
    if (first?.word && !options.reduced) {
      intro.word = first.word.item;
      intro.path = openingPath(first.word.box, { x: intro.x0, y: intro.y0 }, S.W, S.H, R);
      intro.stage = 0;
      [S.x, S.y] = intro.path[0]!;
      S.bonus = S.bonusT = 0.4;
    }
  }

  // ---- 프레임
  let last = 0;
  let request = 0;

  function frame(ms: number) {
    request = requestAnimationFrame(frame);
    const now = ms / 1000;
    const dt = Math.min(0.05, last ? now - last : 0.016);
    last = now;
    if (S.manual) return;
    if (pace.frame(dt)) resize();
    advance(dt);
  }

  function advance(dt: number) {
    if (!mounted) return;
    sound = window.EHSound;
    S.t += dt;
    const it = S.t - intro.t0;
    if (intro.on && intro.stage < 3) {
      if (intro.stage === 0 && it > 1.22 && renderer.ready && intro.word) {
        intro.stage = 1;
        intro.eat = true;
        swallow(intro.word, true);
        intro.eat = false;
      }
      if (intro.stage === 1 && it > 2.75) {
        intro.stage = 2;
        giveBack();
      }
      if (intro.stage === 2 && it > 3.6 && S.ret === -1) intro.stage = 3;
    }
    if (hintAt && it > hintAt) {
      hintAt = 0;
      if (!S.touched && S.gT) hint.setAttribute('data-on', '');
    }

    S.g += (S.gT - S.g) * Math.min(1, dt * (S.gT ? 7 : 6));
    S.bonus += (S.bonusT - S.bonus) * Math.min(1, dt * 2.5);
    S.flareT = Math.max(0, S.flareT - dt * 0.9);
    S.flare += (S.flareT - S.flare) * Math.min(1, dt * 5);
    S.s = S.base * (1 + S.bonus) * (S.g < 0.004 ? 0 : S.g);
    const ox = S.x;
    const oy = S.y;
    if (intro.on && !S.drag) {
      // 오른쪽에서 쓸려 들어와 제목에 머문 뒤, 천천히 떠다닙니다.
      const drift = options.reduced ? 0 : Math.max(0, it - 6.5);
      if (intro.stage < 3) [S.x, S.y] = along(intro.path, it);
      else {
        S.x = intro.x0 + S.W * 0.012 * Math.sin(drift * 0.5);
        S.y = intro.y0 + Math.sin(drift * 0.37) * S.H * 0.02;
      }
    } else if (!S.drag && (Math.abs(S.vx) > 2 || Math.abs(S.vy) > 2)) {
      S.x += S.vx * dt;
      S.y += S.vy * dt;
      const k = Math.exp(-dt * 5.5);
      S.vx *= k;
      S.vy *= k;
      clampHole();
    }
    if (dt > 0) {
      S.speed += (Math.hypot(S.x - ox, S.y - oy) / dt - S.speed) * Math.min(1, dt * 10);
    }
    if (!S.drag && px > -1e3 && S.s > 0) aim(px, py);
    graze();
    if (S.ret >= 0 && S.t > S.retEnd) {
      restore();
      S.ret = -2;
      // 글자가 제자리에 그려진 뒤에 떨어지던 조각을 지워 깜박이지 않게 합니다.
      afterPaint.push(() => {
        strands.clear();
        S.ret = -1;
      });
      canvas.requestPaint?.();
    }
    if (S.ret === -1 && strands.vertexCount && S.t > strands.lastFall && !eater.count) {
      strands.clear();
    }
    if (sound?.enabled) {
      sound.update({
        speed: S.speed,
        mass: Math.min(1, (S.s - 3.6) / 12),
        gravity: S.g,
        x: S.x / S.W,
        eating: S.ret === -1 && S.t < strands.lastFall - 1 ? Math.min(40, eater.count) : 0,
        returning: S.ret >= 0,
      });
    }

    const reach = S.s * 21;
    const above = S.y - reach - 44;
    hint.style.transform = `translate(${Math.round(S.x - hint.offsetWidth / 2)}px,${Math.round(
      above < 64 ? S.y + reach + 14 : above,
    )}px)`;
    const radius = grabRadius(S.s);
    handle.style.transform = `translate(${S.x - radius}px,${S.y - radius}px)`;
    handle.style.width = handle.style.height = `${radius * 2}px`;
    draw();
    if (!S.gT && S.g < 0.004 && S.ret === -1 && !eater.count) leave();
  }

  function draw() {
    if (!mounted) return;
    renderer.draw(
      {
        x: S.x,
        y: S.y,
        s: S.s,
        t: S.t,
        flare: S.flare,
        ret: S.ret,
        scroll: window.scrollY,
        width: S.W,
      },
      strands,
    );
  }

  function enter() {
    mounted = true;
    readPaper();
    stage.mount();
    decorate();
    resize();
    tx = ty = -1;
    setGeometry(0, 0);
    listen();
    themeWatcher.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    // 첫 등장은 문서를 연 뒤 한 번만. 다시 켜면 있던 자리에서 커집니다(레퍼런스의 스위치와 같음).
    if (!opened) begin();
    opened = true;
    last = 0;
    request = requestAnimationFrame(frame);
  }

  function leave() {
    mounted = false;
    cancelAnimationFrame(request);
    controller.abort();
    themeWatcher.disconnect();
    finishAll();
    afterPaint = [];
    undecorate();
    hint.removeAttribute('data-on');
    delete root.dataset.holeCursor;
    S.drag = false;
    S.g = S.s = 0;
    stage.unmount();
    options.onGone();
  }

  if (S.manual) window.__eh = Object.assign(S, { step: advance, draw, intro, giveBack });

  return {
    setOn(on) {
      if (on) {
        S.gT = 1;
        if (!mounted) enter();
        return;
      }
      if (!mounted || !S.gT) return;
      stopIntro();
      S.gT = 0;
      S.hungry = false;
      options.onHungry(false);
      hint.removeAttribute('data-on');
      giveBack();
    },
    setMass(mass) {
      S.base = massToScale(mass);
    },
    setHungry(on) {
      S.hungry = on;
    },
    giveBack,
    relocate() {
      if (!mounted) return;
      stopIntro();
      finishAll();
      undecorate();
      decorate();
      stage.keepHeight();
      canvas.requestPaint?.();
    },
    destroy() {
      if (mounted) leave();
    },
  };
}
