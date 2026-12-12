import type { Meta, StoryObj } from '@storybook/react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { MobileAppBuildToggle } from './MobileAppBuildToggle';

const meta = {
  title: 'Vanguard/Common/MobileAppBuildToggle',
  component: MobileAppBuildToggle,
  args: { build: 'production', canChooseBuild: true, onBuildChange: fn() },
} satisfies Meta<typeof MobileAppBuildToggle>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Admin: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Prod' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(canvas.getByRole('button', { name: 'Preview' }));
    await expect(args.onBuildChange).toHaveBeenCalledOnce();
    await expect(args.onBuildChange).toHaveBeenCalledWith('preview');
  },
};
export const NoAccess: Story = {
  args: { canChooseBuild: false },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('group')).not.toBeInTheDocument();
  },
};
