import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import { ReputationYouVsCompetitors } from './ReputationYouVsCompetitors';

const props = {
  ownRanking: { position: 2, text: 'You are ranking <span id="rank_badge">2</span>.' },
  ownRating: 4.2,
  bestInClassRating: 4.8,
  cardTitle: 'You vs Competitors',
};

describe('ReputationYouVsCompetitors', () => {
  test('shows a loading placeholder in place of the card', () => {
    const { container } = render(<ReputationYouVsCompetitors {...props} isLoading />);
    expect(container.querySelector('[data-slot="skeleton"]')).toBeInTheDocument();
    expect(screen.queryByText(props.cardTitle)).not.toBeInTheDocument();
  });

  test('renders host copy and shows only supplied review sources when ratings are hidden', () => {
    render(
      <ReputationYouVsCompetitors
        {...props}
        ownRanking={{ position: 0, text: 'No ranking yet', unranked: true }}
        hideRatingComparison
        reviewSources={<p>Google</p>}
        footer={<button type="button">View insights</button>}
      />,
    );
    expect(screen.getByText('No ranking yet')).toBeInTheDocument();
    expect(screen.getByText('Google')).toBeInTheDocument();
    expect(screen.queryByText('Your avg. rating')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View insights' })).toBeInTheDocument();
  });

  test('renders compact card content without the dashboard wrapper or footer', () => {
    render(
      <ReputationYouVsCompetitors
        {...props}
        layout="cards"
        useDashboardCard={false}
        footer={<button type="button">View insights</button>}
      />,
    );
    expect(screen.queryByText(props.cardTitle)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View insights' })).not.toBeInTheDocument();
    expect(screen.getByText(/You are ranking/)).toBeInTheDocument();
  });
});

test('omits a first-place competitor sentence with an empty name', () => {
  const { rerender } = render(
    <ReputationYouVsCompetitors
      {...props}
      competitorRanking={{ position: 1, name: '', text: '<span id="rank_badge">1</span> ranking is <strong></strong>' }}
    />,
  );
  expect(screen.queryByText(/ranking is/)).not.toBeInTheDocument();

  rerender(
    <ReputationYouVsCompetitors
      {...props}
      competitorRanking={{ position: 1, name: 'Top Competitor', text: '<span id="rank_badge">1</span> ranking is <strong>Top Competitor</strong>' }}
    />,
  );
  expect(screen.getByText('Top Competitor')).toBeInTheDocument();
});
