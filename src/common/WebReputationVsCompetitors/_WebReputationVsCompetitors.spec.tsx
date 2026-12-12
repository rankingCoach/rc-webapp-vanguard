import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { WebReputationVsCompetitors } from './WebReputationVsCompetitors';

test('shows both ratings and forwards the full-card action, then supports inline and loading layouts', () => {
  const values = { ownRating: 4.2, bestInClassRating: 4.7, isLoading: false, onViewInsights: vi.fn() };
  const { rerender } = render(<WebReputationVsCompetitors {...values} />);
  expect(screen.getByText('Comparison with Best in class')).toBeVisible();
  expect(screen.getByTestId('web-reputation-vs-competitors-own-rating')).toHaveTextContent('4,2');
  expect(screen.getByTestId('web-reputation-vs-competitors-best-in-class-rating')).toHaveTextContent('4,7');
  fireEvent.click(screen.getByRole('button', { name: 'View insights' }));
  expect(values.onViewInsights).toHaveBeenCalledOnce();

  rerender(<WebReputationVsCompetitors {...values} isInline isRowLayout />);
  expect(screen.queryByText('Comparison with Best in class')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'View insights' })).not.toBeInTheDocument();

  rerender(<WebReputationVsCompetitors {...values} isLoading />);
  expect(screen.queryByText('Your avg. rating')).not.toBeInTheDocument();
  expect(screen.queryByText('Best In Class rating')).not.toBeInTheDocument();
});
