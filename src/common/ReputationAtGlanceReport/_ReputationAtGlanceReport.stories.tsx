import type { Meta, StoryObj } from '@storybook/react';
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

export const Classic: Story = {
  args: { sectionHeaderVisible: true, insights: { label: 'View insights', onClick: fn() } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Your rating at a glance')).toBeVisible();
    await expect(canvas.getByText('Comparison report')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'View insights' }));
    await expect(args.insights?.onClick).toHaveBeenCalledOnce();
  },
};

export const DesignLanguageCards: Story = {
  args: { layout: 'cards' },
  beforeEach: () => {
    const value = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'designLanguage');
    return () => {
      if (value === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', value);
    };
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: args.analysisTitle })).toBeVisible();
    await expect(canvas.getByTestId('ReputationAtGlanceReport_RankingCard')).toHaveTextContent('Competitor ranking');
  },
};
