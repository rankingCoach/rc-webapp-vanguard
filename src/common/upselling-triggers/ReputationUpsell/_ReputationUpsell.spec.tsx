import { fireClickEvent, render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';
import { ReputationUpsell } from './ReputationUpsell';

vi.mock('lottie-web', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));
vi.mock('lottie-web/build/player/lottie_light', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));

describe('ReputationUpsell component tests', () => {
  test('should render', async () => {
    render(<ReputationUpsell />);
  });

  test('panel (default): one card without a frosted panel around it, the button calls onUpgrade', async () => {
    const onUpgrade = vi.fn();
    const { container } = render(<ReputationUpsell onUpgrade={onUpgrade} />);
    expect(container.querySelector('[data-slot="frosted-glass"]')).toBeNull();
    expect(screen.getByTestId('PageSectionRecommended').className).toMatch(/cardSurface/);
    expect(screen.queryByTestId('ReputationUpsell_Card')).toBeNull();
    await fireClickEvent(screen.getByTestId('PageSectionRecommended_Button'));
    expect(onUpgrade).toHaveBeenCalledTimes(1);
  });

  test('cards: its own SurfaceCard', () => {
    render(<ReputationUpsell layout="cards" />);
    expect(screen.getByTestId('ReputationUpsell_Card')).toBeInTheDocument();
  });

  test('the accent pill', () => {
    render(<ReputationUpsell layout="cards" />);
    expect(screen.getByTestId('PageSectionRecommended_Badge')).toHaveTextContent('Recommended');
  });
});
