import { mockReviewLowRating, Story } from './_ReviewCard.default';

export default {};
export const LowRating: Story = {
  args: {
    item: mockReviewLowRating,
    hideReplies: false,
    theme: 'default',
  },
};
