/*
 * 해 보기 묶음: 낱말을 적어 넣는 칸과 다섯 가지 해 볼 거리(레퍼런스의 feed·Things to try).
 * 블랙홀이 켜져 있는 동안에만 제목 아래에 끼웁니다. 안에 든 것도 함께 휘고 삼켜집니다.
 * 사이트는 React가 그리므로, React가 모르는 상자 하나를 끼웠다가 통째로 뺍니다.
 */
export type TaskId = 'drag' | 'type' | 'select' | 'feed' | 'eat';

const TASKS: readonly [TaskId, string][] = [
  ['drag', '블랙홀 끌어 보기'],
  ['type', '제목 고쳐 쓰기'],
  ['select', '휘어진 낱말 골라 보기'],
  ['feed', '낱말 넣어 보기'],
  ['eat', '배고픔을 켜고 전시실 먹이기'],
];

export type LabClasses = Readonly<Record<string, string>>;

function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  children: (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...children);
  return element;
}

export interface Lab {
  root: HTMLElement;
  /** 한 가지를 해냈다고 표시합니다. 삼켜진 항목은 건드리지 않습니다. */
  tick(id: TaskId): void;
}

/** onFeed: 적은 낱말이 접시에 놓인 뒤 불립니다. */
export function createLab(styles: LabClasses, onFeed: (word: HTMLElement) => void): Lab {
  const css = (name: string) => styles[name] ?? '';
  const input = make('input', css('word'));
  input.type = 'text';
  input.maxLength = 24;
  input.placeholder = '낱말 적기';
  input.setAttribute('aria-label', '블랙홀에 넣을 낱말');
  input.autocomplete = 'off';
  const submit = make('button', css('feed'), ['넣기']);
  submit.type = 'submit';
  const form = make('form', css('form'), [input, submit]);
  const tray = make('p', css('tray'));

  const count = make('span');
  const boxes = new Map<TaskId, HTMLInputElement>();
  const list = make('ol', css('list'));
  for (const [id, text] of TASKS) {
    const box = make('input', css('tick'));
    box.type = 'checkbox';
    box.addEventListener('change', tally);
    boxes.set(id, box);
    list.append(make('li', '', [make('label', '', [box, make('span', '', [text])])]));
  }
  function tally() {
    const done = [...boxes.values()].filter((box) => box.checked).length;
    count.textContent = `${done} / ${TASKS.length}`;
  }
  tally();

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) {
      input.focus();
      return;
    }
    input.value = '';
    while (tray.children.length >= 10) tray.firstElementChild?.remove();
    const word = make('span', '', [text]);
    tray.append(word);
    onFeed(word);
  });

  const root = make('div', css('cols'), [
    make('div', '', [form, tray]),
    make('section', '', [
      make('h2', css('tryTitle'), [make('span', '', ['해 보기']), count]),
      list,
    ]),
  ]);
  root.dataset.blackHole = 'lab';
  return {
    root,
    tick(id) {
      const box = boxes.get(id);
      if (!box || box.checked || box.hasAttribute('data-eaten')) return;
      box.checked = true;
      tally();
    },
  };
}
