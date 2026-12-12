import type { Meta, StoryObj } from '@storybook/react';
import { Avatar } from '@vanguard/Avatar/Avatar';
import { expect, within } from 'storybook/test';

import { OnlineVisibilityReportRankingsTable } from './OnlineVisibilityReportRankingsTable';

const meta = {
  title: 'Vanguard/Common/OnlineVisibilityReportRankingsTable',
  component: OnlineVisibilityReportRankingsTable,
  args: {
    title: 'Google Search',
    tableLabel: 'Google Search rankings',
    columnLabel: 'Keyword',
    providerIcon: <Avatar icon="googlesearch" size="small" />,
    locationName: 'London',
    keywords: [
      { name: 'bakery', position: 4, delta: 0 },
      { name: 'pastry', position: 2, delta: 5 },
      { name: 'cakes', position: 6, delta: -3 },
    ],
  },
} satisfies Meta<typeof OnlineVisibilityReportRankingsTable>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Rankings: Story = {
  play: async ({ canvasElement }) => {
    const table = within(within(canvasElement).getByRole('table', { name: 'Google Search rankings' }));
    await expect(table.getByRole('columnheader', { name: 'Keyword' })).toBeInTheDocument();
    await expect(table.getByRole('cell', { name: 'pastry' })).toBeInTheDocument();
    await expect(table.getByText('pastry').closest('tr')).toHaveTextContent(/\+\s*5/);
    await expect(table.getByText('-3')).toBeInTheDocument();
  },
};

export const Empty: Story = {
  args: { keywords: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Google Search')).toBeInTheDocument();
    await expect(canvas.queryByRole('table')).not.toBeInTheDocument();
    await expect(canvasElement.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(5);
  },
};

export const Loading: Story = { ...Empty, args: { isLoading: true } };
