import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import React from 'react';
import { expect, within } from 'storybook/test';
import { ListingUpsellDashboardCard } from './ListingUpsellDashboardCard/ListingUpsellDashboardCard';
import dashboardStyles from './ListingUpsellDashboardCard/ListingUpsellDashboardCard.module.scss';
import { ListingsUpsellPageSection } from './ListingUpsellPageSection/ListingsUpsellPageSection';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/upselling-triggers/ListingsUpsell',
    component: ListingsUpsellPageSection,
  }),
};

type Story = StoryObj<typeof ListingsUpsellPageSection>;

const donut = (
  <div style={{ width: 160, height: 160, borderRadius: '50%', border: '16px solid var(--sc-charts-03, #5fb3c6)' }} />
);
const cardProps = { total: 34, unlisted: 22, subscriptionName: 'RankingCoach 360', cta: () => undefined };

export const PageSection: Story = {
  render: () => (
    <ListingsUpsellPageSection
      totalDirectoriesCount={54}
      unlistedDirectoriesCount={22}
      subscriptionName={'RankingCoach 360'}
      cta={() => undefined}
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByText(/not found in 22 directories/)).toBeInTheDocument();
  },
};

export const PageSectionDesignLanguage: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: PageSection.render,
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('PageSectionRecommended_Badge')).toHaveTextContent(
      'Recommended',
    );
  },
};

export const DashboardCard: Story = {
  render: () => (
    <div style={{ maxWidth: 750 }}>
      <ListingUpsellDashboardCard {...cardProps} donut={donut} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByText('Find out how you can get listed')).toBeInTheDocument();
  },
};

export const DashboardCardLoading: Story = {
  render: () => (
    <div style={{ maxWidth: 750 }}>
      <ListingUpsellDashboardCard
        {...cardProps}
        isLoading={true}
        donutPlaceholder={
          <div style={{ width: 160, height: 160, borderRadius: '50%', background: 'var(--fn-bg-var)' }} />
        }
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText('Find out how you can get listed')).toBeNull();
  },
};

export const DashboardCardHostlessGradient: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <ListingUpsellDashboardCard {...cardProps} donut={donut} />
      <div style={{ '--fn-bg': '#e5e9f1', '--sc-charts-03': '#125abc' } as React.CSSProperties}>
        <ListingUpsellDashboardCard {...cardProps} donut={donut} />
      </div>
    </>
  ),
  play: ({ canvasElement }) => {
    const cards = Array.from(canvasElement.querySelectorAll(`.${dashboardStyles.container}`));
    const paint = (node: Element) => {
      const style = getComputedStyle(node);
      return [style.backgroundColor, style.backgroundImage];
    };
    const expected = (surface: string, accent: string) => {
      const swatch = document.createElement('span');
      const tint = `color-mix(in srgb, ${accent} 10%, transparent)`;
      swatch.style.background = `linear-gradient(147deg, ${surface} 0%, ${surface} 55%, ${tint} 80%, ${tint} 100%), ${surface}`;
      canvasElement.append(swatch);
      const computed = paint(swatch);
      swatch.remove();
      return computed;
    };
    const observed = readPresetStyles(() => cards.map(paint));
    const branded = expected('#e5e9f1', '#125abc');
    expect([observed.defaultLookLight, observed.defaultLookDark]).toEqual([
      [expected('oklch(1 0 0)', '#00ace7'), branded],
      [expected('oklch(0.205 0 0)', '#34dfdf'), branded],
    ]);
  },
};
