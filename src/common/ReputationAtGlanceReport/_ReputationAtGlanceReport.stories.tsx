import type { Meta, StoryObj } from '@storybook/react';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { expect, fn, userEvent, within } from 'storybook/test';

import { ReputationAtGlanceReport } from './ReputationAtGlanceReport';

const meta = {
  title: 'Vanguard/Common/ReputationAtGlanceReport',
  component: ReputationAtGlanceReport,
  args: {
    title: 'Your rating at a glance',
    analysisTitle: 'Your Google business profile analysis',
    description: <p>Your profile is seen more often this month.</p>,
    gauge: <p>Profile gauge</p>,
    table: <p>Comparison report</p>,
    ranking: <p>Competitor ranking</p>,
  },
} satisfies Meta<typeof ReputationAtGlanceReport>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Panel: Story = {
  args: { sectionHeaderVisible: true, insights: { label: 'View insights', onClick: fn() } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Your rating at a glance')).toBeVisible();
    await expect(canvas.getByText('Comparison report')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'View insights' }));
    await expect(args.insights?.onClick).toHaveBeenCalledOnce();
  },
};

export const Cards: Story = {
  args: { layout: 'cards' },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const title = canvas.getByRole('heading', { name: args.analysisTitle, level: 4 });
    await expect(title).toBeVisible();
    await expect(getComputedStyle(title).color).toBe(
      getComputedStyle(canvas.getByText('Your rating at a glance')).color,
    );
    await expect(getComputedStyle(title).backgroundImage).toBe('none');
    await expect(canvas.getByTestId('ReputationAtGlanceReport_RankingCard')).toHaveTextContent('Competitor ranking');
    await expectClassicPaint(canvasElement, 'cards');
  },
};

export const CardsDark: Story = { ...Cards, globals: { theme: 'dark' } };
