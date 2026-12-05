import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRoutesStub } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';

import { saveWorkEdit } from '@/entities/work';
import { makeWork } from '@/shared/lib/test/fixtures';
import { clearSessionMemory, DEMO_KEY, setSessionFlag } from '@/widgets/admin-shell';

import { AdminWorksPage } from './admin-works-page';

const works = [
  makeWork({ slug: 'sao', number: 1, title: '소드 아트 온라인', categories: ['light-novel'] }),
  makeWork({ slug: 'breaker', number: 2, title: '브레이커', categories: ['comic'] }),
  makeWork({ slug: 'ff', number: 3, title: '파이널 판타지', categories: ['game'] }),
];

function renderPage() {
  setSessionFlag(DEMO_KEY, true);
  const Stub = createRoutesStub([
    {
      path: '/admin/works',
      Component: AdminWorksPage,
      loader: () => ({ works }),
      HydrateFallback: () => null,
    },
  ]);
  return render(<Stub initialEntries={['/admin/works']} />);
}

afterEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  clearSessionMemory();
});

describe('AdminWorksPage', () => {
  it('소장품을 번호순 표로 보여 주고 제목은 편집 화면으로 가는 링크다', async () => {
    renderPage();
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(3);
    expect(within(rows[0]!).getByRole('link', { name: '소드 아트 온라인' })).toHaveAttribute(
      'href',
      '/admin/works/sao',
    );
    expect(screen.getByRole('status')).toHaveTextContent('소장품 3점');
  });

  it('검색·분류·상태로 거르고 결과 수를 알린다', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('table');
    await user.type(screen.getByRole('searchbox', { name: /검색/ }), '브레');
    expect(screen.getByRole('status')).toHaveTextContent('소장품 3점 중 1점');
    expect(screen.getAllByRole('row')).toHaveLength(2);

    await user.clear(screen.getByRole('searchbox'));
    await user.selectOptions(screen.getByRole('combobox', { name: '분류' }), 'game');
    expect(screen.getByRole('link', { name: '파이널 판타지' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '브레이커' })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: '상태' }), '숨김');
    expect(screen.getByText('조건에 맞는 소장품이 없습니다.')).toBeInTheDocument();
  });

  it('브라우저에 저장된 수정(제목·상태)을 목록에 반영하고 수정함 표시를 단다', async () => {
    saveWorkEdit('sao', { title: '새 제목', status: '초안' });
    renderPage();
    expect(await screen.findByRole('link', { name: '새 제목' })).toBeInTheDocument();
    expect(screen.getByText('수정함')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getByText('초안')).toBeInTheDocument();
  });
});
