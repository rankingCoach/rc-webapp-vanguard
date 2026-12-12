import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { cardSectionFullWidth } from '@common/CardSection/CardSection';
import { OnlineVisibilityReport } from './OnlineVisibilityReport';

const props = {
  title: 'Online visibility',
  competitorsTitle: 'Local competitors',
  competitors: <p>Competitors map</p>,
};

test('renders both available reports alongside the full-width map and footer', () => {
  render(
    <OnlineVisibilityReport {...props} score={<p>Trend score</p>} rankings={<p>Top rankings</p>}>
      <a href="#insights">View insights</a>
    </OnlineVisibilityReport>,
  );
  expect(screen.getByText('Online visibility')).toBeInTheDocument();
  expect(screen.getByText('Trend score').parentElement).not.toHaveClass(cardSectionFullWidth);
  expect(screen.getByText('Top rankings').parentElement).not.toHaveClass(cardSectionFullWidth);
  expect(screen.getByTestId('presence-insights-competitors')).toHaveClass(cardSectionFullWidth);
  expect(screen.getByRole('link', { name: 'View insights' })).toBeInTheDocument();
});

test('expands one report and omits the row when neither feature is available', () => {
  const { rerender } = render(<OnlineVisibilityReport {...props} rankings={<p>Top rankings</p>} />);
  expect(screen.getByText('Top rankings').parentElement).toHaveClass(cardSectionFullWidth);
  expect(screen.queryByText('Trend score')).not.toBeInTheDocument();
  rerender(<OnlineVisibilityReport {...props} />);
  expect(screen.queryByText('Top rankings')).not.toBeInTheDocument();
  expect(screen.getByText('Competitors map')).toBeInTheDocument();
});
