import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { ReputationReviewSourcesList } from './ReputationReviewSourcesList';

const groups = [
  { id: 'group-one', title: 'Review providers', items: [<p key="google">Google</p>, <p key="facebook">Facebook</p>] },
  { id: 'hidden-group', title: 'Empty group', items: [] },
];

test('preserves panel rows and titles and renders one surface per source in cards layout', () => {
  const { rerender } = render(<ReputationReviewSourcesList groups={groups} />);
  expect(screen.getByText('Review providers')).toBeInTheDocument();
  expect(screen.getByText('Google')).toBeInTheDocument();
  expect(screen.queryByTestId('ReputationReviewSources_SourceCard')).not.toBeInTheDocument();

  rerender(<ReputationReviewSourcesList layout="cards" groups={groups} />);
  expect(screen.getAllByTestId('ReputationReviewSources_SourceCard')).toHaveLength(2);
  expect(screen.queryByText('Empty group')).not.toBeInTheDocument();
});

test('presents loading before failure and failure before empty without rendering source rows', () => {
  const states = { groups, loading: <p>Loading sources</p>, failure: <p>Retry sources</p>, empty: <p>No review sources found</p> };
  const { rerender } = render(<ReputationReviewSourcesList {...states} />);
  expect(screen.getByText('Loading sources')).toBeInTheDocument();
  expect(screen.queryByText('Google')).not.toBeInTheDocument();
  rerender(<ReputationReviewSourcesList {...states} loading={undefined} />);
  expect(screen.getByText('Retry sources')).toBeInTheDocument();
  expect(screen.queryByTestId('review-sources-empty')).not.toBeInTheDocument();
  rerender(<ReputationReviewSourcesList {...states} loading={undefined} failure={undefined} />);
  expect(screen.getByTestId('review-sources-empty')).toHaveTextContent('No review sources found');
});
