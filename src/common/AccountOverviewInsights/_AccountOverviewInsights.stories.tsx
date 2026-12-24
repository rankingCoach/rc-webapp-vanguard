import type { Meta, StoryObj } from '@storybook/react';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { AccountOverviewInsights } from './AccountOverviewInsights';

const meta = {
  title: 'Vanguard/Common/AccountOverviewInsights',
  component: AccountOverviewInsights,
  args: {
    labels: { performance: 'Ads Display Performance', budget: 'Ads budget', taxes: 'Taxes, fees and corrections' },
    header: <div>Dates</div>,
    summary: <div>Summary figures</div>,
    upsell: <button type="button">Upgrade</button>,
    performance: <div>Performance chart</div>,
    keywords: <div>Keywords report</div>,
    searchTerms: <div>Search terms report</div>,
    budget: <div>Budget totals</div>,
  },
} satisfies Meta<typeof AccountOverviewInsights>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Panel: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Performance chart')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Upgrade' })).toBeVisible();
  },
};

export const ReportCards: Story = {
  args: { layout: 'cards', isReport: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('ga-report-performance')).toHaveTextContent('Ads Display Performance');
    await expect(canvas.getByTestId('ga-report-budget')).toHaveTextContent('Budget totals');
    await expect(canvas.queryByTestId('ga-report-taxes')).not.toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: 'Upgrade' })).not.toBeInTheDocument();
    // the budget title sits inside its card, the performance title above the chart's own card
    await expect(canvas.getByText('Ads budget').closest('[data-slot="surface-card"]')).not.toBeNull();
    await expect(canvas.getByText('Ads Display Performance').closest('[data-slot="surface-card"]')).toBeNull();
    await expectClassicPaint(canvasElement, 'report cards');
  },
};

export const ReportCardsDark: Story = { ...ReportCards, globals: { theme: 'dark' } };
