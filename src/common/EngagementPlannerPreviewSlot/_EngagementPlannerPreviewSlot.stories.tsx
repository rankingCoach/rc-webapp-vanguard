import type { Meta, StoryObj } from '@storybook/react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { EngagementPlannerPreviewSlot } from './EngagementPlannerPreviewSlot';

const meta = {
  title: 'Vanguard/Common/EngagementPlannerPreviewSlot',
  component: EngagementPlannerPreviewSlot,
  args: {
    items: [
      { id: 'gap', isPast: true, isToday: false, children: 'Yesterday' },
      { id: 'today', isPast: false, isToday: true, children: 'Scheduled post', onClick: fn() },
    ],
  },
} satisfies Meta<typeof EngagementPlannerPreviewSlot>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  args: { items: [] },
  play: async ({ canvasElement }) => {
    const row = canvasElement.querySelector('[data-slot="engagement-planner-preview-slot"]')!;
    await expect(row.children).toHaveLength(0);
    await expect(getComputedStyle(row).minHeight).toBe('40px');
  },
};

export const PopulatedDark: Story = {
  globals: { theme: 'dark' },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const yesterday = canvas.getByText('Yesterday');
    const scheduled = canvas.getByText('Scheduled post');
    await expect(getComputedStyle(yesterday).flexBasis).toBe('50%');
    await waitFor(() => expect(getComputedStyle(scheduled).backgroundColor).toBe('rgb(102, 27, 0)'));
    await userEvent.click(scheduled);
    await expect(args.items[1].onClick).toHaveBeenCalledOnce();
  },
};
