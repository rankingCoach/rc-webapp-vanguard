import type { Meta, StoryObj } from '@storybook/react';
import { expect, waitFor, within } from 'storybook/test';
import { FBAndIGTooltipMessage } from './FBAndIGTooltipMessage';

const meta = {
  title: 'Vanguard/Common/FBAndIGTooltipMessage',
  component: FBAndIGTooltipMessage,
  args: {
    title: 'Facebook & Instagram',
    paragraphs: ['Connect both accounts.', 'Manage your Facebook presence.', 'Publish to Instagram.'],
  },
} satisfies Meta<typeof FBAndIGTooltipMessage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Popover: Story = {
  args: { surface: 'popover' },
  decorators: [(Story) => <div style={{ backgroundColor: 'var(--n700)', padding: 16 }}><Story /></div>],
  play: async ({ canvasElement, args }) => {
    const title = within(canvasElement).getByText(args.title);
    await expect(getComputedStyle(title).color).toBe('rgb(255, 255, 255)');
  },
};

export const LightSheet: Story = {
  args: { surface: 'sheet' },
  play: async ({ canvasElement, args }) => {
    const title = within(canvasElement).getByText(args.title);
    await expect(getComputedStyle(title).color).toBe('rgb(38, 51, 73)');
  },
};

export const DarkSheet: Story = {
  globals: { theme: 'dark' },
  args: { surface: 'sheet' },
  play: async ({ canvasElement, args }) => {
    const title = within(canvasElement).getByText(args.title);
    await waitFor(() => expect(getComputedStyle(title).color).toBe('rgb(246, 249, 252)'));
  },
};
