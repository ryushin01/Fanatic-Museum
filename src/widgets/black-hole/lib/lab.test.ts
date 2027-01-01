import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createLab } from './lab';

afterEach(() => document.body.replaceChildren());

describe('해 보기 묶음', () => {
  it('낱말을 적어 넣으면 접시에 놓고 알린다. 빈칸이면 칸으로 초점을 옮긴다', async () => {
    const user = userEvent.setup();
    const onFeed = vi.fn();
    document.body.append(createLab({}, onFeed).root);
    const input = screen.getByRole('textbox', { name: '블랙홀에 넣을 낱말' });
    await user.click(screen.getByRole('button', { name: '넣기' }));
    expect(input).toHaveFocus();
    expect(onFeed).not.toHaveBeenCalled();
    await user.type(input, ' 아스라다 {Enter}');
    expect(onFeed).toHaveBeenCalledWith(screen.getByText('아스라다'));
    expect(input).toHaveValue('');
  });

  it('접시에는 열 개까지만 둔다', async () => {
    const user = userEvent.setup();
    document.body.append(createLab({}, () => {}).root);
    const input = screen.getByRole('textbox');
    for (let i = 1; i <= 12; i++) await user.type(input, `낱말${i}{Enter}`);
    expect(screen.queryByText('낱말2')).toBeNull();
    expect(screen.getByText('낱말3')).toBeInTheDocument();
  });

  it('해낸 것을 세고, 삼켜진 항목은 건드리지 않는다', async () => {
    const user = userEvent.setup();
    const lab = createLab({}, () => {});
    document.body.append(lab.root);
    expect(screen.getByText('0 / 5')).toBeInTheDocument();
    lab.tick('drag');
    lab.tick('drag');
    expect(screen.getByRole('checkbox', { name: '블랙홀 끌어 보기' })).toBeChecked();
    expect(screen.getByText('1 / 5')).toBeInTheDocument();
    const eat = screen.getByRole('checkbox', { name: '배고픔을 켜고 전시실 먹이기' });
    eat.setAttribute('data-eaten', '');
    lab.tick('eat');
    expect(eat).not.toBeChecked();
    await user.click(screen.getByRole('checkbox', { name: '제목 고쳐 쓰기' }));
    expect(screen.getByText('2 / 5')).toBeInTheDocument();
  });
});
