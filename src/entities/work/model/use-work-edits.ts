import { useSyncExternalStore } from 'react';

import type { WorkEdits } from './work-edits';
import { getServerWorkEdits, getWorkEditsSnapshot, subscribeWorkEdits } from './work-edits-store';

/** 이 브라우저에 저장된 소장품 수정 기록. 미리 그린 HTML에서는 비어 있습니다. */
export function useWorkEdits(): WorkEdits {
  return useSyncExternalStore(subscribeWorkEdits, getWorkEditsSnapshot, getServerWorkEdits);
}
