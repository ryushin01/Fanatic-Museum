/*
 * 블랙홀 화면 요소의 엔진. 레퍼런스("Event Horizon")의 상태·프레임 흐름을 옮겼습니다.
 * 자리는 문서 좌표로 기억해 페이지와 함께 스크롤되고, 그리기(WebGL 두 층)와 굽히기(SVG 필터)는 주입받습니다.
 * 이 파일과 그리기 쪽은 블랙홀을 처음 켤 때만 받습니다.
 */
import {
  along,
  clampToView,
  driftSpot,
  glide,
  grabRadius,
  keyStep,
  massToScale,
  newPace,
  openingPath,
  paceFrame,
  QUALITY,
  restSpot,
  scaleForViewport,
} from '../model/motion';
import type { Box, PathPoint, Point } from '../model/motion';
import { BC, INNER, sourceOf, TAPER1, THE } from '../model/physics';
import type { Hole } from '../model/physics';
import { pickTargets } from '../model/targets';

import type { Lens } from './lens-filter';
import type { Layers } from './renderer';

/** 캔버스 한 변의 절반(길이 단위). 원반과 번짐이 이 안에 들어옵니다. */
const REACH = 42;
/** 누르면 동작하는 요소. 렌즈 안에서 보이는 것과 실제 자리가 다를 때 누름을 옮겨 줄 대상입니다. */
const PRESSABLE =
  'a[href],button,input,select,textarea,summary,label,[role="button"],[role="link"],[tabindex]';

export interface EngineParts {
  /** 문서 전체를 덮는 상자(넘치는 부분을 자름) */
  host: HTMLElement;
  /** 곱하기 층과 더하기 층 */
  multiply: HTMLCanvasElement;
  add: HTMLCanvasElement;
  /** WebGL이 없을 때 대신 보이는 그림자 */
  shade: HTMLElement;
  /** 잡고 끄는 단추 */
  handle: HTMLButtonElement;
  hint: HTMLElement;
}

export interface EngineOptions {
  /** 움직임 줄이기: 쓸려 들어오기·떠다니기 없이 제자리에 둡니다. */
  reduced: boolean;
  /** 그리기 쪽. 없으면(WebGL2 없음) 그림자만 보입니다. */
  layers: Layers | null;
  /** 굽히기 쪽. 없으면 굽히지 않습니다. */
  lens: Lens | null;
  /** 휨 각 표(누른 곳이 실제로 어디인지 찾을 때 씀) */
  al: Float32Array;
  /** 굽힐 수 있는 요소들의 뿌리(문서 순서) */
  roots: () => Element[];
  /** 쉬는 자리를 잡을 제목 */
  anchor: () => Element | null;
}

/** 레퍼런스의 소리 모듈(EHSound)에서 엔진이 부르는 것 */
export interface HoleSound {
  enabled: boolean;
  grab(): void;
  release(): void;
  update(state: {
    speed: number;
    mass: number;
    gravity: number;
    x: number;
    eating: number;
    returning: boolean;
  }): void;
}

export interface Engine {
  /** 켜고 끕니다. 켤 때 opening이면 오른쪽 밖에서 쓸려 들어옵니다. */
  setOn(on: boolean, opening?: boolean): void;
  /** 질량 눈금(0~100)으로 크기를 바꿉니다. */
  setMass(mass: number): void;
  /** 소리 모듈을 붙이거나 뗍니다. */
  setSound(sound: HoleSound | null): void;
  /** 화면이 바뀌었을 때 쉬는 자리를 다시 잡습니다. */
  relocate(): void;
  destroy(): void;
}

const boxOf = (r: DOMRect): Box => ({
  left: r.left,
  top: r.top,
  right: r.right,
  bottom: r.bottom,
  width: r.width,
  height: r.height,
});

/** 'rgb(…)' 꼴의 계산된 색을 0~1 값 셋으로 바꿉니다. 투명하면 null입니다. */
export function parseColor(value: string): [number, number, number] | null {
  const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?/.exec(value);
  if (!m) return null;
  if (m[4] !== undefined && parseFloat(m[4]) === 0) return null;
  return [Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255];
}

