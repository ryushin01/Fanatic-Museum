import {
  parseSbsSteps,
  revealedCount,
  sbsKeyframes,
  scrambleText,
  SCRAMBLE_STEP_MS,
  typedText,
  TYPED_PHRASES,
} from '../model/hud-effects';

/** 중앙 문구 아래 타이핑 줄(원본 요소 id) */
const TYPED_ELEMENT = '[data-elem-id="1683617527754"] .tn-atom';
/** 왼쪽 상태 표시처럼 글자를 바꿔 치며 나타나는 줄(원본 클래스 tw_effect_1) */
const SCRAMBLE_ELEMENTS = '.tw_effect_1 .tn-atom';

export interface StartHudOptions {
  /** 움직임 줄이기: 애니메이션 없이 글자만 보여 줍니다. */
  reduced: boolean;
  random?: () => number;
}

function htmlToLines(html: string): string {
  return html.replace(/<br\s*\/?>/gi, '\n');
}

function linesToHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML.replace(/\n/g, '<br>');
}

/**
 * HUD 마크업(원본 rec 요소)에 움직임을 붙입니다. 돌려주는 함수가 모두 멈추고 원래대로 돌려 놓습니다.
 * - 단계별 애니메이션(코드 줄 올라가기, 두 고리 회전): Web Animations API
 * - 상태 글자: 무작위 기호가 왼쪽부터 원문으로 바뀜
 * - 중앙 문구 아래: 문구를 쳤다 지우기 반복
 */
export function startHud(root: HTMLElement, { reduced, random = Math.random }: StartHudOptions) {
  const cleanups: Array<() => void> = [];

  if (!reduced) {
    for (const el of root.querySelectorAll<HTMLElement>('[data-animate-sbs-opts]')) {
      const frames = sbsKeyframes(parseSbsSteps(el.getAttribute('data-animate-sbs-opts')));
      if (!frames || typeof el.animate !== 'function') continue;
      const animation = el.animate(frames.keyframes, {
        duration: frames.duration,
        iterations: el.getAttribute('data-animate-sbs-loop') === 'loop' ? Infinity : 1,
        easing: 'linear',
        fill: 'both',
      });
      cleanups.push(() => animation.cancel());
    }

    const started = performance.now();
    for (const el of root.querySelectorAll<HTMLElement>(SCRAMBLE_ELEMENTS)) {
      const original = htmlToLines(el.innerHTML);
      const render = () => {
        const revealed = revealedCount(performance.now() - started);
        el.innerHTML = linesToHtml(scrambleText(original, revealed, random));
        return revealed >= original.length;
      };
      render();
      const timer = window.setInterval(() => {
        if (render()) window.clearInterval(timer);
      }, SCRAMBLE_STEP_MS);
      cleanups.push(() => {
        window.clearInterval(timer);
        el.innerHTML = linesToHtml(original);
      });
    }
  }

  const typed = root.querySelector<HTMLElement>(TYPED_ELEMENT);
  if (typed) {
    const text = document.createElement('span');
    const cursor = document.createElement('span');
    cursor.className = 'hud-cursor';
    cursor.textContent = '|';
    typed.replaceChildren(text, cursor);
    if (reduced) {
      text.textContent = TYPED_PHRASES[0];
    } else {
      const started = performance.now();
      const tick = () => {
        text.textContent = typedText(performance.now() - started, TYPED_PHRASES);
      };
      tick();
      const timer = window.setInterval(tick, 30);
      cleanups.push(() => window.clearInterval(timer));
    }
  }

  return () => {
    for (const cleanup of cleanups) cleanup();
  };
}
