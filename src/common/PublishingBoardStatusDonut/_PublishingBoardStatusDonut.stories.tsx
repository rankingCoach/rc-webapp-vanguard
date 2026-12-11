import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { PublishingBoardStatusDonut } from './PublishingBoardStatusDonut';

const meta = {
  title: 'Components/PublishingBoardStatusDonut',
  component: PublishingBoardStatusDonut,
  args: {
    isConnected: true,
    statistics: { listed: 1, notListed: 2, incomplete: 3, published: 4, publishing: 5, noAccess: 6, actionRequired: 7 },
  },
} satisfies Meta<typeof PublishingBoardStatusDonut>;

export default meta;
type Story = StoryObj<typeof meta>;

export const StatusDonutStory: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('PublishingBoard_StatusDonutConnected')).toBeVisible();
  },
};
