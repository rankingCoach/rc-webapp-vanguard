import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@test-utils/test-utils';
import { expect, it, vi } from 'vitest';
import { LocalVisibilityVsCompetitorsContent } from './LocalVisibilityVsCompetitorsContent';

it('renders the ranked message with the host markup and literal city name and forwards navigation', () => {
  const onViewInsights = vi.fn();
  render(
    <LocalVisibilityVsCompetitorsContent
      result={{
        kind: 'ranked',
        rank: 1,
        city: '<b>New York</b> & vicinity',
        message: 'You rank <span id="rank_badge">%rank_number%</span> near <strong>%city_name%</strong>.',
      }}
      onViewInsights={onViewInsights}
    />,
  );
  expect(screen.getByText('1')).toHaveAttribute('id', 'rank_badge');
  expect(screen.getByText('<b>New York</b> & vicinity').querySelector('b')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'View insights' }));
  expect(onViewInsights).toHaveBeenCalledOnce();
});

it('renders the host unranked message with optional guidance', () => {
  const result = { kind: 'unranked', message: 'Your business is not ranked.' } as const;
  const { rerender } = render(<LocalVisibilityVsCompetitorsContent result={result} onViewInsights={vi.fn()} />);
  expect(screen.getByText(result.message)).toBeInTheDocument();
  expect(screen.queryByText('Update your business details.')).not.toBeInTheDocument();
  rerender(
    <LocalVisibilityVsCompetitorsContent
      result={{ ...result, suggestion: 'Update your business details.' }}
      onViewInsights={vi.fn()}
    />,
  );
  expect(screen.getByText('Update your business details.')).toBeInTheDocument();
});
