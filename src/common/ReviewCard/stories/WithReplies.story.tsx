import { mockReviewWithReplies, Story } from './_ReviewCard.default';

export default {};
export const WithReplies: Story = {
  args: {
    item: mockReviewWithReplies,
    hideReplies: false,
    theme: 'default',
  },
};
