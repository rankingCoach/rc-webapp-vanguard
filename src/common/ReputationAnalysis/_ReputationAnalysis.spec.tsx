import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { ReputationAnalysis } from './ReputationAnalysis';

test('renders nothing when unavailable and preserves the pending and ready views', () => {
  const onViewInsights = vi.fn();
  const base = { topic: <p>Review summary</p>, onViewInsights };
  const { rerender } = render(<ReputationAnalysis {...base} state="unavailable" />);
  expect(screen.queryByText('Review summary')).not.toBeInTheDocument();

  rerender(<ReputationAnalysis {...base} state="pending" layout="cards" />);
  expect(screen.getByTestId('ReputationAnalysis_Card')).toHaveTextContent('Insights on the way');
  expect(screen.queryByText('Review summary')).not.toBeInTheDocument();

  rerender(<ReputationAnalysis {...base} state="ready" />);
  expect(screen.getByText('Your current overall reputation analysis')).toBeVisible();
  expect(screen.getByText('Review summary')).toBeVisible();
  screen.getByRole('button', { name: 'View insights' }).click();
  expect(onViewInsights).toHaveBeenCalledOnce();
});
