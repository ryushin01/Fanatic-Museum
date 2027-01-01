import { render, screen, within } from '@testing-library/react';
import { createRoutesStub } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';

import { clearSessionMemory, DEMO_KEY, setSessionFlag } from '@/widgets/admin-shell';

import { countByCategory } from '../model/stats';
import { AdminStatsPage } from './admin-stats-page';

afterEach(() => {
  window.sessionStorage.clear();
  clearSessionMemory();
});

describe('AdminStatsPage', () => {
  it('전체 수와 분류별 수·비율을 표로 보여 주고, 없는 분류도 0으로 보여 준다', async () => {
    setSessionFlag(DEMO_KEY, true);
    const stats = countByCategory([
      { categories: ['game', 'animation'] },
      { categories: ['comic'] },
      { categories: ['comic'] },
    ]);
    const Stub = createRoutesStub([
      {
        path: '/admin/stats',
        Component: AdminStatsPage,
        loader: () => stats,
        HydrateFallback: () => null,
      },
    ]);
    render(<Stub initialEntries={['/admin/stats']} />);
    expect(await screen.findByText(/전체/, { selector: 'p' })).toHaveTextContent('전체 3점');
    const row = (name: string) => screen.getByRole('row', { name: new RegExp(`^${name} `) });
    expect(
      within(row('만화·웹툰'))
        .getAllByRole('cell')
        .map((c) => c.textContent),
    ).toEqual(['2점', '66.7%', '2점']);
    expect(row('애니메이션')).toHaveTextContent('애니메이션0점0%1점');
    expect(row('피규어')).toHaveTextContent('피규어0점0%0점');
    expect(screen.getByRole('link', { name: '소장품 통계' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});
