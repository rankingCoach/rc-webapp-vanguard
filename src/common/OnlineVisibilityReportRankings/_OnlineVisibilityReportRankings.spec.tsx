import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';

import { OnlineVisibilityReportRankings } from './OnlineVisibilityReportRankings';

const props = {
  title: 'Top rankings', keywordLabel: 'Keyword', positionLabel: 'Position', emptyLabel: 'No rankings available',
  maps: { label: 'Google Maps', keywords: [{ name: 'bakery', position: 4, delta: 0 }] },
  organic: { label: 'Google Organic Search', keywords: [{ name: 'pastry', position: '>100', delta: 5 }] },
};

test('switches platforms and preserves nonnumeric positions', async () => {
  render(<OnlineVisibilityReportRankings {...props} layout="tabs" />);
  expect(screen.getByText('bakery')).toBeInTheDocument();
  expect(screen.queryByText('pastry')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('tab', { name: /Google Organic Search/ }));
  const table = within(screen.getByTestId('PresenceRankings_OrganicTable'));
  expect(table.getByRole('rowheader', { name: 'pastry' })).toBeVisible();
  expect(table.getByText('>100')).toBeVisible();
  expect(screen.queryByText('bakery')).not.toBeInTheDocument();
});

test('suppresses the entire view when unavailable and delegates missing-website content', () => {
  const missingWebsite = <button type="button">Add website</button>;
  const { rerender } = render(<OnlineVisibilityReportRankings {...props} unavailable missingWebsite={missingWebsite} />);
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  rerender(<OnlineVisibilityReportRankings {...props} missingWebsite={missingWebsite} />);
  expect(screen.getByRole('button', { name: 'Add website' })).toBeInTheDocument();
  expect(screen.queryByText('Top rankings')).not.toBeInTheDocument();
});

test('shows both platforms without the title or selector when the header is hidden', () => {
  render(<OnlineVisibilityReportRankings {...props} hideHeader locationSelector={<button type="button">Location</button>} />);
  expect(screen.getByRole('table', { name: 'Google Maps' })).toBeInTheDocument();
  expect(screen.getByRole('table', { name: 'Google Organic Search' })).toBeInTheDocument();
  expect(screen.queryByText('Top rankings')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Location' })).not.toBeInTheDocument();
});
