import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { ReplyCommentItemForm } from './ReplyCommentItemForm';

const meta = {
  title: 'BuildingBlocks/CommentItem/ReplyCommentItemForm',
  component: ReplyCommentItemForm,
  args: {
    onGenerateReply: async () => 'Thanks for your comment!',
    onAdjustReply: async (text) => text,
  },
} satisfies Meta<typeof ReplyCommentItemForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ReplyCommentItemFormStory: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByPlaceholderText('Your reply message')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Send reply' })).toBeDisabled();
  },
};
