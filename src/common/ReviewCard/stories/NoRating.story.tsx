import { mockReviewNoRating, Story } from './_ReviewCard.default';

export default {};
export const NoRating: Story = {
  args: {
    item: mockReviewNoRating,
    hideReplies: false,
    theme: 'default',
  },
};
