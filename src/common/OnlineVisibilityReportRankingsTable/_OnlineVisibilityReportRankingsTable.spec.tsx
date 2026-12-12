import { render, screen, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import { OnlineVisibilityReportRankingsTable } from './OnlineVisibilityReportRankingsTable';

const props = {
  title: 'Search rankings',
  columnLabel: 'Keyword',
  tableLabel: 'Search positions',
  keywords: [
    { name: 'bakery', position: 4, delta: 0 },
    { name: 'pastry shop', position: 2, delta: 3 },
    { name: 'cake', position: 8, delta: -2, isBlurred: true },
    { name: 'hidden phrase', position: 3, delta: 1, isHidden: true },
  ],
};

describe('OnlineVisibilityReportRankingsTable', () => {
  test('shows the title, header, keyword, position and both signed changes', () => {
    render(<OnlineVisibilityReportRankingsTable {...props} locationName="London" />);
    expect(screen.getByText('Search rankings')).toBeInTheDocument();
    expect(screen.getByText('London')).toBeInTheDocument();
    const table = within(screen.getByRole('table', { name: 'Search positions' }));
    expect(table.getByRole('columnheader', { name: 'Keyword' })).toBeInTheDocument();
    const [steady, up, down] = table.getAllByRole('row').slice(1);
    expect(within(steady).getByRole('cell', { name: 'bakery' })).toBeInTheDocument();
    expect(within(steady).getByRole('cell', { name: '4' })).toBeInTheDocument();
    expect(steady.querySelector('.keyword-ranking-position-badge')).toBeNull();
    expect(up.querySelector('.keyword-ranking-position-badge')).toHaveTextContent(/\+\s*3/);
    expect(down.querySelector('.keyword-ranking-position-badge')).toHaveTextContent('-2');
    expect(table.queryByText('hidden phrase')).not.toBeInTheDocument();
  });

  test.each(['pending', 'empty'] as const)('shows the placeholder for a %s table', (state) => {
    const { container } = render(<OnlineVisibilityReportRankingsTable
      {...props}
      keywords={state === 'empty' ? [] : props.keywords}
      isLoading={state === 'pending'}
    />);
    expect(screen.getByText('Search rankings')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(5);
  });
});
