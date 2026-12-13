import { renderedGlyphContrast } from '@test-utils/storybook-glyph-paint';
import { expectActionContrast } from '@test-utils/storybook-action-contrast';
import { userEvent as browserInput } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import styles from './BundleBadge.module.scss';
import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { expect, fn, waitFor, within } from 'storybook/test';
import { BundleBadge } from './BundleBadge';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/BundleBadge',
    component: BundleBadge,
    extra: {
      ...disableControls([]),
    },
  }),
};

type Story = StoryObj<typeof BundleBadge>;

/** The feature count is data: switch `features` in the controls (two to four are used in the upsell header). */
export const BundleBadgeStory: Story = {
  args: {
    percent: '25%',
    features: ['Social', 'SEO', 'Reviews'],
    centerHeadline: 'Get more for less',
    buttonLabel: 'Learn more',
    onButtonClick: fn(),
    size: 240,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByText('Learn more')).toBeVisible(), { timeout: 5000 });
  },
};

export const BundleBadgeLongHeadline: Story = {
  args: {
    percent: '30%',
    features: ['Social', 'SEO', 'Reviews', 'Ads'],
    centerHeadline: 'Get even more for much less every month',
    buttonLabel: 'See all bundle options',
    onButtonClick: fn(),
    size: 240,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByText('See all bundle options')).toBeVisible(), { timeout: 5000 });
  },
};

export const HostlessBadgePaint: Story = {
  ...BundleBadgeStory,
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Learn more' });
    button.style.transition = 'none';
    const ring = canvasElement.querySelector(`.${styles.bundleRing}`)!;
    const inner = canvasElement.querySelector(`.${styles.bundleInner}`)!;
    const headline = within(canvasElement).getByText('Get more for less');
    const read = () => ({
      ringWidth: getComputedStyle(ring).borderTopWidth,
      inner: getComputedStyle(inner).backgroundColor,
      buttonFill: getComputedStyle(button).backgroundColor,
      buttonInk: getComputedStyle(button).color,
      headlineInk: getComputedStyle(headline).color,
    });
    await browserInput.unhover(button);
    const rest = readPresetStyles(read);
    await browserInput.hover(button);
    const hover = readPresetStyles(read);
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      expect(rest[scheme].ringWidth).not.toBe('0px');
      expect(rest[scheme].inner).not.toBe('rgba(0, 0, 0, 0)');
      expect(rest[scheme].buttonFill, `${scheme} backing`).not.toBe('rgba(0, 0, 0, 0)');
      expect(rest[scheme].buttonInk).not.toBe(rest[scheme].buttonFill);
      expect(hover[scheme].buttonFill).toBe(rest[scheme].buttonFill);
    }
    expect(rest.defaultLookLight.inner).not.toBe(rest.defaultLookDark.inner);
    expect(rest.defaultLookLight.headlineInk).toBe('oklch(0.205 0 0)');
    expect(rest.defaultLookDark.headlineInk).toBe('oklch(0.922 0 0)');
  },
};

export const InteractionContrast: Story = {
  ...BundleBadgeStory,
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Learn more' });
    const label = within(button).getByText('Learn more');
    await expectActionContrast(canvasElement, button, label);
  },
};

export const MalformedHostFill: Story = {
  ...BundleBadgeStory,
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement }) => {
    canvasElement.style.cssText = 'background:#fff;--fn-fg-on-dark:white;--e500:#f44034';
    const button = within(canvasElement).getByRole('button', { name: 'Learn more' });
    const label = within(button).getByText('Learn more');
    const before = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    try {
      await browserInput.hover(button);
      for (const [token, values] of [
        ['--n900', [' ', 'not-a-color']],
        ['--e500', [' ', 'not-a-color']],
      ] as const) {
        for (const value of values) {
          canvasElement.style.setProperty(token, value);
          expect(await renderedGlyphContrast(label), `${token}: ${JSON.stringify(value)}`).toBeGreaterThanOrEqual(4.5);
        }
        canvasElement.style.removeProperty(token);
      }
    } finally {
      if (before === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', before);
      canvasElement.removeAttribute('style');
    }
  },
};
