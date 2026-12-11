import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import React from 'react';
import { expect, within } from 'storybook/test';
import { ListingUpsellDashboardCard } from './ListingUpsellDashboardCard/ListingUpsellDashboardCard';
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
