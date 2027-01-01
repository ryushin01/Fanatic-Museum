import { buildShiftMap, maxShift, TAPER1 } from '../model/physics';
import type { Hole } from '../model/physics';

const SVG = 'http://www.w3.org/2000/svg';
/** 변위 지도 한 변의 칸 수. 8비트 눈금이 한계라 이보다 촘촘해도 달라지지 않습니다. */
const MAP_SIZE = 256;
/** 대상 상자 밖으로 삐져나온 그림(그림자·초점 테두리)이 잘리지 않게 두는 여유(px) */
const PAD = 64;

export interface Lens {
  /** 블랙홀 자리(화면 좌표)에 맞춰 대상들에 필터를 겁니다. 대상에서 빠진 요소는 원래대로 돌립니다. */
  update(hole: Hole, targets: Element[]): void;
  /** 모든 필터를 떼고 원래대로 돌립니다. */
  clear(): void;
  /** 한 번에 걸 수 있는 대상 수 */
  readonly slots: number;
}

interface Slot {
  id: string;
  filter: SVGFilterElement;
  /** 자리와 크기를 함께 옮기는 요소들: 지도, 굽히기, 가림 그림 */
  boxed: SVGElement[];
  bend: SVGElement;
  el: HTMLElement | SVGElement | null;
  /** 필터를 걸기 전의 인라인 값(되돌릴 때 씀) */
  before: { filter: string; translate: string };
  key: string;
}

function make<K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string>) {
  const el = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

/** 지도 자료로 그림 두 장(변위 지도, 렌즈 안쪽만 보이는 가림 그림)을 data 주소로 만듭니다. */
function mapImages(al: Float32Array): { map: string; mask: string } | null {
  const data = buildShiftMap(al, MAP_SIZE);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = MAP_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const image = ctx.createImageData(MAP_SIZE, MAP_SIZE);
  // 가림 그림: 색은 흰색, 투명도만 씁니다.
  for (let i = 0; i < data.length; i += 4) {
    image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
    image.data[i + 3] = data[i + 3]!;
  }
  ctx.putImageData(image, 0, 0);
  const mask = canvas.toDataURL('image/png');
  // 변위 지도: 투명한 칸은 값이 깨지므로 모두 불투명하게 둡니다.
  for (let i = 0; i < data.length; i += 4) {
    image.data[i] = data[i]!;
    image.data[i + 1] = data[i + 1]!;
    image.data[i + 2] = data[i + 2]!;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return { map: canvas.toDataURL('image/png'), mask };
}

/**
 * 실제 화면을 굽히는 SVG 필터 묶음을 svg 안에 만듭니다.
 * 필터 하나는 대상 요소 하나를 맡아, 렌즈 원 안에서는 원래 그림을 지우고 지도대로 민 그림으로 바꿉니다.
 */
export function createLens(svg: SVGSVGElement, al: Float32Array, slots: number): Lens | null {
  const images = mapImages(al);
  if (!images) return null;
  const shift = maxShift(al);
  const pool: Slot[] = [];
  for (let i = 0; i < slots; i++) {
    const id = `fm-black-hole-lens-${i}`;
    // 색을 값 그대로 읽어야 지도가 맞습니다(기본값 linearRGB는 값을 바꿈).
    const filter = make('filter', {
      id,
      filterUnits: 'userSpaceOnUse',
      primitiveUnits: 'userSpaceOnUse',
      'color-interpolation-filters': 'sRGB',
    });
    const map = make('feImage', { href: images.map, result: 'map', preserveAspectRatio: 'none' });
    const bend = make('feDisplacementMap', {
      in: 'SourceGraphic',
      in2: 'map',
      xChannelSelector: 'R',
      yChannelSelector: 'G',
      result: 'bent',
    });
    const mask = make('feImage', {
      href: images.mask,
      result: 'mask',
      preserveAspectRatio: 'none',
    });
    // 원 안: 굽은 그림만, 원 밖: 원래 그림만
    const inside = make('feComposite', { in: 'bent', in2: 'mask', operator: 'in', result: 'cut' });
    const outside = make('feComposite', {
      in: 'SourceGraphic',
      in2: 'mask',
      operator: 'out',
      result: 'rest',
    });
    // 둘을 더합니다. 가장자리에서 두 그림의 투명도 합이 1이 되어(m + (1 − m)) 바탕이 비치지 않습니다.
    const merge = make('feComposite', {
      in: 'cut',
      in2: 'rest',
      operator: 'arithmetic',
      k1: '0',
      k2: '1',
      k3: '1',
      k4: '0',
    });
    filter.append(map, bend, mask, inside, outside, merge);
    svg.append(filter);
    pool.push({
      id,
      filter,
      boxed: [map, bend, mask],
      bend,
      el: null,
      before: { filter: '', translate: '' },
      key: '',
    });
  }

  const release = (slot: Slot) => {
    const el = slot.el;
    if (el) {
      el.style.filter = slot.before.filter;
      el.style.translate = slot.before.translate;
      el.removeAttribute('data-black-hole-lens');
    }
    slot.el = null;
    slot.key = '';
  };

  return {
    slots,
    update(hole, targets) {
      const wanted = new Set<Element>(targets);
      for (const slot of pool) if (slot.el && !wanted.has(slot.el)) release(slot);
      const radius = TAPER1 * hole.s;
      for (const target of targets) {
        if (!(target instanceof HTMLElement || target instanceof SVGElement)) continue;
        let slot = pool.find((s) => s.el === target);
        if (!slot) {
          slot = pool.find((s) => !s.el);
          if (!slot) continue;
          slot.el = target;
          slot.before = { filter: target.style.filter, translate: target.style.translate };
          target.setAttribute('data-black-hole-lens', '');
          target.style.filter = `url(#${slot.id})`;
          // WebKit은 필터 좌표의 기준을 가장 가까운 변형 층에 두므로, 대상 자신을 그 층으로 만듭니다.
          if (getComputedStyle(target).translate === 'none') target.style.translate = '0 0 0';
        }
        const rect = target.getBoundingClientRect();
        // 필터 좌표는 대상 요소의 왼쪽 위가 원점입니다.
        const x = hole.x - rect.left;
        const y = hole.y - rect.top;
        const key = `${x.toFixed(1)},${y.toFixed(1)},${radius.toFixed(1)},${rect.width.toFixed(0)},${rect.height.toFixed(0)}`;
        if (key === slot.key) continue;
        slot.key = key;
        // 필터 영역: 대상 상자와 렌즈 상자를 함께 덮습니다(영역 밖은 그려지지 않음).
        const x0 = Math.min(-PAD, x - radius);
        const y0 = Math.min(-PAD, y - radius);
        const x1 = Math.max(rect.width + PAD, x + radius);
        const y1 = Math.max(rect.height + PAD, y + radius);
        const set = (el: SVGElement, a: [number, number, number, number]) => {
          el.setAttribute('x', a[0].toFixed(2));
          el.setAttribute('y', a[1].toFixed(2));
          el.setAttribute('width', a[2].toFixed(2));
          el.setAttribute('height', a[3].toFixed(2));
        };
        set(slot.filter, [x0, y0, x1 - x0, y1 - y0]);
        for (const el of slot.boxed) set(el, [x - radius, y - radius, radius * 2, radius * 2]);
        // 지도의 ±1이 화면에서 밀리는 거리: 가장 많이 밀리는 거리 × 2
        slot.bend.setAttribute('scale', (2 * shift * hole.s).toFixed(2));
      }
    },
    clear() {
      for (const slot of pool) release(slot);
    },
  };
}
