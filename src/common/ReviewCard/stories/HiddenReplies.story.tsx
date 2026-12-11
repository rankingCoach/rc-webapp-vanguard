import { mockReviewWithReplies, Story } from './_ReviewCard.default';

export default {};
export const HiddenReplies: Story = {
  args: {
    item: mockReviewWithReplies,
    hideReplies: true,
    theme: 'default',
  },
};
