import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { IntroPage, introLinks, meta } from './intro-page';

afterEach(() => {
  // 스크립트를 한 번 불렀다는 표시와 넣은 script 요소를 지워 시험끼리 섞이지 않게 합니다.
  delete document.documentElement.dataset.blackholeIntro;
  document.querySelectorAll('script[src^="/intro-ref/blackhole/"]').forEach((el) => el.remove());
});

describe('IntroPage', () => {
  it('제목, 건너뛰기·입장 링크, 조작 단추를 진짜 링크·버튼으로 보여 준다', () => {
    render(<IntroPage onLeave={() => {}} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Fanatic Museum' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '인트로 건너뛰기' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: '전시실 들어가기' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: '출처' })).toHaveAttribute(
      'href',
      '/intro-ref/blackhole/credits.txt',
    );
    // 조작 화면은 application 안의 캔버스가 초점을 받습니다.
    const stage = screen.getByRole('application', { name: /회전하는 블랙홀/ });
    expect(stage.querySelector('canvas')).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('레퍼런스 스크립트를 원본 순서대로 한 번만 부른다', () => {
    const { rerender } = render(<IntroPage onLeave={() => {}} />);
    rerender(<IntroPage onLeave={() => {}} />);
    const sources = [...document.querySelectorAll('script[src^="/intro-ref/blackhole/"]')].map(
      (el) => el.getAttribute('src'),
    );
    expect(sources).toEqual(
      ['pace', 'sound', 'kerr', 'shaders', 'main'].map((name) => `/intro-ref/blackhole/${name}.js`),
    );
  });

  it('Esc를 누르면 전시실로 나간다', async () => {
    const user = userEvent.setup();
    const onLeave = vi.fn();
    render(<IntroPage onLeave={onLeave} />);
    await user.keyboard('{Escape}');
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  it('화살표와 Enter는 블랙홀 조작에 쓰므로 나가지 않는다', async () => {
    const user = userEvent.setup();
    const onLeave = vi.fn();
    render(<IntroPage onLeave={onLeave} />);
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onLeave).not.toHaveBeenCalled();
  });

  it('출처 창이 열려 있으면 Esc로 나가지 않는다', async () => {
    const user = userEvent.setup();
    const onLeave = vi.fn();
    render(<IntroPage onLeave={onLeave} />);
    // jsdom에는 showModal이 없어 열린 상태만 만듭니다.
    screen.getByRole('dialog', { hidden: true }).setAttribute('open', '');
    await user.keyboard('{Escape}');
    expect(onLeave).not.toHaveBeenCalled();
  });

  it('검색에 싣지 않고, 스타일과 첫 그림을 이 화면에서만 받는다', () => {
    expect(meta()).toContainEqual({ name: 'robots', content: 'noindex' });
    expect(introLinks().map((link) => ('href' in link ? link.href : undefined))).toEqual([
      '/intro-ref/blackhole/intro.css',
      '/intro-ref/blackhole/first.jpg',
      '/intro-ref/blackhole/first-tall.jpg',
    ]);
  });
});
