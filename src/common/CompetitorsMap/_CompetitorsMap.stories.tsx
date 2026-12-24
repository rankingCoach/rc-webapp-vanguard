import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { page, userEvent } from '@test-utils/storybook-browser-events';
import { expectClassicPaint, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import React, { type CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { CompetitorsMap, type CompetitorsMapCompetitor } from './CompetitorsMap';
import { CompetitorsMapInfoBox } from './CompetitorsMapGoogleMap/CompetitorsMapMarker/CompetitorsMapInfoBox/CompetitorsMapInfoBox';
import markerStyles from './CompetitorsMapGoogleMap/CompetitorsMapMarker/CompetitorsMapMarker.module.scss';
import sidebarStyles from './CompetitorsMapSidebar/CompetitorsMapSidebar.module.scss';

type Story = StoryObj<typeof CompetitorsMap>;

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/CompetitorsMap',
    component: CompetitorsMap,
  }),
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

/** The stars grow in: wait for them before comparing the looks. */
const expectSameListPaint = async (list: HTMLElement, state: string) => {
  const star = await waitFor(() => list.querySelector<SVGPathElement>('li path')!);
  await waitFor(() => expect(getComputedStyle(star).width).toBe('13px'), { timeout: 3000 });
  await waitFor(() => expect(list.getAnimations({ subtree: true })).toHaveLength(0), { timeout: 3000 });
  await expectClassicPaint(list, state);
};

/** The list card, its rows and the own row's flat highlight, without the wave edge. */
export const ListPaint: Story = {
  ...Floating,
  play: async ({ canvasElement }) => {
    const row = await ownRow(canvasElement);
    await expect(getComputedStyle(row).maskImage).toBe('none');
    await expect(getComputedStyle(row).borderTopLeftRadius).toBe('12px');
    const sidebar = canvasElement.querySelector<HTMLElement>('[data-competitors-map-sidebar]')!.parentElement!;
    await expectSameListPaint(sidebar, 'list');
  },
};

export const ListPaintDark: Story = { ...ListPaint, globals: { theme: 'dark' } };

/** On a phone the list is as high as its rows, and the own row says "You". */
export const Phone: Story = {
  args: { ...baseArgs, cardRows: true },
  play: async ({ canvasElement }) => {
    const { innerWidth, innerHeight } = window;
    await page.viewport(360, 844);
    try {
      const row = await ownRow(canvasElement);
      await expect(within(row).getByText('You')).toBeVisible();
      const list = canvasElement.querySelector<HTMLElement>(`.${sidebarStyles.itemsList}`)!;
      await expect(list.scrollHeight).toBeLessThanOrEqual(list.clientHeight);
      await expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
      await expectSameListPaint(list, 'list on a phone');
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
  },
};

export const HostlessPaint: Story = {
  args: { ...baseArgs, hasSidebarPositionCircle: true },
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <div data-testid="competitors-map-paint-probe">
      <style>{'[data-testid="competitors-map-paint-probe"] li { transition: none !important }'}</style>
      <CompetitorsMap {...args} testId="floating-map" />
      <CompetitorsMap {...args} testId="stacked-map" sidebarPlacement="stacked" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const wrapper = within(canvasElement).getByTestId('competitors-map-paint-probe');
    const canvas = within(wrapper);
    const floating = canvas.getByTestId('floating-map');
    const stacked = canvas.getByTestId('stacked-map');
    const [row, stackedRow] = await Promise.all([ownRow(floating), ownRow(stacked)]);
    const sidebar = floating.querySelector('[data-competitors-map-sidebar]')!.parentElement!;
    const stackedSidebar = stacked.querySelector('[data-competitors-map-sidebar]')!.parentElement!;
    const rank = row.querySelector(`.${sidebarStyles.left_content_circle}`)!;
    const read = () => ({
      surfaces: [floating, stacked, sidebar, stackedSidebar].map((node) => getComputedStyle(node).backgroundColor),
      selected: [row, stackedRow].map((node) => getComputedStyle(node).backgroundColor),
      rank: getComputedStyle(rank).backgroundColor,
      shadows: [sidebar, stackedSidebar].map((node) => getComputedStyle(node).boxShadow),
    });
    const looks = readPresetStyles(read);
    const clear = 'rgba(0, 0, 0, 0)';
    const desktop = getComputedStyle(sidebar).position === 'absolute';
    for (const [actual, ground, surface] of [
      [looks.defaultLookLight, 'oklch(0.97 0 0)', 'oklch(1 0 0)'],
      [looks.defaultLookDark, 'oklch(0.269 0 0)', 'oklch(0.205 0 0)'],
    ] as const) {
      expect(actual.surfaces).toEqual([ground, clear, desktop ? surface : clear, clear]);
      expect(actual.selected).toEqual([ground, ground]);
      expect(actual.rank).not.toBe(clear);
      if (desktop) expect(actual.shadows[0]).not.toBe('none');
      expect(actual.shadows[1]).toBe('none');
    }

    for (const [name, value] of Object.entries({
      '--fn-bg-var': '#123456', '--fn-bg-surface': '#234567', '--fn-shadow': '#345678',
      '--fn-bg': '#456789', '--p500': '#56789a',
    })) wrapper.style.setProperty(name, value);
    const hosted = readPresetStyles(read);
    expect(hosted.defaultLookLight.surfaces).toEqual(hosted.designLanguageLight.surfaces);
    if (desktop) expect(hosted.defaultLookLight.shadows[0]).not.toBe(looks.defaultLookLight.shadows[0]);
    expect(hosted.defaultLookLight.selected[0]).toBe(hosted.defaultLookLight.selected[1]);
    expect(hosted.defaultLookLight.selected[0]).not.toBe(looks.defaultLookLight.selected[0]);
  },
};

