import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import { saveWorkEdit } from '@/entities/work';

import { clearSessionMemory, DEMO_KEY, setSessionFlag } from '../model/session-flag';
import { AdminFrame } from './admin-frame';

afterEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  clearSessionMemory();
});

describe('AdminFrame', () => {
  it('데모에 입장하지 않았다면 내용 대신 입장 화면을 보여 주고, 버튼으로 들어간다', async () => {
    const user = userEvent.setup();
    render(
      <AdminFrame current="works">
        <p>목록 내용</p>
      </AdminFrame>,
    );
    expect(screen.queryByText('목록 내용')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: '백오피스 데모' })).toBeInTheDocument();
    expect(screen.getByText(/브라우저에만 저장되고/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '공개 전시실로 돌아가기' })).toHaveAttribute(
      'href',
      '/',
    );

    await user.click(screen.getByRole('button', { name: '관리자로 둘러보기' }));
    expect(screen.getByText('목록 내용')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: '백오피스 메뉴' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '전시 콘텐츠' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('note')).toHaveTextContent('데모입니다');
  });

  it('데모 나가기·초기화는 입장 상태와 저장된 수정을 모두 지운다', async () => {
    const user = userEvent.setup();
    setSessionFlag(DEMO_KEY, true);
    saveWorkEdit('a', { title: '수정' });
    render(
      <AdminFrame current="dashboard">
        <p>내용</p>
      </AdminFrame>,
    );
    expect(screen.getByRole('link', { name: '대시보드' })).toHaveAttribute('aria-current', 'page');
    await user.click(screen.getByRole('button', { name: '데모 나가기·초기화' }));
    expect(screen.getByRole('button', { name: '관리자로 둘러보기' })).toBeInTheDocument();
    expect(window.localStorage.length).toBe(0);
  });
});
