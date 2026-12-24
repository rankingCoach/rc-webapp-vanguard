import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';

import { InsightsSummary } from './InsightsSummary';

const metrics = [
  { testId: 'ga-figure-clicks', text: 'Clicks', value: '12', infoText: 'How often someone clicked.' },
  { testId: 'ga-figure-impressions', text: 'Impressions', value: '50', infoText: 'How often an ad appears.' },
];
const error = {
  title: 'Something went wrong',
  text: 'Please try again later.',
  retryLabel: 'Try again',
};

describe('InsightsSummary', () => {
  test('renders metrics, preserves supplied display values and hides help in reports', async () => {
    const { container } = render(<InsightsSummary metrics={metrics} isReport />);
    expect(within(screen.getByTestId('ga-figure-clicks')).getByText('12')).toBeInTheDocument();
    expect(within(screen.getByTestId('ga-figure-impressions')).getByText('50')).toBeInTheDocument();
    await waitFor(() => expect(container.querySelector('[data-slot="info-icon"]')).toBeNull());
  });

  test('renders loading placeholders with the metric labels', () => {
    const { container } = render(<InsightsSummary metrics={metrics} isLoading />);
    expect(screen.getByText('Clicks')).toBeInTheDocument();
    expect(screen.queryByText('12')).not.toBeInTheDocument();
    expect(container.querySelectorAll('[data-slot="small-loader"]')).toHaveLength(2);
  });

  test('shows the error block with retry below the figures', async () => {
    const onRetry = vi.fn();
    render(
      <InsightsSummary metrics={metrics.map((metric) => ({ ...metric, value: '–' }))} error={{ ...error, onRetry }} />,
    );
    expect(screen.getAllByText('–')).toHaveLength(2);
    expect(screen.getByTestId('ga-insights-error')).toHaveTextContent('Something went wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
