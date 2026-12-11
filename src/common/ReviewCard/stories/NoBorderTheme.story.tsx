import { mockReview, Story } from './_ReviewCard.default';

export default {};
export const NoBorderTheme: Story = {
  args: {
    item: mockReview,
    theme: 'no-border',
  },
};
