import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { saveWorkEdit } from '@/entities/work';
import { clearSessionMemory, DEMO_KEY, INTRO_KEY, setSessionFlag } from '@/widgets/admin-shell';

import { AdminDashboard } from './admin-dashboard';
import { AdminPage } from './admin-page';

const MARKUP =
  '<main id="main"><p>대시보드 마크업</p><footer><button type="button" data-admin-action="leave">데모 나가기</button></footer></main>';

function mockFetch(response: Response) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
}

beforeEach(() => {
  // 원본 모듈(concept.js)은 jsdom에서 돌지 않으므로 script 로드는 바로 성공한 것으로 둡니다.
  vi.spyOn(HTMLScriptElement.prototype, 'src', 'set').mockImplementation(function (
    this: HTMLScriptElement,
  ) {
    queueMicrotask(() => this.dispatchEvent(new Event('load')));
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.sessionStorage.clear();
  window.localStorage.clear();
  clearSessionMemory();
  document.querySelectorAll('script[type="module"]').forEach((node) => node.remove());
});

describe('AdminDashboard', () => {
  it('마크업을 받아 그린 뒤 원본 모듈을 한 번 불러온다', async () => {
    mockFetch(new Response(MARKUP));
    render(<AdminDashboard />);
    expect(screen.getByRole('status')).toHaveTextContent('여는 중');
    expect(await screen.findByText('대시보드 마크업')).toBeInTheDocument();
    await waitFor(() =>
      expect(document.querySelectorAll('script[type="module"]').length).toBeGreaterThan(0),
    );
  });

  it('마크업을 받지 못하면 다시 시도 링크가 있는 안내를 보여 준다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetch(new Response('', { status: 500 }));
    render(<AdminDashboard />);
    expect(await screen.findByRole('alert')).toHaveTextContent('불러오지 못했습니다');
    expect(screen.getByRole('link', { name: '다시 시도' })).toHaveAttribute('href', '/admin');
  });

  it('데모 나가기를 누르면 입장 상태와 저장된 수정을 지우고 첫 화면을 새로 연다', async () => {
    const user = userEvent.setup();
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    setSessionFlag(DEMO_KEY, true);
    saveWorkEdit('a', { title: '수정' });
    mockFetch(new Response(MARKUP));
    render(<AdminDashboard />);
    await user.click(await screen.findByRole('button', { name: '데모 나가기' }));
    expect(assign).toHaveBeenCalledWith('/admin');
    expect(window.sessionStorage.getItem(DEMO_KEY)).toBeNull();
    expect(window.localStorage.length).toBe(0);
  });
});

describe('AdminPage', () => {
  it('처음에는 인트로와 입장 화면, 인트로를 본 뒤에는 입장 화면만 보여 준다', () => {
    const first = render(<AdminPage />);
    expect(screen.getByRole('dialog', { name: '백오피스 불러오는 중' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '관리자로 둘러보기' })).toBeInTheDocument();
    first.unmount();

    setSessionFlag(INTRO_KEY, true);
    render(<AdminPage />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: '백오피스 데모' })).toBeInTheDocument();
  });

  it('입장한 뒤에는 대시보드를 그린다', async () => {
    mockFetch(new Response(MARKUP));
    setSessionFlag(DEMO_KEY, true);
    render(<AdminPage />);
    expect(await screen.findByText('대시보드 마크업')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '관리자로 둘러보기' })).not.toBeInTheDocument();
  });
});
