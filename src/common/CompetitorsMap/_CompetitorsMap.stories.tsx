import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import React from 'react';
import { expect, within } from 'storybook/test';
import { CompetitorsMap, type CompetitorsMapCompetitor } from './CompetitorsMap';

type Story = StoryObj<typeof CompetitorsMap>;

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/CompetitorsMap',
    component: CompetitorsMap,
  }),
};

// Vanguard's Storybook has no rcDesignLanguage toolbar yet: the story sets the body attribute itself.
const withDesignLanguageAttribute = () => {
  document.body.setAttribute('data-design-language', '');
  return () => document.body.removeAttribute('data-design-language');
};

const ownRow = async (canvasElement: HTMLElement) =>
  (await within(canvasElement).findByText('Own Coffee')).closest('li') as HTMLElement;

const competitor = (
  name: string,
  lat: number,
  lng: number,
  rating: number,
  reviews: number,
  isOwnLocation = false,
): CompetitorsMapCompetitor => ({
  externalId: name,
  isOwnLocation,
  company: { legalEntity: { fullName: name } },
  categories: { elements: [{ name: 'Coffee shop' }] },
  reputation: { averageRating: rating, totalReviews: reviews },
  address: { formattedAddress: `${name} Street 1, Berlin`, city: { name: 'Berlin' }, geoPoint: { lat, lng } },
});

const competitors: CompetitorsMapCompetitor[] = [
  competitor('Bean There', 52.52, 13.405, 4.8, 320),
  competitor('Daily Grind', 52.51, 13.39, 4.6, 210),
  competitor('Own Coffee', 52.53, 13.41, 4.4, 95, true),
  competitor('Brew Lab', 52.5, 13.42, 4.1, 60),
];

const baseArgs = {
  competitors,
  isCompetitorsLoading: false,
  rankedBy: 'Online reputation',
  cityName: 'Berlin',
};

const expectRows = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  await expect(await canvas.findByText('Bean There')).toBeInTheDocument();
  await expect(canvas.getByText('Own Coffee')).toBeInTheDocument();
};

export const Loading: Story = {
  args: { ...baseArgs, isCompetitorsLoading: true },
  play: async ({ canvasElement }) =>
    expect(await within(canvasElement).findByTestId('CompetitorsMap_Loading')).toBeInTheDocument(),
};

export const Floating: Story = {
  args: baseArgs,
  render: (args) => (
    <div style={{ height: 600 }}>
      <CompetitorsMap {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => expectRows(canvasElement),
};

/** The narrow chat column: map on top, list below. */
export const Stacked: Story = {
  args: { ...baseArgs, sidebarPlacement: 'stacked' },
  render: (args) => (
    <div style={{ width: 420 }}>
      <CompetitorsMap {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => expectRows(canvasElement),
};

/** No competitors loaded: the list is empty. */
export const Empty: Story = {
  args: { ...baseArgs, competitors: [] },
  play: async ({ canvasElement }) =>
    expect(await within(canvasElement).findByTestId('CompetitorsMap')).toBeInTheDocument(),
};

/**
 * Design language: the own row is a flat tile on the selected tint (`--dl-selected`) instead of the accent mix. The
 * Storybook emits no `--dl-*` tokens, so the play compares the row with the body attribute on and off.
 */
export const DesignLanguageOn: Story = {
  ...Floating,
  beforeEach: withDesignLanguageAttribute,
  play: async ({ canvasElement }) => {
    const row = await ownRow(canvasElement);
    const withDesignLanguage = getComputedStyle(row).backgroundColor;
    document.body.removeAttribute('data-design-language');
    const withoutDesignLanguage = getComputedStyle(row).backgroundColor;
    document.body.setAttribute('data-design-language', '');
    await expect(withDesignLanguage).not.toBe(withoutDesignLanguage);
  },
};

/** Design language off: the own row on the accent mix. */
export const DesignLanguageOff: Story = {
  ...Floating,
  play: async ({ canvasElement }) => {
    const row = await ownRow(canvasElement);
    await expect(getComputedStyle(row).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  },
};
