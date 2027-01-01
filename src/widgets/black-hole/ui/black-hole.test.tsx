import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { setBlackHole } from '../model/hole-state';

import { BlackHole } from './black-hole';
import { BlackHoleSwitch } from './black-hole-switch';

// jsdom에는 그리는 기능이 없어, 켜면 늘 안내가 나옵니다. 실제로 굽는 모습은 E2E가 봅니다.
function renderSite() {
  return render(
    <MemoryRouter>
      <BlackHoleSwitch />
      <BlackHole />
    </MemoryRouter>,
  );
}

beforeEach(() => localStorage.clear());
afterEach(() => act(() => setBlackHole(false, { remember: false })));

describe('블랙홀(그릴 수 없는 브라우저)', () => {
  it('켜기 전에는 아무것도 보이지 않는다', () => {
    renderSite();
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.getByRole('button', { name: '블랙홀 켜기' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('켜면 안내로 초점이 가고, 영상과 볼 수 있는 방법이 나온다', async () => {
    const user = userEvent.setup();
    renderSite();
    await user.click(screen.getByRole('button', { name: '블랙홀 켜기' }));
    const notice = await screen.findByRole('region', { name: 'Fanatic Museum' });
    expect(notice).toHaveFocus();
    expect(notice).toHaveTextContent('Chrome이나 Edge 157 이상에서 볼 수 있습니다.');
    expect(screen.getByLabelText(/블랙홀 영상/)).toHaveAttribute('src', '/blackhole-ref/loop.mp4');
    expect(localStorage.getItem('fm-black-hole')).toBe('on');
  });

  it('Esc나 닫기로 닫으면 켠 단추로 초점이 돌아간다', async () => {
    const user = userEvent.setup();
    renderSite();
    await user.click(screen.getByRole('button', { name: '블랙홀 켜기' }));
    await screen.findByRole('region');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region')).toBeNull();
    const toggle = screen.getByRole('button', { name: '블랙홀 켜기' });
    expect(toggle).toHaveFocus();
    await user.click(toggle);
    await user.click(screen.getByRole('button', { name: '블랙홀 안내 닫기' }));
    expect(screen.queryByRole('region')).toBeNull();
    expect(localStorage.getItem('fm-black-hole')).toBe('off');
  });
});
