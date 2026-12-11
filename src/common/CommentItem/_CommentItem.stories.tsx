import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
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
    onReply: fn(async () => undefined),
    onAdjustReply: async (text) => text,
  },
} satisfies Meta<typeof CommentItem>;

export default meta;
type Story = StoryObj<typeof meta>;

export const CommentItemStory: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Great coffee!')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Like' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Reply' }));
    const draft = canvas.getByPlaceholderText('Your reply message');
    await waitFor(() => expect(draft).toBeVisible());
    await userEvent.type(draft, 'Thank you!');
    await expect(draft).toHaveValue('Thank you!');
    const send = canvas.getByRole('button', { name: 'Send reply' });
    await waitFor(() => expect(send).toBeEnabled());
    await userEvent.click(send);
    await expect(args.onReply).toHaveBeenCalledWith(
      'Thank you!',
      expect.objectContaining({ comment: args.comment }),
    );
  },
};
