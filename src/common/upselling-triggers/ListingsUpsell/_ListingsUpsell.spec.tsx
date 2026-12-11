import { fireClickEvent, render, renderWithDesignLanguage, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';
import { ListingUpsellDashboardCard } from './ListingUpsellDashboardCard/ListingUpsellDashboardCard';
import { ListingsUpsellPageSection } from './ListingUpsellPageSection/ListingsUpsellPageSection';

vi.mock('lottie-web', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));
vi.mock('lottie-web/build/player/lottie_light', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));

const cardProps = { total: 34, unlisted: 22, subscriptionName: 'RankingCoach 360' };

describe('ListingsUpsellPageSection', () => {
  test('fills the counts and the plan, the button calls cta', async () => {
    const cta = vi.fn();
    render(
      <ListingsUpsellPageSection
        totalDirectoriesCount={54}
        unlistedDirectoriesCount={22}
        subscriptionName={'RankingCoach 360'}
        cta={cta}
      />,
    );
    expect(screen.getByText(/not found in 22 directories/)).toBeInTheDocument();
    expect(screen.getByText(/Upgrade to RankingCoach 360.*up to 54 top directories/)).toBeInTheDocument();
    expect(screen.getByText('Recommendation')).toBeInTheDocument();
    await fireClickEvent(screen.getByTestId('PageSectionRecommended_Button'));
    expect(cta).toHaveBeenCalledTimes(1);
  });

  test('design language: the accent pill in place of the ribbon', () => {
    renderWithDesignLanguage(
      true,
      <ListingsUpsellPageSection totalDirectoriesCount={54} unlistedDirectoriesCount={22} />,
    );
    expect(screen.getByTestId('PageSectionRecommended_Badge')).toHaveTextContent('Recommended');
  });
});

describe('ListingUpsellDashboardCard', () => {
  test('fills the counts, shows the donut slot, the button calls cta', async () => {
    const cta = vi.fn();
    render(<ListingUpsellDashboardCard {...cardProps} cta={cta} donut={<div data-testid={'donut'} />} />);
    expect(screen.getByText(/not found in 22 directories/)).toBeInTheDocument();
    expect(screen.getByText(/Upgrade to RankingCoach 360.*up to 34 top directories/)).toBeInTheDocument();
    expect(screen.getByTestId('donut')).toBeInTheDocument();
    await fireClickEvent(screen.getByText('Find out how you can get listed'));
    expect(cta).toHaveBeenCalledTimes(1);
  });

  test('without a donut: no donut column', () => {
    const { container } = render(<ListingUpsellDashboardCard {...cardProps} cta={() => {}} />);
    expect(container.querySelector('[class*="right"]')).toBeNull();
  });

  test('loading: the placeholder with the donut placeholder slot, no text and no button', () => {
    render(
      <ListingUpsellDashboardCard
        {...cardProps}
        cta={() => {}}
        isLoading={true}
        donut={<div data-testid={'donut'} />}
        donutPlaceholder={<div data-testid={'donut-placeholder'} />}
      />,
    );
    expect(screen.getByTestId('donut-placeholder')).toBeInTheDocument();
    expect(screen.queryByTestId('donut')).toBeNull();
    expect(screen.queryByText(/not found in/)).toBeNull();
    expect(screen.queryByText('Find out how you can get listed')).toBeNull();
  });
});
