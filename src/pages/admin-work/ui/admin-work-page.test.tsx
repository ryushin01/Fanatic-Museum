import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRoutesStub } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { makeWork } from '@/shared/lib/test/fixtures';
import { clearSessionMemory, DEMO_KEY, setSessionFlag } from '@/widgets/admin-shell';

import { AdminWorkPage } from './admin-work-page';

const work = makeWork({
  slug: 'fate',
  number: 4,
  title: 'Fate 시리즈',
  categories: ['game'],
  summary: '성배전쟁 이야기.',
  firstReleased: 2004,
  related: ['saekano'],
});

function renderPage() {
  setSessionFlag(DEMO_KEY, true);
  const Stub = createRoutesStub([
    {
      path: '/admin/works/:slug',
      Component: AdminWorkPage,
      loader: () => ({ work }),
      HydrateFallback: () => null,
    },
  ]);
  return render(<Stub initialEntries={['/admin/works/fate']} />);
}

afterEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  clearSessionMemory();
  vi.restoreAllMocks();
});

describe('AdminWorkPage', () => {
  it('상세 정보와 공개 사이트 링크를 보여 준다', async () => {
    renderPage();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fate 시리즈' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '공개 페이지 보기' })).toHaveAttribute(
      'href',
      '/works/fate',
    );
    expect(screen.getByRole('link', { name: 'saekano' })).toHaveAttribute(
      'href',
      '/admin/works/saekano',
    );
    expect(screen.getByRole('link', { name: /전시 콘텐츠로/ })).toHaveAttribute(
      'href',
      '/admin/works',
    );
  });

  it('제목을 비우고 저장하면 오류를 연결하고 그 칸으로 초점을 옮긴다', async () => {
    const user = userEvent.setup();
    renderPage();
    const title = await screen.findByRole('textbox', { name: '제목(필수)' });
    await user.clear(title);
    await user.type(screen.getByRole('textbox', { name: '처음 나온 해' }), '19a');
    await user.click(screen.getByRole('button', { name: '저장' }));

    expect(title).toBeInvalid();
    expect(title).toHaveAccessibleDescription('제목을 입력해 주세요.');
    expect(title).toHaveFocus();
    expect(screen.getByRole('textbox', { name: '처음 나온 해' })).toBeInvalid();
    expect(screen.queryByText(/저장했습니다/)).not.toBeInTheDocument();
  });

  it('저장하면 이 브라우저에 남고, 되돌리면 원래 내용으로 돌아간다', async () => {
    const user = userEvent.setup();
    renderPage();
    const title = await screen.findByRole('textbox', { name: '제목(필수)' });
    await user.clear(title);
    await user.type(title, 'Fate 개정판');
    await user.selectOptions(screen.getByRole('combobox', { name: '공개 상태' }), '초안');
    await user.click(screen.getByRole('button', { name: '저장' }));

    expect(await screen.findByText(/저장했습니다/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Fate 개정판' })).toBeInTheDocument();
    expect(window.localStorage.getItem('fm-admin-work-edits')).toContain('Fate 개정판');

    await user.click(screen.getByRole('button', { name: '이 소장품 수정 되돌리기' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Fate 시리즈' })).toBeInTheDocument();
    expect(screen.getByText(/수정을 되돌려/)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '이 소장품 수정 되돌리기' }),
    ).not.toBeInTheDocument();
  });

  it('저장소를 쓸 수 없으면 저장하지 못했다고 알린다', async () => {
    const user = userEvent.setup();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    renderPage();
    await user.click(await screen.findByRole('button', { name: '저장' }));
    expect(await screen.findByText(/저장할 수 없습니다/)).toBeInTheDocument();
  });
});
