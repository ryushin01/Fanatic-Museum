import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRoutesStub } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { scaleForViewport, scaleToMass } from '../model/motion';

import { BlackHole } from './black-hole';

// 그리는 쪽(WebGL·SVG 필터)은 브라우저에서만 돌므로, 켜고 끄는 부름만 기록합니다.
const engine = {
  setOn: vi.fn(),
  setMass: vi.fn(),
  setSound: vi.fn(),
  relocate: vi.fn(),
  destroy: vi.fn(),
};
const loadEngine = vi.fn(async (...args: unknown[]) => (args.length ? engine : engine));
vi.mock('../lib/load', () => ({ loadEngine: (...args: unknown[]) => loadEngine(...args) }));

function renderAt(path: string) {
  const Stub = createRoutesStub([
    { path: '/', Component: BlackHole },
    { path: '/works', Component: BlackHole },
  ]);
  return render(<Stub initialEntries={[path]} />);
}

function reduceMotion(on: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: on && query.includes('reduce'),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
}

beforeEach(() => {
  reduceMotion(false);
});

afterEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('BlackHole', () => {
  it('홈에서는 처음부터 켜져 있고, 쓸려 들어오며 시작한다', async () => {
    renderAt('/');
    expect(screen.getByRole('button', { name: '블랙홀' })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(engine.setOn).toHaveBeenCalledWith(true, true), { timeout: 3000 });
    // 잡고 옮기는 단추에는 조작 방법이 이름으로 붙어 있습니다.
    expect(
      screen.getByRole('button', { name: '블랙홀. 끌거나 화살표 키로 옮깁니다', hidden: true }),
    ).toBeInTheDocument();
  });

  it('다른 화면에서는 꺼져 있고 코드를 받지 않다가, 단추로 부르면 켜진다', async () => {
    const user = userEvent.setup();
    renderAt('/works');
    const toggle = screen.getByRole('button', { name: '블랙홀' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(loadEngine).not.toHaveBeenCalled();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(engine.setOn).toHaveBeenCalledWith(true, false));
    expect(localStorage.getItem('fm-black-hole')).toBe('on');
  });

  it('끄면 기억해서 홈에서도 꺼진 채로 시작한다', async () => {
    const user = userEvent.setup();
    const first = renderAt('/');
    await waitFor(() => expect(engine.setOn).toHaveBeenCalledWith(true, true), { timeout: 3000 });
    await user.click(screen.getByRole('button', { name: '블랙홀' }));
    await waitFor(() => expect(engine.setOn).toHaveBeenLastCalledWith(false, false));
    expect(localStorage.getItem('fm-black-hole')).toBe('off');
    first.unmount();
    await waitFor(() => expect(engine.destroy).toHaveBeenCalled());

    renderAt('/');
    expect(screen.getByRole('button', { name: '블랙홀' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('켜져 있을 때만 질량 막대와 소리 스위치가 보이고, 질량을 바꾸면 크기가 바뀐다', async () => {
    const { fireEvent } = await import('@testing-library/react');
    renderAt('/');
    await waitFor(() => expect(engine.setOn).toHaveBeenCalledWith(true, true), { timeout: 3000 });
    const mass = screen.getByRole('slider', { name: '질량' });
    // 창 크기에 맞춘 배율의 질량 눈금에서 시작합니다.
    expect(mass).toHaveValue(
      String(scaleToMass(scaleForViewport(window.innerWidth, window.innerHeight))),
    );
    fireEvent.change(mass, { target: { value: '80' } });
    await waitFor(() => expect(engine.setMass).toHaveBeenCalledWith(80));
    expect(mass).toHaveValue('80');
    const sound = screen.getByRole('button', { name: '소리' });
    expect(sound).toHaveAttribute('aria-pressed', 'false');
    // 소리를 켜면 그때 소리 스크립트를 받기 시작합니다.
    fireEvent.click(sound);
    expect(sound).toHaveAttribute('aria-pressed', 'true');
    expect(document.head.querySelector('script[src="/blackhole-ref/sound.js"]')).not.toBeNull();
    document.head.querySelector('script[src="/blackhole-ref/sound.js"]')?.remove();
  });

  it('꺼져 있으면 질량 막대와 소리 스위치는 없다', () => {
    renderAt('/works');
    expect(screen.queryByRole('slider', { name: '질량' })).toBeNull();
    expect(screen.queryByRole('button', { name: '소리' })).toBeNull();
  });

  it('움직임 줄이기에서는 켠 적이 있어도 꺼진 채로 시작하고, 단추로는 켤 수 있다', async () => {
    const user = userEvent.setup();
    reduceMotion(true);
    localStorage.setItem('fm-black-hole', 'on');
    renderAt('/');
    const toggle = screen.getByRole('button', { name: '블랙홀' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(engine.setOn).toHaveBeenCalledWith(true, false));
    expect(loadEngine.mock.lastCall?.[1]).toMatchObject({ reduced: true });
  });
});
