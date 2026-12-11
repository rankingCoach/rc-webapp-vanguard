import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';
import { RecommendationCard } from './RecommendationCard';

const withRights = (rights: Record<string, boolean> | null, ui: React.ReactElement) => (
  <VanguardEnvironmentProvider value={{ rights }}>{ui}</VanguardEnvironmentProvider>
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

  test('shows the permission notice without the right (and while rights are unknown)', async () => {
    render(withRights(null, <RecommendationCard title={'T'} description={'D'} ctaText={'Do it'} />));
    expect(await screen.findByText(/You don't have permission/)).toBeInTheDocument();
    expect(screen.queryByTestId('recommendation-card-cta')).toBeNull();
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
});
