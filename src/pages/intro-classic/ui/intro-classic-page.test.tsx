import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRoutesStub } from 'react-router';
import { describe, expect, it } from 'vitest';

import { IntroClassicPage, meta } from './intro-classic-page';

function renderIntro() {
  const Stub = createRoutesStub([
    { path: '/intro/classic', Component: IntroClassicPage },
    { path: '/', Component: () => <p>전시실 첫 화면</p> },
    { path: '/works', Component: () => <p>소장품 목록</p> },
  ]);
  return render(<Stub initialEntries={['/intro/classic']} />);
}

describe('IntroClassicPage', () => {
  it('제목과 건너뛰기·입장 수단을 진짜 링크·버튼으로 보여 준다', async () => {
    renderIntro();
    expect(await screen.findByRole('heading', { level: 1, name: 'Fanatic Museum' })).toBeVisible();
    expect(screen.getByRole('link', { name: '인트로 건너뛰기' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: '전시실 들어가기' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: '소장품 찾아보기' })).toHaveAttribute('href', '/works');
    expect(screen.getByRole('button', { name: /Press.*to continue/ })).toBeEnabled();
  });

  it('Esc를 누르면 전시실 첫 화면으로 간다', async () => {
    const user = userEvent.setup();
    renderIntro();
    await screen.findByRole('heading', { level: 1 });
    await user.keyboard('{Escape}');
    expect(await screen.findByText('전시실 첫 화면')).toBeInTheDocument();
  });

  it('아래쪽 화살표와 계속 버튼으로도 전시실 첫 화면으로 간다', async () => {
    const user = userEvent.setup();
    const first = renderIntro();
    await screen.findByRole('heading', { level: 1 });
    await user.keyboard('{ArrowDown}');
    expect(await screen.findByText('전시실 첫 화면')).toBeInTheDocument();
    first.unmount();

    renderIntro();
    await user.click(await screen.findByRole('button', { name: /Press.*to continue/ }));
    expect(await screen.findByText('전시실 첫 화면')).toBeInTheDocument();
  });

  it('검색에 싣지 않는다', () => {
    expect(meta()).toContainEqual({ name: 'robots', content: 'noindex' });
  });
});
