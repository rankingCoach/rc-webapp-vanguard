import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import React from 'react';
import { expect, within } from 'storybook/test';
import { PerformanceCard, PerformanceCardItem } from './PerformanceCard';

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
