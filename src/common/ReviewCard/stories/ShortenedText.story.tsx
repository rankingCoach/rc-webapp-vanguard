import { mockReview, Story } from './_ReviewCard.default';

export default {};
export const ShortenedText: Story = {
  args: {
    item: mockReview,
    hideReplies: false,
    theme: 'default',
    shortenTextTo: 50,
  },
};
