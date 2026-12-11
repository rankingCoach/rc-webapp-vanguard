import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { PulsingScore } from './PulsingScore';

const meta = {
  title: 'Components/PulsingScore',
  component: PulsingScore,
  args: { score: 50, color: 'green' },
} satisfies Meta<typeof PulsingScore>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PulsingScoreStory: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('50%')).toBeVisible();
  },
};
