import { useEffect, useState } from 'react';

import { leaveDemo } from '@/widgets/admin-shell';

import { loadDashboard } from './load-dashboard';

const MARKUP_URL = '/admin-ref/dashboard.html';

/**
 * 대시보드 본 화면. 마크업은 aintronerd.com 원본 화면의 구조를 그대로 옮기고(문구만 박물관에 맞춤)
 * 정적 파일(public/admin-ref/dashboard.html)로 두어 JS 번들 크기를 늘리지 않습니다.
 * 움직임은 원본 모듈이 그리며, 마크업이 그려진 뒤에 불러옵니다.
 */
export function AdminDashboard() {
  const [markup, setMarkup] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(MARKUP_URL, { signal: controller.signal })
      .then((response) => (response.ok ? response.text() : Promise.reject(new Error('응답 오류'))))
      .then(setMarkup)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          console.error('백오피스 화면을 불러오지 못했습니다.', error);
          setFailed(true);
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (markup === null) return;
    void loadDashboard().catch((error: unknown) => {
      console.error('백오피스 화면 효과를 불러오지 못했습니다.', error);
    });
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest('[data-admin-action="leave"]')) {
        leaveDemo();
        // 원본 모듈이 돌리는 장면을 확실히 멈추도록 문서를 새로 읽습니다.
        window.location.assign('/admin');
      }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [markup]);

  if (failed) {
    return (
      <p role="alert" style={{ padding: 32, color: '#b6cce5' }}>
        백오피스 화면을 불러오지 못했습니다. <a href="/admin">다시 시도</a>
      </p>
    );
  }
  if (markup === null) {
    return (
      <p role="status" style={{ padding: 32, color: '#b6cce5' }}>
        백오피스를 여는 중입니다…
      </p>
    );
  }
  return <div className="fm-ref" dangerouslySetInnerHTML={{ __html: markup }} />;
}