export const ClassicRgbOverrides: Story = {
  args: { ...baseArgs, cardRows: true, hasSidebarPositionCircle: true },
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.removeAttribute('data-design-language');
    return () => {
      if (previousLook !== null) document.body.setAttribute('data-design-language', previousLook);
      restoreTheme();
    };
  },
  render: (args) => (
    <div style={{
      position: 'relative',
      '--fn-shadow-rgb': '255, 0, 0', '--fn-shadow': '#000000',
      '--fn-bg-disabled-rgb': '0, 255, 0', '--fn-bg-disabled': '#000000',
      '--fn-bg-var': 'rgb(0, 0, 255)', '--p100': 'rgb(6, 90, 120)',
    } as CSSProperties}>
      <CompetitorsMap {...args} />
      <div className={markerStyles.infoBox} data-testid="marker-info-box">
        <CompetitorsMapInfoBox title="Map marker" ratingScore={4.5} ratingCount={20} />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const sidebar = canvasElement.querySelector('[data-competitors-map-sidebar]')!.parentElement!;
    const marker = canvas.getByTestId('marker-info-box');
    const row = (await canvas.findByText('Bean There')).closest('li')!;
    const rank = row.querySelector(`.${sidebarStyles.left_content_circle}`)!;
    expect(getComputedStyle(sidebar).boxShadow).toContain('color(srgb 1 0 0 / 0.16)');
    expect(getComputedStyle(marker).boxShadow).toContain('rgba(255, 0, 0, 0.1)');
    expect(getComputedStyle(rank).backgroundColor).toBe('rgba(0, 255, 0, 0.05)');
    expect(getComputedStyle(row).backgroundColor).toBe('rgb(0, 0, 255)');

    await userEvent.hover(row);
    // The grey hover tint: 14% of the theme's neutral.
    await waitFor(() => expect(getComputedStyle(row).backgroundColor).toBe('color(srgb 0.313726 0.396078 0.52549 / 0.14)'));
    await userEvent.click(row);
    await waitFor(() => expect(getComputedStyle(row).backgroundColor).toBe('rgb(6, 90, 120)'));
  },
};
