import { useId, useState, type FormEvent } from 'react';
import { Button } from 'react-aria-components';

import {
  draftToEdit,
  validateDraft,
  WORK_STATUSES,
  type DraftErrors,
  type WorkDraft,
  type WorkEdit,
  type WorkStatus,
} from '@/entities/work';

import styles from './admin-work-page.module.css';

export interface WorkEditFormProps {
  initial: WorkDraft;
  edited: boolean;
  onSave: (edit: WorkEdit) => void;
  onReset: () => void;
}

const isStatus = (value: string): value is WorkStatus => WORK_STATUSES.some((s) => s === value);

/** 소장품 편집 양식. 저장 전에 검증하고, 오류가 있으면 첫 오류 칸으로 초점을 옮깁니다. */
export function WorkEditForm({ initial, edited, onSave, onReset }: WorkEditFormProps) {
  const ids = useId();
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<DraftErrors>({});

  const set = <K extends keyof WorkDraft>(key: K, value: WorkDraft[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = validateDraft(draft);
    setErrors(found);
    const first = (['title', 'firstReleased', 'summary'] as const).find((key) => found[key]);
    if (first) {
      document.getElementById(`${ids}-${first}`)?.focus();
      return;
    }
    onSave(draftToEdit(draft));
  };

  const field = (key: 'title' | 'firstReleased' | 'summary') => ({
    id: `${ids}-${key}`,
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key] ? `${ids}-${key}-error` : undefined,
  });
  const error = (key: 'title' | 'firstReleased' | 'summary') =>
    errors[key] ? (
      <p className={styles.error} id={`${ids}-${key}-error`}>
        {errors[key]}
      </p>
    ) : null;

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <div className={styles.field}>
        <label className={styles.label} htmlFor={`${ids}-title`}>
          제목(필수)
        </label>
        <input
          {...field('title')}
          className={styles.control}
          value={draft.title}
          onChange={(event) => set('title', event.target.value)}
        />
        {error('title')}
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor={`${ids}-original`}>
          원제
        </label>
        <input
          id={`${ids}-original`}
          className={styles.control}
          value={draft.originalTitle}
          onChange={(event) => set('originalTitle', event.target.value)}
        />
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor={`${ids}-nickname`}>
          줄임말·별명
        </label>
        <input
          id={`${ids}-nickname`}
          className={styles.control}
          value={draft.nickname}
          onChange={(event) => set('nickname', event.target.value)}
        />
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor={`${ids}-firstReleased`}>
          처음 나온 해
        </label>
        <input
          {...field('firstReleased')}
          className={styles.control}
          inputMode="numeric"
          value={draft.firstReleased}
          onChange={(event) => set('firstReleased', event.target.value)}
        />
        {error('firstReleased')}
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor={`${ids}-summary`}>
          소개(필수)
        </label>
        <textarea
          {...field('summary')}
          className={styles.control}
          rows={5}
          value={draft.summary}
          onChange={(event) => set('summary', event.target.value)}
        />
        {error('summary')}
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor={`${ids}-notes`}>
          전시 메모
        </label>
        <textarea
          id={`${ids}-notes`}
          aria-describedby={`${ids}-notes-hint`}
          className={styles.control}
          rows={4}
          value={draft.notes}
          onChange={(event) => set('notes', event.target.value)}
        />
        <span className={styles.hint} id={`${ids}-notes-hint`}>
          한 줄에 메모 하나씩 적습니다.
        </span>
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor={`${ids}-status`}>
          공개 상태
        </label>
        <select
          id={`${ids}-status`}
          className={`${styles.control} backoffice-select`}
          value={draft.status}
          onChange={(event) => {
            if (isStatus(event.target.value)) set('status', event.target.value);
          }}
        >
          {WORK_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>
      <div className={styles.actions}>
        <Button className={styles.button} type="submit">
          저장
        </Button>
        {edited && (
          <Button className={`${styles.button} ${styles.quiet}`} onPress={onReset}>
            이 소장품 수정 되돌리기
          </Button>
        )}
      </div>
    </form>
  );
}
