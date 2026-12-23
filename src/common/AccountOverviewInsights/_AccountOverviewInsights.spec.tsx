import { render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';

import { AccountOverviewInsights } from './AccountOverviewInsights';

const slots = {
  labels: { performance: 'Ads Display Performance', budget: 'Ads budget', taxes: 'Taxes, fees and corrections' },
  header: <div>Dates</div>,
  summary: <div>Summary figures</div>,
  upsell: <button type="button">Upgrade</button>,
  performance: <div>Performance chart</div>,
  keywords: <div>Keywords report</div>,
  searchTerms: <div>Search terms report</div>,
  budget: <div>Budget totals</div>,
  taxes: <div>Taxes totals</div>,
};

test('renders the panel layout with figures, upsell, and reports', () => {
  render(<AccountOverviewInsights {...slots} />);
  expect(screen.getByText('Dates')).toBeInTheDocument();
  expect(screen.getByText('Summary figures')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Upgrade' })).toBeInTheDocument();
  expect(screen.getByText('Performance chart')).toBeInTheDocument();
  expect(screen.getByText('Taxes totals')).toBeInTheDocument();
});

test('wraps card reports and removes the upsell for an exported report', () => {
  render(<AccountOverviewInsights {...slots} layout="cards" isReport />);
  expect(within(screen.getByTestId('ga-report-performance')).getByText('Ads Display Performance')).toBeInTheDocument();
  expect(within(screen.getByTestId('ga-report-budget')).getByText('Budget totals')).toBeInTheDocument();
  expect(within(screen.getByTestId('ga-report-taxes')).getByText('Taxes totals')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Upgrade' })).not.toBeInTheDocument();
});

test('leaves the performance report without a card of its own: the chart brings one', () => {
  render(<AccountOverviewInsights {...slots} layout="cards" />);
  expect(screen.getByTestId('ga-report-performance').querySelector('[data-slot="surface-card"]')).toBeNull();
  expect(screen.getByTestId('ga-report-budget').querySelector('[data-slot="surface-card"]')).not.toBeNull();
});
