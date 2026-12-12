import type { Meta, StoryObj } from '@storybook/react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { ScheduleDetailDrawer } from './ScheduleDetailDrawer';

const meta = {
  title: 'Vanguard/Common/ScheduleDetailDrawer',
  component: ScheduleDetailDrawer,
  args: {
    status: { tone: 'neutral', label: 'Scheduled' },
    kindLabel: 'Recurring task',
    task: 'Send a performance report',
    facts: [{ id: 'schedule', label: 'Schedule', value: 'Every Monday' }],
    runHistory: <p>Run history</p>,
  },
} satisfies Meta<typeof ScheduleDetailDrawer>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithActions: Story = {
  args: {
    actions: [
      { id: 'edit', label: 'Edit', onClick: fn() },
      { id: 'run', label: 'Run now', onClick: fn(), disabled: true, blockedHint: 'Wait an hour before running again' },
    ],
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Every Monday')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Run now' })).toBeDisabled();
    await userEvent.click(canvas.getByRole('button', { name: 'Edit' }));
    await expect(args.actions?.[0].onClick).toHaveBeenCalledOnce();
  },
};

export const WithProvenance: Story = {
  args: {
    provenance: { label: 'Created in the chat of', date: 'May 11', onOpen: fn() },
    alert: <p>Last run failed</p>,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Last run failed')).toBeVisible();
    const origin = canvas.getByRole('button', { name: 'Created in the chat of May 11' });
    origin.focus();
    await userEvent.keyboard('{Enter}');
    await expect(args.provenance?.onOpen).toHaveBeenCalledOnce();
  },
};
