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

  type Environment =
    | { provided: false }
    | { provided: true; rights: Record<string, boolean> | null; loading?: boolean };

  const rightsMatrix: [string, Environment, 'cta' | 'warning' | 'nothing yet'][] = [
    ['no provider (WordPress, 4.0 default)', { provided: false }, 'cta'],
    ['provider, rights null, not loading (e.g. failed fetch)', { provided: true, rights: null }, 'warning'],
    ['provider, rights loading', { provided: true, rights: null, loading: true }, 'nothing yet'],
    ['provider, manageReputation granted', { provided: true, rights: { manageReputation: true } }, 'cta'],
    ['provider, manageReputation denied', { provided: true, rights: { manageReputation: false } }, 'warning'],
    ['provider, rights without manageReputation', { provided: true, rights: {} }, 'warning'],
  ];

  const inEnvironment = (environment: Environment, ui: React.ReactElement) =>
    environment.provided ? withRights(environment.rights, ui, environment.loading) : ui;

  const expectOutcome = (outcome: 'cta' | 'warning' | 'nothing yet') => {
    expect(screen.queryByText('Do it') !== null).toBe(outcome === 'cta');
    expect(screen.queryByText(/You don't have permission/) !== null).toBe(outcome === 'warning');
  };

  test.each(rightsMatrix)('open card, %s: %s', (_, environment, outcome) => {
    render(
      inEnvironment(
        environment,
        <RecommendationCard title={'T'} description={'D'} ctaText={'Do it'} ctaOnClick={() => {}} />,
      ),
    );
    expectOutcome(outcome);
  });

  test.each(rightsMatrix)('closed card, %s: %s', (_, environment, outcome) => {
    render(
      inEnvironment(environment, <ClosedRecommendationCard title={'T'} ctaText={'Do it'} ctaOnClick={() => {}} />),
    );
    expectOutcome(outcome);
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
