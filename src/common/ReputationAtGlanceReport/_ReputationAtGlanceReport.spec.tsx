import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { ReputationAtGlanceReport } from './ReputationAtGlanceReport';

const args = {
  title: 'Your rating at a glance',
  analysisTitle: 'Your Google business profile analysis',
  gauge: <p>Profile gauge</p>,
  table: <p>Comparison report</p>,
  ranking: <p>Competitor ranking</p>,
  description: <p>Review summary</p>,
};

test('classic section preserves the heading, report slots and insights action', () => {
  const onInsights = vi.fn();
  render(<ReputationAtGlanceReport {...args} sectionHeaderVisible insights={{ label: 'View insights', onClick: onInsights }} />);
  expect(screen.getByText(args.title)).toBeInTheDocument();
  expect(screen.getByText(args.analysisTitle)).toBeInTheDocument();
  for (const copy of ['Profile gauge', 'Comparison report', 'Competitor ranking', 'Review summary']) {
    expect(screen.getByText(copy)).toBeInTheDocument();
  }
  fireEvent.click(screen.getByRole('button', { name: 'View insights' }));
  expect(onInsights).toHaveBeenCalledOnce();
});

test('cards keep the analysis heading while loading and reveal only available report cards', () => {
  const { rerender } = render(
    <ReputationAtGlanceReport
      {...args}
      layout="cards"
      isLoading
      loadingCards={{ description: <p>Loading summary</p>, ranking: <p>Loading ranking</p>, gauge: <p>Loading gauge</p>, table: <p>Loading comparison</p> }}
    />,
  );
  expect(screen.getByText(args.analysisTitle)).toBeInTheDocument();
  expect(screen.getByText('Loading ranking')).toBeInTheDocument();
  expect(screen.getByText('Loading comparison')).toBeInTheDocument();
  expect(screen.queryByText('Comparison report')).not.toBeInTheDocument();
  rerender(<ReputationAtGlanceReport {...args} layout="cards" ranking={undefined} table={undefined} />);
  expect(screen.getByText('Profile gauge')).toBeInTheDocument();
  expect(screen.queryByTestId('ReputationAtGlanceReport_RankingCard')).not.toBeInTheDocument();
  expect(screen.queryByText('Loading comparison')).not.toBeInTheDocument();
});
