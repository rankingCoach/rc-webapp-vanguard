import type { Meta, StoryObj } from '@storybook/react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { LocalVisibilityVsCompetitorsContent } from './LocalVisibilityVsCompetitorsContent';

const meta = {
  title: 'Vanguard/Common/LocalVisibilityVsCompetitorsContent',
  component: LocalVisibilityVsCompetitorsContent,
  args: { onViewInsights: fn() },
} satisfies Meta<typeof LocalVisibilityVsCompetitorsContent>;

export default meta;
type Story = StoryObj<typeof meta>;

export const RankedDark: Story = {
  globals: { theme: 'dark' },
  args: {
    result: {
      kind: 'ranked',
      rank: 1,
      city: 'Rotterdam',
      message: 'You rank <span id="rank_badge">%rank_number%</span> near <strong>%city_name%</strong>.',
    },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const rank = canvas.getByText('1');
    await expect(rank).toHaveAttribute('id', 'rank_badge');
    await expect(canvas.getByText('Rotterdam')).toBeInTheDocument();
    await waitFor(() => expect(getComputedStyle(rank).color).toBe('rgb(9, 13, 23)'));
    await userEvent.click(canvas.getByRole('button', { name: 'View insights' }));
    await expect(args.onViewInsights).toHaveBeenCalledOnce();
  },
};

export const Unranked: Story = {
  args: {
    result: { kind: 'unranked', message: 'Not ranked yet.', suggestion: 'Complete your business profile.' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Not ranked yet.')).toBeInTheDocument();
    await expect(canvas.getByText('Complete your business profile.')).toBeInTheDocument();
    await expect(canvasElement.querySelector('#rank_badge')).toBeNull();
  },
};
