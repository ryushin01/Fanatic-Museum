import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminIntro, INTRO_DURATION_MS, INTRO_FADE_MS, INTRO_REDUCED_MS } from './admin-intro';

function mockReducedMotion(reduced: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) => ({ matches: reduced, media: query }) as MediaQueryList,
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('AdminIntro', () => {
  beforeEach(() => mockReducedMotion(false));

  it('가운데에 진짜 버튼이 있고 처음부터 초점을 받는다', () => {
    render(<AdminIntro onDone={() => {}} />);
    const button = screen.getByRole('button', { name: '인트로 건너뛰고 아래로 스크롤' });
    expect(button.tagName).toBe('BUTTON');
    expect(button).toHaveFocus();
    expect(screen.getByRole('dialog', { name: '백오피스 불러오는 중' })).toBeInTheDocument();
  });

  it('버튼을 누르면 사라지는 시간이 지난 뒤 끝났다고 알린다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onDone = vi.fn();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<AdminIntro onDone={onDone} />);
    await user.click(screen.getByRole('button', { name: '인트로 건너뛰고 아래로 스크롤' }));
    expect(screen.getByRole('dialog').className).toContain('is-leaving');
    expect(onDone).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(INTRO_FADE_MS));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('Esc로도 바로 들어가고, 가만히 두면 자동으로 넘어간다', () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    const { unmount } = render(<AdminIntro onDone={onDone} />);
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    act(() => vi.advanceTimersByTime(INTRO_FADE_MS));
    expect(onDone).toHaveBeenCalledTimes(1);
    unmount();

    const onAuto = vi.fn();
    render(<AdminIntro onDone={onAuto} />);
    act(() => vi.advanceTimersByTime(INTRO_DURATION_MS - 1));
    expect(onAuto).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    act(() => vi.advanceTimersByTime(INTRO_FADE_MS));
    expect(onAuto).toHaveBeenCalledTimes(1);
  });

  it('움직임 줄이기에서는 짧게 보여 주고 사라지는 전환도 없다', () => {
    mockReducedMotion(true);
    vi.useFakeTimers();
    const onDone = vi.fn();
    render(<AdminIntro onDone={onDone} />);
    act(() => vi.advanceTimersByTime(INTRO_REDUCED_MS));
    act(() => vi.advanceTimersByTime(0));
    expect(onDone).toHaveBeenCalledTimes(1);
    // 움직임이 없으므로 중앙 문구는 첫 문구에 멈춰 있다
    expect(document.querySelector('.hud-cursor')).toBeInTheDocument();
  });

  it('인트로 화면의 장식 HUD는 스크린리더에서 숨긴다', () => {
    const { container } = render(<AdminIntro onDone={() => {}} />);
    expect(container.querySelector('[aria-hidden="true"] .t396')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('불러오는 중');
  });
});
