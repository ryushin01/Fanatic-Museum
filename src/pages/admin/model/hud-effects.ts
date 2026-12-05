/**
 * 인트로 HUD(erikte-travel.space의 로딩 화면)의 움직임을 계산하는 순수 함수.
 * 원본은 Tilda의 글자 바꿔 치기 스크립트(tw_transform), 타이핑 블록(t635, typed.js),
 * 단계별 애니메이션(data-animate-sbs-opts)을 썼고, 같은 동작을 여기서 다시 만듭니다.
 */

/** 원본 tw_symbols */
export const SCRAMBLE_SYMBOLS = [
  '.',
  '/',
  '\\',
  '8',
  '|',
  '&',
  '#',
  '*',
  '0',
  '$',
  '@',
  '^',
  ',',
  ':',
  '!',
  '?',
  '<',
  '>',
] as const;

/** 원본 tw_effects의 speed */
export const SCRAMBLE_STEP_MS = 40;

/** 중앙 문구 아래에 타이핑하는 문구(원본 t635 블록의 data-text1~3) */
export const TYPED_PHRASES = [
  'system status checking',
  'engine inspection',
  'optimal route calculation',
] as const;

/**
 * 앞에서부터 revealed글자는 원문, 나머지는 무작위 기호로 채운 글자를 돌려줍니다.
 * 원본처럼 revealed가 전체 길이에 닿으면 원문 그대로입니다.
 */
export function scrambleText(text: string, revealed: number, random: () => number): string {
  if (revealed >= text.length) return text;
  let rest = '';
  for (let i = revealed; i < text.length; i += 1) {
    rest += SCRAMBLE_SYMBOLS[Math.floor(random() * SCRAMBLE_SYMBOLS.length)] ?? '';
  }
  return text.slice(0, revealed) + rest;
}

/** 시작한 지 elapsedMs가 지났을 때 몇 글자가 풀렸는지 */
export function revealedCount(elapsedMs: number): number {
  return Math.max(0, Math.floor(elapsedMs / SCRAMBLE_STEP_MS));
}

export interface TypedOptions {
  typeMs?: number;
  holdMs?: number;
  backspaceMs?: number;
  gapMs?: number;
}

/** 문구를 한 글자씩 치고, 잠시 보여 주고, 지운 뒤 다음 문구로 넘어가는 반복에서 t(ms) 시점의 글자 */
export function typedText(
  t: number,
  phrases: readonly string[],
  { typeMs = 60, holdMs = 1300, backspaceMs = 28, gapMs = 250 }: TypedOptions = {},
): string {
  if (phrases.length === 0) return '';
  const spans = phrases.map((p) => p.length * typeMs + holdMs + p.length * backspaceMs + gapMs);
  const cycle = spans.reduce((sum, span) => sum + span, 0);
  let rest = ((t % cycle) + cycle) % cycle;
  for (const [i, phrase] of phrases.entries()) {
    const span = spans[i] ?? 0;
    if (rest >= span) {
      rest -= span;
      continue;
    }
    const typing = phrase.length * typeMs;
    if (rest < typing) return phrase.slice(0, Math.floor(rest / typeMs));
    rest -= typing;
    if (rest < holdMs) return phrase;
    rest -= holdMs;
    const erased = Math.floor(rest / backspaceMs);
    return erased >= phrase.length ? '' : phrase.slice(0, phrase.length - erased);
  }
  return '';
}

/** Tilda 단계별 애니메이션의 한 단계: ti ms 동안 이 상태로 바뀝니다. */
export interface SbsStep {
  ti: number;
  mx: number;
  my: number;
  sx: number;
  sy: number;
  op: number;
  ro: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const num = (value: unknown, fallback: number): number => {
  const n = typeof value === 'string' || typeof value === 'number' ? Number(value) : Number.NaN;
  return Number.isFinite(n) ? n : fallback;
};

/** data-animate-sbs-opts(작은따옴표 JSON)를 읽습니다. 깨졌으면 빈 배열입니다. */
export function parseSbsSteps(attr: string | null): SbsStep[] {
  if (!attr) return [];
  let data: unknown;
  try {
    data = JSON.parse(attr.replace(/'/g, '"'));
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return data.map((item: unknown): SbsStep => {
    const o = isRecord(item) ? item : {};
    return {
      ti: num(o.ti, 0),
      mx: num(o.mx, 0),
      my: num(o.my, 0),
      sx: num(o.sx, 1),
      sy: num(o.sy, 1),
      op: num(o.op, 1),
      ro: num(o.ro, 0),
    };
  });
}

/** 단계 목록을 Web Animations API 키프레임으로 바꿉니다. 움직일 단계가 없으면 null입니다. */
export function sbsKeyframes(
  steps: readonly SbsStep[],
): { keyframes: Keyframe[]; duration: number } | null {
  const total = steps.reduce((sum, step) => sum + step.ti, 0);
  if (steps.length < 2 || total <= 0) return null;
  let elapsed = 0;
  const keyframes = steps.map((step): Keyframe => {
    elapsed += step.ti;
    return {
      offset: elapsed / total,
      transform: `translate(${step.mx}px, ${step.my}px) scale(${step.sx}, ${step.sy}) rotate(${step.ro}deg)`,
      opacity: step.op,
    };
  });
  // 첫 단계(ti 0)는 시작 상태이므로 offset 0이 됩니다.
  return { keyframes, duration: total };
}
