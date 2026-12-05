import {
  DemoGate,
  DEMO_KEY,
  INTRO_KEY,
  setSessionFlag,
  useSessionFlag,
} from '@/widgets/admin-shell';
import { pageMeta } from '@/shared/lib';
import { site } from '@/shared/config';

import { AdminDashboard } from './admin-dashboard';
import { AdminIntro } from './admin-intro';

export function meta() {
  return pageMeta({
    title: `백오피스 — ${site.name}`,
    description: `${site.name} 전시 콘텐츠를 관리하는 백오피스 데모입니다.`,
    path: '/admin',
    noindex: true,
  });
}

/**
 * 백오피스 첫 화면: 인트로 로딩 → 데모 입장 → 대시보드.
 * 인트로는 탭을 연 뒤 처음 한 번만 보여 줍니다.
 */
export function AdminPage() {
  const entered = useSessionFlag(DEMO_KEY);
  const introSeen = useSessionFlag(INTRO_KEY);
  if (entered) return <AdminDashboard />;
  return (
    <>
      <DemoGate />
      {!introSeen && <AdminIntro onDone={() => setSessionFlag(INTRO_KEY, true)} />}
    </>
  );
}
