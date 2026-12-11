import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import StatusPill from './StatusPill';

const meta = {
  title: 'Components/StatusPill',
  component: StatusPill,
  args: { children: 'Campaign could not publish', status: 'error', testId: 'status' },
} satisfies Meta<typeof StatusPill>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Error: Story = {
  play: async ({ canvasElement }) => {
    const pill = within(canvasElement).getByTestId('status');
    await expect(pill).toHaveAttribute('data-status', 'error');
    await expect(within(pill).getByText('Campaign could not publish')).toBeVisible();
  },
};
