import { mockReviewWithAuthoredReply, Story } from './_ReviewCard.default';
import { withReplyPermission } from './reply-permission-fixture';

export default {};
/**
 * ADO chat presentation (owner 2026-10-26): icon + name + stars share a row, no "From %directoryName%" line, a
 * published human reply shows "Your reply" (never the business name again) with compact Edit/Delete icon buttons.
 * The right + feature flag are seeded directly (isolated story, no project fetch runs here) so the Edit/Delete
 * icons actually render.
 */
export const Compact: Story = {
  args: {
    item: mockReviewWithAuthoredReply,
    theme: 'compact',
  },
  decorators: [withReplyPermission],
};
