import { fireClickEvent, render, renderWithDesignLanguage, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';
import { ReputationUpsell } from './ReputationUpsell';

vi.mock('lottie-web', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));
vi.mock('lottie-web/build/player/lottie_light', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));

describe('ReputationUpsell component tests', () => {
  test('should render', async () => {
    render(<ReputationUpsell />);
  });

  test('panel (default): the frosted panel, the button calls onUpgrade', async () => {
    const onUpgrade = vi.fn();
    const { container } = render(<ReputationUpsell onUpgrade={onUpgrade} />);
    expect(container.querySelector('[data-slot="frosted-glass"]')).not.toBeNull();
    expect(screen.queryByTestId('ReputationUpsell_Card')).toBeNull();
    await fireClickEvent(screen.getByTestId('PageSectionRecommended_Button'));
    expect(onUpgrade).toHaveBeenCalledTimes(1);
  });

  test('cards: its own SurfaceCard', () => {
    render(<ReputationUpsell layout="cards" />);
    expect(screen.getByTestId('ReputationUpsell_Card')).toBeInTheDocument();
  });

  test.each([false, true])('design language %s: badge', (isOn) => {
    renderWithDesignLanguage(isOn, <ReputationUpsell layout="cards" />);
    if (isOn) {
      expect(screen.getByTestId('PageSectionRecommended_Badge')).toHaveTextContent('Recommended');
    } else {
      expect(screen.getByText('Recommendation')).toBeInTheDocument();
    }
  });
});
