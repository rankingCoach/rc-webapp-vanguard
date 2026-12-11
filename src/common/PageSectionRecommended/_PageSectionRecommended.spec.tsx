import '@testing-library/jest-dom/vitest';
import { appScreen, render, within } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';

// jsdom has no canvas; same lottie mock as src/core/RcErrorBoundry/_error-logging.spec.tsx.
vi.mock('lottie-web', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));
vi.mock('lottie-web/build/player/lottie_light', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));

import { PageSectionRecommended } from './PageSectionRecommended';

describe('PageSectionRecommended component tests', () => {
  test('should render recommendation card title', async () => {
    render(<PageSectionRecommended title={"You're not listed in 19 directories."} />);

    // rc-webapp's spec (dead since 2023) looked up testId 'title', which the component never sets.
    const title = await appScreen.findByText("You're not listed in 19 directories.");
    expect(title.innerHTML).toEqual("You're not listed in 19 directories.");
  });

  test('should render recommendation card description', async () => {
    const descriptionText =
      'Upgrade to rankingCoach 360, and with just a few clicks, you can now automatically add your business to up to 25 top directories or take over existing entries.';
    render(<PageSectionRecommended description={descriptionText} />);

    // rc-webapp's spec looked up testId 'description', which the component never sets.
    const descriptionEl = await appScreen.findByText(descriptionText);
    expect(descriptionEl.innerHTML).toBe(descriptionText);
  });

  test('should render recommendation card button text', async () => {
    const buttonText = 'Find out how you can get listed';

    render(<PageSectionRecommended buttonText={buttonText} />);

    const { getByText } = within(appScreen.getByTestId('PageSectionRecommended_Button'));
    expect(getByText(buttonText)).toBeInTheDocument();
  });

  test('should render recommendation card display badge', async () => {
    render(<PageSectionRecommended hasBadge={true} />);

    // rc-webapp's spec expected 'badge-test-id'; the badge is `${testId}_Badge`.
    await appScreen.findByTestId('PageSectionRecommended_Badge');
  });
});

describe('PageSectionRecommended rc-webapp parity', () => {
  test('an empty imageUrl gets no picture column and the text clears the badge', () => {
    const { container } = render(<PageSectionRecommended hasBadge={true} imageUrl={''} title={'T'} />);
    expect(container.querySelector('[data-slot="page-section-recommended-image"]')).toBeNull();
    expect(container.querySelector('[data-slot="page-section-recommended"]')?.className).toMatch(/textClearOfBadge/);
  });

  test('buttonRounded and badgeTone are not forwarded to the DOM', () => {
    const { container } = render(<PageSectionRecommended buttonText={'Go'} buttonRounded badgeTone={'attention'} />);
    expect(container.querySelector('[badgetone]')).toBeNull();
    expect(appScreen.getByTestId('PageSectionRecommended_Button')).toBeInTheDocument();
  });
});
