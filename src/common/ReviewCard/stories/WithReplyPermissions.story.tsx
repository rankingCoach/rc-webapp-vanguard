import { expect, within } from 'storybook/test';
import { mockReview, Story } from './_ReviewCard.default';
import { withReplyPermission } from './reply-permission-fixture';

export default {};
export const WithReplyPermissions: Story = {
  args: {
    item: mockReview,
    hideReplies: false,
    theme: 'default',
    shortenTextTo: 125,
    autoOpenProposedText: true,
  },
  decorators: [withReplyPermission],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(mockReview.message ?? 'NON_EXISTENT')).toBeInTheDocument();
  },
};
