import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor } from 'storybook/test';

import { FadedCarousel } from './FadedCarousel';
import styles from './FadedCarousel.module.scss';

export default { title: 'Vanguard/FadedCarousel/Hostless' };

export const EdgePaint: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <FadedCarousel
      mode="centerWithElementsBeforeAfter"
      items={['North', 'South', 'East', 'West', 'Central', 'Uptown', 'Midtown'].map((name) => <div key={name}>{name}</div>)}
      maxVisibleItems={1}
      fade={{ enabled: true }}
      arrows={{ showBorder: true }}
    />
  ),
  play: async ({ canvasElement }) => {
    const before = canvasElement.querySelector('[data-slot="faded-carousel-fade-before"]')!;
    const after = canvasElement.querySelector('[data-slot="faded-carousel-fade-after"]')!;
    const arrow = await waitFor(() => {
      const element = canvasElement.querySelector(`.${styles.arrowBorder}`);
      expect(element).toBeInTheDocument();
      return element!;
    });
    const paints = readPresetStyles(() => ({
      before: getComputedStyle(before).backgroundImage.startsWith('linear-gradient('),
      after: getComputedStyle(after).backgroundImage.startsWith('linear-gradient('),
      arrow: getComputedStyle(arrow).borderTopStyle === 'solid',
    }));
    const wanted = { before: true, after: true, arrow: true };
    expect.soft(paints.defaultLookLight).toEqual(wanted);
    expect(paints.defaultLookDark).toEqual(wanted);
  },
};
