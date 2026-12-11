import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { PublishingBoardCardsPlaceholder, PublishingBoardPlaceholder } from './PublishingBoardPlaceholder';

const meta = {
  title: 'Components/PublishingBoardPlaceholder',
  component: PublishingBoardPlaceholder,
} satisfies Meta<typeof PublishingBoardPlaceholder>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PublishingBoardPlaceholderStory: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('PublishingBoard_Loading')).toBeVisible();
  },
};

export const Cards: Story = {
  render: () => <PublishingBoardCardsPlaceholder />,
  play: async ({ canvasElement }) => {
    const loading = within(canvasElement).getByTestId('PublishingBoard_Loading');
    await expect(loading.children).toHaveLength(3);
  },
};
