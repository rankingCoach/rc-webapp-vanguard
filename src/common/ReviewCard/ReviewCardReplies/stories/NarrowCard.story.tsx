import { expect, waitFor, within } from 'storybook/test';
import { withReplyPermission } from '../../stories/reply-permission-fixture';
import { ReviewCardReply } from '../ReviewCardReply';
import { createMockReply, mockCallbacks, Story } from './_ReviewCardReply.default';

const replies = {
  'long name': createMockReply({ author: { name: 'Restaurant Zur Alten Donaudampfschifffahrt GmbH' } }),
  'word longer than the row': createMockReply({
    author: { name: 'www.restaurant-zur-alten-donaudampfschifffahrt.example' },
  }),
  'AI draft': createMockReply({ isAIGenerated: true, publishingStatus: 'DRAFT' }),
  'short name': createMockReply(),
};

export default {};
/** 264 px, a review card on a 360 px phone: Edit and Delete stay inside the row, on a second line if they must. */
export const NarrowCard: Story = {
  decorators: [withReplyPermission],
  render: () => (
    <div style={{ width: 264 }}>
      {Object.entries(replies).map(([name, reply]) => (
        <div key={name} data-testid={name}>
          <ReviewCardReply reply={reply} {...mockCallbacks} />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    for (const name of Object.keys(replies)) {
      const reply = await within(canvasElement).findByTestId(name);
      await waitFor(() => expect(reply.querySelectorAll('button svg')).toHaveLength(2));
      const box = reply.getBoundingClientRect();
      const row = within(reply).getByTestId('review-card-reply-edit-button').closest('[class*="replyAuthor"]')!;
      for (const child of row.querySelectorAll('*')) {
        await expect(child.getBoundingClientRect().right, name).toBeLessThanOrEqual(box.right + 0.5);
      }
      const remove = within(reply).getByTestId('review-card-reply-delete-button').getBoundingClientRect();
      await expect(box.right - remove.right, name).toBeLessThanOrEqual(0.5);
    }
  },
};
