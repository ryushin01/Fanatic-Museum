import { parseWorkEdits, WORK_EDITS_KEY, type WorkEdit, type WorkEdits } from './work-edits';

/** 같은 탭에서 저장·초기화했을 때 구독자에게 알리는 이벤트(storage 이벤트는 다른 탭에만 옵니다) */
const CHANGE_EVENT = 'fm-admin-work-edits-change';

export const NO_EDITS: WorkEdits = Object.freeze({});

let cachedRaw: string | null | undefined;
let cachedEdits: WorkEdits = NO_EDITS;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(WORK_EDITS_KEY);
  } catch {
    // 저장소를 쓸 수 없는 환경(사생활 보호 모드 등)에서는 수정 기록이 없는 것으로 봅니다.
    return null;
  }
}

/** useSyncExternalStore용 스냅샷: 저장된 값이 같으면 같은 객체를 돌려줍니다. */
export function getWorkEditsSnapshot(): WorkEdits {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedEdits = raw ? parseWorkEdits(raw) : NO_EDITS;
  }
  return cachedEdits;
}

export function getServerWorkEdits(): WorkEdits {
  return NO_EDITS;
}

export function subscribeWorkEdits(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function write(edits: WorkEdits) {
  try {
    if (Object.keys(edits).length === 0) window.localStorage.removeItem(WORK_EDITS_KEY);
    else window.localStorage.setItem(WORK_EDITS_KEY, JSON.stringify(edits));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return true;
}

/** 수정 내용을 저장합니다. 저장소를 쓸 수 없으면 false입니다. */
export function saveWorkEdit(slug: string, edit: WorkEdit): boolean {
  return write({ ...getWorkEditsSnapshot(), [slug]: edit });
}

/** 한 소장품의 수정을 되돌립니다. */
export function resetWorkEdit(slug: string): boolean {
  const edits = { ...getWorkEditsSnapshot() };
  delete edits[slug];
  return write(edits);
}

/** 모든 수정을 지웁니다(데이터 초기화). */
export function resetAllWorkEdits(): boolean {
  return write({});
}
