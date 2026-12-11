import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { GaPitchCard } from './GaPitchCard';

const meta = {
  title: 'Components/GaPitchCard',
  component: GaPitchCard,
  args: {
    sentence: 'Reach more local customers',
    actions: <button type="button">Start campaign</button>,
  },
} satisfies Meta<typeof GaPitchCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Pitch: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Start campaign' })).toBeVisible();
  },
};
