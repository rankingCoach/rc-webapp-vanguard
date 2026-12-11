import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { CommentItem } from './CommentItem';

const meta = {
  title: 'BuildingBlocks/CommentItem',
  component: CommentItem,
  args: {
    comment: {
      externalId: 'comment-1',
      socialMediaSourceType: 'FACEBOOK',
      from: { id: 'fan-1', name: 'Taylor' },
      viewerReaction: 'NONE',
      message: 'Great coffee!',
      createdTime: '2026-12-01',
    },
    onAdjustReply: async (text) => text,
  },
} satisfies Meta<typeof CommentItem>;

export default meta;
type Story = StoryObj<typeof meta>;

export const CommentItemStory: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Great coffee!')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Like' })).toBeVisible();
  },
};