declare global {
  interface Window {
    /** 시험·대조용으로 내놓는 상태와 시간 넘기기 */
    __fmBlackHole?: {
      state: { x: number; y: number; s: number; g: number; lite: boolean };
      step(dt: number, real?: number): void;
    };
    /** 레퍼런스의 소리 스크립트(public/blackhole-ref/sound.js)가 만드는 전역 */
    EHSound?: HoleSound & { enable(): void; disable(): void };
  }
}

export function createEngine(parts: EngineParts, options: EngineOptions): Engine {
  const { host, multiply, add, shade, handle, hint } = parts;
  const { layers, lens, al, reduced } = options;
  const view = () => ({ w: window.innerWidth, h: window.innerHeight });

  // 상태. x·y는 문서 좌표, 나머지 이름은 레퍼런스의 S와 같습니다.
  const S = {
    x: 0,
    y: 0,
    s: 0,
    base: scaleForViewport(view().w, view().h),
    g: 0,
    gT: 0,
    bonus: 0,
    t: 0,
    vx: 0,
    vy: 0,
    speed: 0,
    drag: false,
    touched: false,
    // 굽히기가 너무 느린 기기: 움직이는 동안은 굽히지 않고 멈추면 굽힙니다.
    lite: false,
  };
  // 굽히며 움직일 때 실제 프레임이 80ms를 넘은 횟수(이어서), 멈춰 있던 시간, 지난번에 그린 자리
  let slowRun = 0;
  let stillFor = 0;
  let drawn = { x: NaN, y: NaN, s: NaN };
  // 질량을 손으로 정했으면 화면 크기에 맞춘 값 대신 그 값을 씁니다.
  let mass: number | null = null;
  let sound: HoleSound | null = null;
  const intro = {
    on: false,
    t0: 0,
    rest: { x: 0, y: 0 } as Point,
    path: null as PathPoint[] | null,
  };
  const pace = newPace();
  // 시험·대조용: 주소에 #bh-rec이 있으면 시간이 스스로 흐르지 않고, step()으로 넘깁니다(레퍼런스의 #rec과 같음).
  const manual = /\bbh-rec\b/.test(window.location.hash);
  let paper: [number, number, number] = [1, 1, 1];
  let raf = 0;
  let last = 0;
  let size = 0;
  let hintAt = 0;
  let targets: Element[] = [];
  let pickedAt = { x: NaN, y: NaN, s: NaN, t: -1 };
  let destroyed = false;

  /** 화면 좌표의 블랙홀(굽히기·누름 맞추기는 화면 좌표로 셈) */
  const onScreen = (): Hole => ({ x: S.x - window.scrollX, y: S.y - window.scrollY, s: S.s });

  function resize() {
    S.base = mass === null ? scaleForViewport(view().w, view().h) : massToScale(mass);
    // 캔버스는 다 자란 크기에 맞춰 두고, 자라는 동안은 안쪽에서 커집니다.
    size = Math.ceil(2 * REACH * S.base);
    for (const canvas of [multiply, add]) canvas.style.width = canvas.style.height = `${size}px`;
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * QUALITY[pace.level]!;
    layers?.resize(Math.max(1, Math.round(size * dpr)));
    // 넘치는 부분을 자르는 상자를 문서 높이에 맞춥니다.
    host.style.height = `${document.body.offsetHeight}px`;
    pickedAt.t = -1;
  }

  /** 제목 첫 줄 글자의 상자(화면 좌표). 줄 상자가 아니라 글자가 끝나는 곳을 알아야 그 옆에 둘 수 있습니다. */
  function firstLine(): Box | null {
    const title = options.anchor();
    if (!title) return null;
    const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node && !node.nodeValue?.trim()) node = walker.nextNode();
    if (!node) return null;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rect = range.getClientRects()[0];
    return rect && rect.width > 0 ? boxOf(rect) : null;
  }

  function place(opening: boolean) {
    const { w, h } = view();
    const line = firstLine();
    const rest = restSpot(line, w, h, S.base);
    intro.on = true;
    intro.t0 = S.t;
    intro.path = null;
    intro.rest = { x: rest.x + window.scrollX, y: rest.y + window.scrollY };
    S.x = intro.rest.x;
    S.y = intro.rest.y;
    S.vx = S.vy = 0;
    if (opening && line && !reduced) {
      // 레퍼런스는 제목 첫 줄의 마지막 낱말 위에 머뭅니다. 여기서는 첫 줄의 오른쪽 끝 3할을 그 낱말로 봅니다.
      const word: Box = { ...line, left: line.right - line.width * 0.3, width: line.width * 0.3 };
      intro.path = openingPath(word, rest, w, h, S.base).map(([x, y, t]) => [
        x + window.scrollX,
        y + window.scrollY,
        t,
      ]);
      S.x = intro.path[0]![0];
      S.y = intro.path[0]![1];
      // 들어올 때는 조금 크게 시작해 제 크기로 줄어듭니다.
      S.bonus = 0.4;
    }
    hintAt = reduced ? 0.8 : 4.1;
  }

  function stopIntro() {
    if (!intro.on) return;
    intro.on = false;
    // 쓸려 들어오는 도중이었으면 쉬는 자리로 보냅니다.
    if (intro.path && S.t - intro.t0 < 3.7 && !S.drag) {
      S.x = intro.rest.x;
      S.y = intro.rest.y;
    }
    intro.path = null;
  }

  function clamp() {
    const { w, h } = view();
    const p = clampToView({ x: S.x - window.scrollX, y: S.y - window.scrollY }, w, h);
    S.x = p.x + window.scrollX;
    S.y = p.y + window.scrollY;
  }

  function refreshPaper() {
    const color =
      parseColor(getComputedStyle(document.body).backgroundColor) ??
      parseColor(getComputedStyle(document.documentElement).backgroundColor);
    if (color) paper = color;
    shade.style.setProperty('--paper', `rgb(${paper.map((v) => Math.round(v * 255)).join(' ')})`);
  }

  /** dt는 화면 속 시간(0.05초로 자름), real은 실제로 걸린 프레임 시간입니다. */
  function advance(dt: number, real = dt) {
    S.t += dt;
    const moving = !(
      Math.hypot(S.x - drawn.x, S.y - drawn.y) < 0.5 && Math.abs(S.s - drawn.s) < 0.01
    );
    stillFor = moving ? 0 : stillFor + dt;
    if (!S.lite && lens && targets.length && moving) {
      // 필터를 다시 계산하는 프레임이 세 번 이어서 80ms를 넘으면 가벼운 방식으로 바꿉니다.
      slowRun = real > 0.08 ? slowRun + 1 : 0;
      if (slowRun >= 3) S.lite = true;
    }
    // 가벼운 방식에서는 제자리에서 떠다니지 않습니다(멈춰 있어야 굽힐 수 있음).
    if (S.lite && intro.on && !(intro.path && S.t - intro.t0 < 3.7)) stopIntro();
    const it = S.t - intro.t0;
    if (hintAt && it > hintAt) {
      hintAt = 0;
      if (!S.touched && S.gT) hint.dataset.on = '';
    }
    S.g += (S.gT - S.g) * Math.min(1, dt * (S.gT ? 7 : 6));
    S.bonus += (0 - S.bonus) * Math.min(1, dt * 2.5);
    S.s = S.base * (1 + S.bonus) * (S.g < 0.004 ? 0 : S.g);

    const ox = S.x;
    const oy = S.y;
    if (intro.on && !S.drag) {
      if (intro.path && it < 3.7) {
        const p = along(intro.path, it);
        S.x = p.x;
        S.y = p.y;
      } else {
        const { w, h } = view();
        const p = driftSpot(intro.rest, reduced ? 0 : it, w, h);
        S.x = p.x;
        S.y = p.y;
      }
    } else if (!S.drag) {
      const next = glide({ x: S.x, y: S.y, vx: S.vx, vy: S.vy }, dt);
      if (next.x !== S.x || next.y !== S.y) {
        S.x = next.x;
        S.y = next.y;
        S.vx = next.vx;
        S.vy = next.vy;
        clamp();
      }
    }
    // 움직이는 빠르기(px/초, 부드럽게): 소리가 이 값을 따릅니다.
    if (dt > 0) S.speed += (Math.hypot(S.x - ox, S.y - oy) / dt - S.speed) * Math.min(1, dt * 10);
    if (sound?.enabled)
      sound.update({
        speed: S.speed,
        mass: Math.min(1, (S.s - 3.6) / 12),
        gravity: S.g,
        x: (S.x - window.scrollX) / view().w,
        eating: 0,
        returning: false,
      });
    draw();
    // 꺼진 뒤 다 줄어들었으면 멈춥니다.
    if (!S.gT && S.s === 0) stop();
  }

  function draw() {
    const on = S.s >= 0.4;
    host.dataset.on = on ? '' : 'off';
    if (!on) {
      if (targets.length) {
        lens?.clear();
        targets = [];
      }
      delete hint.dataset.on;
      return;
    }
    const hole = onScreen();
    const { w, h } = view();
    const radius = TAPER1 * S.s;
    drawn = { x: S.x, y: S.y, s: S.s };
    // 자리: 모두 블랙홀 가운데에 맞춥니다.
    const at = `translate(${(S.x - size / 2).toFixed(1)}px,${(S.y - size / 2).toFixed(1)}px)`;
    multiply.style.transform = add.style.transform = at;
    const grab = grabRadius(S.s);
    handle.style.width = handle.style.height = `${(grab * 2).toFixed(1)}px`;
    handle.style.transform = `translate(${(S.x - grab).toFixed(1)}px,${(S.y - grab).toFixed(1)}px)`;
    if (!layers) {
      // WebGL이 없을 때: 그림자와 바탕색 고리만 CSS로 그립니다.
      const d = THE * S.s * 2;
      shade.style.width = shade.style.height = `${d.toFixed(1)}px`;
      shade.style.transform = `translate(${(S.x - d / 2).toFixed(1)}px,${(S.y - d / 2).toFixed(1)}px)`;
      // 그라데이션의 100%가 아인슈타인 반지름입니다.
      shade.style.setProperty('--core', `${((BC / THE) * 100).toFixed(2)}%`);
      shade.style.setProperty('--cover', `${((INNER / THE) * 100).toFixed(2)}%`);
    }
    if ('on' in hint.dataset) {
      // 위쪽에 자리가 없으면 아래에 둡니다(레퍼런스와 같은 규칙).
      const above = hole.y - S.s * 21 - 44;
      const y = above < 64 ? hole.y + S.s * 21 + 14 : above;
      hint.style.transform = `translate(${Math.round(S.x - hint.offsetWidth / 2)}px,${Math.round(y + window.scrollY)}px)`;
    }
    // 화면 밖으로 스크롤돼 있으면 그리지 않습니다.
    const seen = hole.x > -radius && hole.x < w + radius && hole.y > -radius && hole.y < h + radius;
    if (!seen) return;
    if (lens && S.lite && stillFor < 0.12) {
      // 가벼운 방식: 움직이는 동안은 필터를 떼어 둡니다.
      if (targets.length) {
        lens.clear();
        targets = [];
        pickedAt.t = -1;
      }
    } else if (lens) {
      // 대상은 블랙홀이 꽤 움직였거나 0.5초가 지났을 때만 다시 고릅니다.
      const moved = Math.hypot(S.x - pickedAt.x, S.y - pickedAt.y);
      if (
        !(moved < 12) ||
        Math.abs(S.s - pickedAt.s) > 0.3 ||
        S.t - pickedAt.t > 0.5 ||
        pickedAt.t < 0
      ) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        targets = pickTargets(
          options.roots(),
          { x: hole.x, y: hole.y, r: radius },
          { budget: Math.max(2.2e6 / (dpr * dpr), 2 * (2 * radius) ** 2), max: lens.slots },
        );
        pickedAt = { x: S.x, y: S.y, s: S.s, t: S.t };
      }
      lens.update(hole, targets);
    }
    layers?.draw({
      scale: (S.s * multiply.width) / size,
      time: S.t,
      paper,
    });
  }

  function frame(ms: number) {
    raf = requestAnimationFrame(frame);
    const now = ms / 1000;
    const real = last ? now - last : 0.016;
    const dt = Math.min(0.05, real);
    last = now;
    // 느리면 해상도를 한 단계 낮추고, 그래도 느리면 떠다니기를 멈춥니다(굽히기 비용을 줄임).
    if (dt > 0 && paceFrame(pace, dt)) resize();
    else if (pace.level === QUALITY.length - 1 && pace.slow > 0 && intro.on && !intro.path)
      stopIntro();
    if (Math.round(S.t * 60) % 30 === 0) refreshPaper();
    advance(dt, real);
  }

  function start() {
    if (raf || destroyed || document.hidden || manual) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }

  // ── 잡고 끌기
  let grabX = 0;
  let grabY = 0;
  let lastMove = 0;

  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    stopIntro();
    S.drag = true;
    S.touched = true;
    S.vx = S.vy = 0;
    grabX = e.clientX + window.scrollX - S.x;
    grabY = e.clientY + window.scrollY - S.y;
    lastMove = performance.now();
    delete hint.dataset.on;
    sound?.grab();
    handle.dataset.drag = '';
    try {
      handle.setPointerCapture(e.pointerId);
    } catch {
      // 포인터를 붙잡지 못해도 끌기는 됩니다.
    }
  };
  const onMove = (e: PointerEvent) => {
    if (!S.drag) return;
    const nx = e.clientX + window.scrollX - grabX;
    const ny = e.clientY + window.scrollY - grabY;
    const now = performance.now();
    const dt = Math.max(1, now - lastMove);
    S.vx = 0.6 * S.vx + (0.4 * (nx - S.x) * 1000) / dt;
    S.vy = 0.6 * S.vy + (0.4 * (ny - S.y) * 1000) / dt;
    lastMove = now;
    S.x = nx;
    S.y = ny;
    clamp();
    e.preventDefault();
  };
  const onUp = () => {
    if (!S.drag) return;
    S.drag = false;
    sound?.release();
    delete handle.dataset.drag;
    // 멈췄다가 놓으면 미끄러지지 않습니다.
    if (performance.now() - lastMove > 90) S.vx = S.vy = 0;
  };
  const onKey = (e: KeyboardEvent) => {
    const step = keyStep(e.key, e.shiftKey);
    if (!step) return;
    e.preventDefault();
    stopIntro();
    S.touched = true;
    delete hint.dataset.on;
    S.vx = S.vy = 0;
    S.x += step.x;
    S.y += step.y;
    clamp();
  };

  // ── 렌즈 안에서 보이는 것을 누르면 그것이 눌리게 합니다
  let redo: Element | null = null;
  let redoing = false;
  let replaying = false;

  /** 화면의 점 밑에 있는 요소(우리 것은 건너뜀) */
  const under = (x: number, y: number) =>
    document.elementsFromPoint(x, y).find((el) => !host.contains(el)) ?? null;

  /** 누른 곳에 보이는 요소가 실제로 그 자리의 요소와 다르면, 보이는 쪽을 돌려줍니다. */
  function seenAt(e: MouseEvent): { swallow: boolean; el: Element | null } | null {
    if (S.s < 0.4 || !lens || !(e.target instanceof Element) || host.contains(e.target))
      return null;
    const hole = onScreen();
    if (Math.hypot(e.clientX - hole.x, e.clientY - hole.y) >= TAPER1 * hole.s) return null;
    const from = sourceOf(al, hole, e.clientX, e.clientY);
    // 페이지가 보이지 않는 안쪽: 아무것도 누르지 않습니다.
    if (!from) return { swallow: true, el: null };
    if (Math.hypot(from[0] - e.clientX, from[1] - e.clientY) < 3) return null;
    const el = under(from[0], from[1]);
    if (el === e.target) return null;
    // 글자끼리면 브라우저에 맡깁니다(글자 선택이 그대로 되게). 누를 수 있는 것이 얽혔을 때만 옮깁니다.
    if (!e.target.closest(PRESSABLE) && !el?.closest(PRESSABLE)) return null;
    return { swallow: false, el };
  }

  const onAnyDown = (e: PointerEvent) => {
    if (e.target instanceof Node && host.contains(e.target)) return;
    stopIntro();
    redo = null;
    if (replaying || e.button !== 0) return;
    const seen = seenAt(e);
    if (!seen) return;
    redoing = true;
    redo = seen.el;
    e.preventDefault();
    e.stopPropagation();
  };
  const onAnyUp = (e: PointerEvent) => {
    if (redoing) e.stopPropagation();
  };
  const onAnyClick = (e: MouseEvent) => {
    // 우리가 대신 낸 누름은 다시 가로채지 않습니다.
    if (!redoing || replaying) return;
    redoing = false;
    e.preventDefault();
    e.stopPropagation();
    const el = redo;
    redo = null;
    const press = el?.closest(PRESSABLE);
    if (press instanceof HTMLElement) {
      press.focus({ preventScroll: true });
      replaying = true;
      press.click();
      replaying = false;
    }
  };
  const onAnyKey = () => stopIntro();
  const onVisible = () => (document.hidden ? stop() : S.gT || S.s ? start() : undefined);
  const onResize = () => {
    resize();
    clamp();
  };

  const controller = new AbortController();
  const signal = controller.signal;
  handle.addEventListener('pointerdown', onDown, { signal });
  handle.addEventListener('pointermove', onMove, { signal });
  handle.addEventListener('pointerup', onUp, { signal });
  handle.addEventListener('pointercancel', onUp, { signal });
  handle.addEventListener('keydown', onKey, { signal });
  window.addEventListener('pointerdown', onAnyDown, { capture: true, signal });
  window.addEventListener('pointerup', onAnyUp, { capture: true, signal });
  window.addEventListener('click', onAnyClick, { capture: true, signal });
  window.addEventListener('keydown', onAnyKey, { capture: true, signal });
  // 휠·터치로 스크롤하기 시작해도 떠다니기를 멈춥니다(스크롤하는 동안 굽히기를 다시 계산하지 않게).
  window.addEventListener('wheel', stopIntro, { passive: true, signal });
  window.addEventListener('touchmove', stopIntro, { passive: true, signal });
  window.addEventListener('resize', onResize, { signal });
  document.addEventListener('visibilitychange', onVisible, { signal });
  // 본문 높이가 바뀌면(그림이 늦게 뜨는 등) 자르는 상자와 대상을 다시 맞춥니다.
  const observer = new ResizeObserver(() => {
    host.style.height = `${document.body.offsetHeight}px`;
    pickedAt.t = -1;
  });
  observer.observe(document.body);

  host.dataset.gl = layers ? 'on' : 'off';
  resize();
  refreshPaper();
  window.__fmBlackHole = { state: S, step: advance };

  return {
    setOn(on, opening = false) {
      if (destroyed) return;
      if (on && !S.gT) {
        // 다 꺼진 상태에서 켤 때만 자리를 새로 잡습니다(줄어드는 도중이면 그 자리에서 다시 자람).
        if (S.s === 0) place(opening);
        S.gT = 1;
        start();
      } else if (!on && S.gT) {
        S.gT = 0;
        delete hint.dataset.on;
        start();
      }
    },
    setMass(value) {
      mass = Math.min(100, Math.max(0, value));
      resize();
    },
    setSound(next) {
      sound = next;
    },
    relocate() {
      if (destroyed) return;
      resize();
      if (S.gT) place(false);
      else S.s = 0;
    },
    destroy() {
      destroyed = true;
      stop();
      controller.abort();
      observer.disconnect();
      lens?.clear();
      layers?.dispose();
      host.dataset.on = 'off';
    },
  };
}
