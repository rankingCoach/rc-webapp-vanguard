import type { Meta, StoryObj } from '@storybook/react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { EngagementPlannerPreviewSlotItem } from './EngagementPlannerPreviewSlotItem';

const meta = {
  title: 'Vanguard/Common/EngagementPlannerPreviewSlotItem',
  component: EngagementPlannerPreviewSlotItem,
  args: { eventsCount: 2, isPast: false, isToday: false, onClick: fn() },
} satisfies Meta<typeof EngagementPlannerPreviewSlotItem>;

export default meta;
type Story = StoryObj<typeof meta>;

const dateSlots = (theme: 'light' | 'dark'): Story => ({
  globals: { theme },
  render: ({ onClick }) => (
    <div style={{ display: 'flex', width: 360 }}>
      <EngagementPlannerPreviewSlotItem eventsCount={2} isPast isToday={false}>
        Yesterday
      </EngagementPlannerPreviewSlotItem>
      <EngagementPlannerPreviewSlotItem eventsCount={2} isPast={false} isToday onClick={onClick}>
        Scheduled post
      </EngagementPlannerPreviewSlotItem>
    </div>
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const past = canvas.getByText('Yesterday');
    const today = canvas.getByText('Scheduled post');
    await waitFor(() => {
      expect(getComputedStyle(past).backgroundColor).toBe(theme === 'dark' ? 'rgb(1, 4, 11)' : 'rgb(246, 249, 252)');
      expect(getComputedStyle(today).backgroundColor).toBe(theme === 'dark' ? 'rgb(102, 27, 0)' : 'rgb(255, 241, 227)');
    });
    await expect(getComputedStyle(past).flexBasis).toBe('50%');
    await expect(getComputedStyle(past).borderRightWidth).toBe('1px');
    await expect(getComputedStyle(today).borderRightWidth).toBe('0px');
    await userEvent.click(today);
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
});

export const Light: Story = dateSlots('light');
export const Dark: Story = dateSlots('dark');
