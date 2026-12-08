import type { Work } from '@/shared/api';
import { isRecord } from '@/shared/lib';

/**
 * 백오피스 데모의 소장품 수정 기록.
 * 서버가 없으므로 수정 내용은 브라우저 저장소(localStorage)에만 남고, 공개 사이트에는 반영되지 않습니다.
 */

export const WORK_STATUSES = ['공개', '초안', '숨김'] as const;
export type WorkStatus = (typeof WORK_STATUSES)[number];

/** 한 소장품에서 바꾼 필드만 담습니다. */
export interface WorkEdit {
  title?: string;
  originalTitle?: string;
  nickname?: string;
  /** null이면 연도를 비웁니다. */
  firstReleased?: number | null;
  summary?: string;
  notes?: string[];
  status?: WorkStatus;
}

export type WorkEdits = Record<string, WorkEdit>;

export const WORK_EDITS_KEY = 'fm-admin-work-edits';
export const DEFAULT_STATUS: WorkStatus = '공개';

/** 편집 화면 입력칸의 값. 모두 문자열입니다. */
export interface WorkDraft {
  title: string;
  originalTitle: string;
  nickname: string;
  firstReleased: string;
  summary: string;
  /** 한 줄에 메모 하나 */
  notes: string;
  status: WorkStatus;
}

export type DraftErrors = Partial<Record<keyof WorkDraft, string>>;

export type EditedWork<T extends Work = Work> = T & { status: WorkStatus };

const isStatus = (value: unknown): value is WorkStatus =>
  typeof value === 'string' && WORK_STATUSES.some((status) => status === value);

function parseEdit(value: unknown): WorkEdit | undefined {
  // 저장소 값은 믿을 수 없으므로 필드마다 타입을 확인해 통과한 것만 옮깁니다.
  if (!isRecord(value)) return undefined;
  const edit: WorkEdit = {};
  if (typeof value.title === 'string') edit.title = value.title;
  if (typeof value.originalTitle === 'string') edit.originalTitle = value.originalTitle;
  if (typeof value.nickname === 'string') edit.nickname = value.nickname;
  if (typeof value.summary === 'string') edit.summary = value.summary;
  if (value.firstReleased === null || typeof value.firstReleased === 'number') {
    edit.firstReleased = value.firstReleased;
  }
  if (Array.isArray(value.notes) && value.notes.every((note) => typeof note === 'string')) {
    edit.notes = value.notes;
  }
  if (isStatus(value.status)) edit.status = value.status;
  return edit;
}

/** 저장소에서 읽은 문자열을 검증해 수정 기록으로 바꿉니다. 깨진 값은 버립니다. */
export function parseWorkEdits(raw: string | null): WorkEdits {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!isRecord(data)) return {};
  const edits: WorkEdits = {};
  for (const [slug, value] of Object.entries(data)) {
    const edit = parseEdit(value);
    if (edit) edits[slug] = edit;
  }
  return edits;
}

/** 원본 소장품에 수정 기록을 덮어 씁니다. 비운 선택 필드는 지웁니다. */
export function applyEdit<T extends Work>(work: T, edit?: WorkEdit): EditedWork<T> {
  // 비울 수 있는 필드는 따로 떼어, 아래에서 "비웠는지"를 키 유무로 가려 처리합니다.
  const { status = DEFAULT_STATUS, firstReleased, originalTitle, nickname, ...rest } = edit ?? {};
  const merged: EditedWork<T> = { ...work, ...rest, status };
  // 키가 있고 값이 빈 문자열이면 원본 값도 지웁니다(수정 기록이 원본보다 우선).
  if (edit && 'originalTitle' in edit) merged.originalTitle = originalTitle || undefined;
  if (edit && 'nickname' in edit) merged.nickname = nickname || undefined;
  if (edit && 'firstReleased' in edit) merged.firstReleased = firstReleased ?? undefined;
  return merged;
}

export function toDraft(work: EditedWork): WorkDraft {
  return {
    title: work.title,
    originalTitle: work.originalTitle ?? '',
    nickname: work.nickname ?? '',
    firstReleased: work.firstReleased === undefined ? '' : String(work.firstReleased),
    summary: work.summary,
    notes: (work.notes ?? []).join('\n'),
    status: work.status,
  };
}

// 내년 발매 예정작까지 허용합니다.
const MAX_YEAR = new Date().getFullYear() + 1;

export function validateDraft(draft: WorkDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.title.trim()) errors.title = '제목을 입력해 주세요.';
  if (!draft.summary.trim()) errors.summary = '소개를 입력해 주세요.';
  const year = draft.firstReleased.trim();
  if (year) {
    const value = Number(year);
    // 소수·문자·범위 밖 연도를 모두 오류로 봅니다.
    if (!Number.isInteger(value) || value < 1900 || value > MAX_YEAR) {
      errors.firstReleased = `1900부터 ${MAX_YEAR} 사이의 연도를 입력해 주세요.`;
    }
  }
  return errors;
}

/** 검증을 통과한 입력값을 수정 기록으로 바꿉니다. */
export function draftToEdit(draft: WorkDraft): WorkEdit {
  const year = draft.firstReleased.trim();
  return {
    title: draft.title.trim(),
    originalTitle: draft.originalTitle.trim(),
    nickname: draft.nickname.trim(),
    // 연도를 비우면 null로 저장해 "원본 연도 지우기"로 처리합니다.
    firstReleased: year ? Number(year) : null,
    summary: draft.summary.trim(),
    notes: draft.notes
      .split('\n')
      .map((note) => note.trim())
      .filter(Boolean),
    status: draft.status,
  };
}
