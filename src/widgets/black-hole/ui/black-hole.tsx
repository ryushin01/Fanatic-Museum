import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react';
import { useLocation } from 'react-router';

import { prefersReducedMotion } from '@/shared/lib';

import { isAutomatic, setBlackHole, useBlackHoleOn } from '../model/hole-state';
import { readChoice, startsOn } from '../model/preference';
import { canRun } from '../model/support';

/** 단추 줄·안내·본체는 처음 켤 때만 받습니다. 못 받으면(연결 끊김) 꺼진 것으로 되돌립니다. */
const Room = lazy(() =>
  import('./black-hole-room').then(
    (room): { default: ComponentType } => ({ default: room.BlackHoleRoom }),
    () => {
      setBlackHole(false, { remember: false });
      return { default: () => null };
    },
  ),
);

/**
 * 블랙홀 화면 요소가 모든 화면에 실리는 부분: 홈에서 스스로 켜고, 켜졌으면 나머지를 부릅니다.
 * 사용자가 고르지 않았으면 홈을 떠날 때 끕니다.
 */
export function BlackHole() {
  const on = useBlackHoleOn();
  const [called, setCalled] = useState(false);
  if (on && !called) setCalled(true);
  const home = useLocation().pathname === '/';

  useEffect(() => {
    if (!home && isAutomatic()) {
      setBlackHole(false, { remember: false });
      return;
    }
    // 첫 화면이 다 그려진 뒤 한가할 때 정합니다. 그릴 수 있는 브라우저에는 requestIdleCallback도 있습니다.
    if (!window.requestIdleCallback) return;
    const idle = window.requestIdleCallback(
      () => {
        const start = { stored: readChoice(), reduced: prefersReducedMotion(), home };
        // 켠 것을 기억하고 있었으면 사용자가 고른 것이라, 다른 화면에서도 그대로 둡니다.
        if (startsOn(start) && canRun()) setBlackHole(true, { remember: start.stored === 'on' });
      },
      { timeout: 1500 },
    );
    return () => window.cancelIdleCallback(idle);
  }, [home]);

  return called ? (
    <Suspense>
      <Room />
    </Suspense>
  ) : null;
}
