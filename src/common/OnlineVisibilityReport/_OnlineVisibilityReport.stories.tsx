import type { Meta, StoryObj } from '@storybook/react';
import { expect, within } from 'storybook/test';

import { OnlineVisibilityReport } from './OnlineVisibilityReport';

const meta = {
  title: 'Vanguard/Common/OnlineVisibilityReport',
  component: OnlineVisibilityReport,
  args: {
    title: 'Online visibility',
    subtitle: 'Your reach in search and maps',
    competitorsTitle: 'Local competitors',
    competitors: <p>Competitors map</p>,
  },
} satisfies Meta<typeof OnlineVisibilityReport>;
export default meta;
type Story = StoryObj<typeof meta>;

export const PresenceInsightsOnlineVisibilityStory: Story = {
  args: { score: <p>Trend score</p>, rankings: <p>Top rankings</p> },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Trend score')).toBeVisible();
    await expect(canvas.getByText('Top rankings')).toBeVisible();
    await expect(canvas.getByText('Competitors map')).toBeVisible();
  },
};

export const WithoutRankingFeature: Story = {
  args: { score: <p>Trend score</p> },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Trend score')).toBeVisible();
    await expect(canvas.queryByText('Top rankings')).not.toBeInTheDocument();
    await expect(canvas.getByText('Competitors map')).toBeVisible();
  },
};
