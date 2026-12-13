import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import React from 'react';
import { expect, within } from 'storybook/test';
import { PerformanceCard, PerformanceCardItem } from './PerformanceCard';
import styles from './PerformanceCard.module.scss';
import bottomStyles from './PerformanceCardBottom/PerformanceCardBottom.module.scss';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/PerformanceCard',
    component: PerformanceCard,
  }),
};

type Story = StoryObj<typeof PerformanceCard>;

const DAY = 24 * 60 * 60 * 1000;
const START = Date.UTC(2026, 10, 8);

const buildPerformance = (values: number[]): [number, number | null][] =>
  values.map((value, index) => [START + index * 7 * DAY, value]);

const LIVE_LINK: PerformanceCardItem = {
  id: 'bl1x',
  title: 'The winter camp is here! Everything about it and how to sign up:',
  shortLink: 'https://rcl.ink/bl1x',
  shortLinkText: 'Shortened link',
  link: 'https://example.com/camps/winter-2026',
  linkText: 'Original link',
  linkStatusIsError: false,
  linkStatusText: 'Live',
  bottomPreviewLinkText: 'View post',
  creationDate: '2026-11-08 09:00:00',
  performance: buildPerformance([120, 310, 560, 820, 1130, 1482]),
  performanceTotal: 1482,
};

const BROKEN_LINK: PerformanceCardItem = {
  ...LIVE_LINK,
  id: 'bl4x',
  title: 'Our summer courses 2026 at a glance.',
  shortLink: 'https://rcl.ink/bl4x',
  linkStatusIsError: true,
  linkStatusText: 'The link is broken or no longer exists.',
  performance: buildPerformance([0, 0, 0, 0, 0, 0]),
  performanceTotal: 0,
};

const withDesignLanguage = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
};

const renderCard = (item: PerformanceCardItem, designLanguageLook: boolean) => (
  <div style={{ background: 'var(--fn-bg)', padding: 24, maxWidth: 1100 }}>
    <SurfaceCard>
      <PerformanceCard
        item={{ ...item, bottomPreviewLinkOnClick: () => undefined }}
        insideSurfaceCard={true}
        designLanguageLook={designLanguageLook}
      />
    </SurfaceCard>
  </div>
);

// Design language (SWP-16): the links column, the accent chart, the clicks figure (P16), the footer under a hairline.
export const DesignLanguageOn: Story = {
  ...withDesignLanguage,
  render: () => renderCard(LIVE_LINK, true),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('performance-card-total')).toHaveTextContent('1.482');
    await expect(canvas.getByTestId('performance-card-original-link')).toHaveAttribute('target', '_blank');
    await expect(canvas.getByTestId('performance-card-open-source')).toBeInTheDocument();
  },
};

// A broken link: its reason as a flat tile in place of the original link.
export const DesignLanguageBrokenLinkOn: Story = {
  ...withDesignLanguage,
  render: () => renderCard(BROKEN_LINK, true),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('performance-card-error')).toBeInTheDocument();
    await expect(canvas.queryByTestId('performance-card-original-link')).toBeNull();
  },
};

// The switch off: today's card (grey strip, Vanguard big legend).
export const DesignLanguageOff: Story = {
  render: () => renderCard(LIVE_LINK, false),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('PerformanceCard_bl1x')).toBeInTheDocument();
    await expect(canvas.queryByTestId('performance-card-total')).toBeNull();
  },
};

export const HostlessStripPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="performance-paint">
      <PerformanceCard item={{ ...LIVE_LINK, performance: undefined }} />
      <PerformanceCard item={{ ...LIVE_LINK, id: 'embedded', performance: undefined }} insideSurfaceCard />
    </div>
  ),
  play: ({ canvasElement }) => {
    const wrapper = within(canvasElement).getByTestId('performance-paint');
    const canvas = within(wrapper);
    const standalone = canvas.getByTestId('PerformanceCard_bl1x');
    const embedded = canvas.getByTestId('PerformanceCard_embedded');
    const read = () => [standalone, embedded].map((card) => [
      getComputedStyle(card.querySelector(`.${styles.top}`)!).backgroundColor,
      getComputedStyle(card.querySelector(`.${bottomStyles.bottom}`)!).backgroundColor,
    ]);
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight[0][0]).toBe('oklch(1 0 0)');
    expect(paint.defaultLookDark[0][0]).toBe('oklch(0.145 0 0)');
    expect(paint.defaultLookLight[0][1]).not.toBe('rgba(0, 0, 0, 0)');
    expect(paint.defaultLookDark[0][1]).not.toBe(paint.defaultLookLight[0][1]);
    expect(paint.defaultLookLight[1]).toEqual(['rgba(0, 0, 0, 0)', 'oklch(0.97 0 0)']);
    expect(paint.defaultLookDark[1]).toEqual(['rgba(0, 0, 0, 0)', 'oklch(0.269 0 0)']);

    wrapper.style.setProperty('--fn-bg', '#123456');
    wrapper.style.setProperty('--fn-bg-var', '#234567');
    wrapper.style.setProperty('--fn-bg-rgb', '47, 90, 130');
    const hosted = readPresetStyles(read);
    expect(hosted.defaultLookLight).toEqual(hosted.designLanguageLight);
    expect(hosted.defaultLookDark).toEqual(hosted.designLanguageDark);
  },
};

export const HostlessShortLinkInk: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => <PerformanceCard item={{ ...LIVE_LINK, performance: undefined }} />,
  play: ({ canvasElement }) => {
    const link = within(canvasElement).getByText(LIVE_LINK.shortLink);
    const read = () => getComputedStyle(link).color;
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight).toBe('oklch(0.205 0 0)');
    expect(paint.defaultLookDark).toBe('oklch(0.922 0 0)');
    link.style.setProperty('--p500', '#123456');
    expect(readPresetStyles(read).defaultLookLight).toBe('rgb(18, 52, 86)');
  },
};
