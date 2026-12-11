import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';
import { ClosedRecommendationCard } from './ClosedRecommendationCard';
import { RecommendationCard } from './RecommendationCard';

const withRights = (rights: Record<string, boolean> | null, ui: React.ReactElement, rightsLoading?: boolean) => (
  <VanguardEnvironmentProvider value={{ rights, rightsLoading }}>{ui}</VanguardEnvironmentProvider>
);

describe('RecommendationCard component tests', () => {
  test('should render', async () => {
    render(<RecommendationCard title="" description="" />);
  });

  test('shows the CTA with the manageReputation right', async () => {
    render(
      withRights(
        { manageReputation: true },
        <RecommendationCard title={'T'} description={'D'} ctaText={'Do it'} ctaOnClick={() => {}} />,
      ),
    );
    expect(await screen.findByTestId('recommendation-card-cta')).toBeInTheDocument();
    expect(screen.queryByText(/You don't have permission/)).toBeNull();
  });

  test('shows the permission notice when the host supplies rights without manageReputation', async () => {
    render(
      withRights({ manageReputation: false }, <RecommendationCard title={'T'} description={'D'} ctaText={'Do it'} />),
    );
    expect(await screen.findByText(/You don't have permission/)).toBeInTheDocument();
    expect(screen.queryByTestId('recommendation-card-cta')).toBeNull();
  });

  test('shows the permission notice when the supplied rights omit manageReputation', async () => {
    render(withRights({}, <RecommendationCard title={'T'} description={'D'} ctaText={'Do it'} />));
    expect(await screen.findByText(/You don't have permission/)).toBeInTheDocument();
    expect(screen.queryByTestId('recommendation-card-cta')).toBeNull();
  });

  test('standalone (no provider, rights unknown): the CTA shows as in Vanguard 4.0', async () => {
    render(<RecommendationCard title={'T'} description={'D'} ctaText={'Do it'} ctaOnClick={() => {}} />);
    expect(await screen.findByTestId('recommendation-card-cta')).toBeInTheDocument();
    expect(screen.queryByText(/You don't have permission/)).toBeNull();
  });

  test('rights loading (app provider, rights null): the warning, as rc-webapp classic', async () => {
    render(withRights(null, <RecommendationCard title={'T'} description={'D'} ctaText={'Do it'} />, true));
    expect(await screen.findByText(/You don't have permission/)).toBeInTheDocument();
    expect(screen.queryByTestId('recommendation-card-cta')).toBeNull();
  });

  test('app provider with rights null and not loading: the CTA shows', async () => {
    render(
      withRights(null, <RecommendationCard title={'T'} description={'D'} ctaText={'Do it'} ctaOnClick={() => {}} />),
    );
    expect(await screen.findByTestId('recommendation-card-cta')).toBeInTheDocument();
  });

  test('closing switches to the closed card and calls onClose', async () => {
    const onClose = vi.fn();
    const { container } = render(
      withRights({ manageReputation: true }, <RecommendationCard title={'T'} description={'D'} onClose={onClose} />),
    );
    await userEvent.click(container.querySelector('[class*="closeButton"]') as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Learn more')).toBeInTheDocument();
  });

  test('hideCloseButton removes the close control', () => {
    const { container } = render(<RecommendationCard title={'T'} description={'D'} hideCloseButton />);
    expect(container.querySelector('[class*="closeButton"]')).toBeNull();
  });

  test('closed card: standalone shows the CTA, supplied rights without the right show the notice', () => {
    const { unmount } = render(<ClosedRecommendationCard title={'T'} ctaText={'Do it'} ctaOnClick={() => {}} />);
    expect(screen.getByText('Do it')).toBeInTheDocument();
    unmount();
    render(withRights({ manageReputation: false }, <ClosedRecommendationCard title={'T'} ctaText={'Do it'} />));
    expect(screen.queryByText('Do it')).toBeNull();
    expect(screen.getByText(/You don't have permission/)).toBeInTheDocument();
  });

  test('closed card while rights load: the warning', () => {
    render(withRights(null, <ClosedRecommendationCard title={'T'} ctaText={'Do it'} />, true));
    expect(screen.queryByText('Do it')).toBeNull();
    expect(screen.getByText(/You don't have permission/)).toBeInTheDocument();
  });
});
