import { expect, within } from 'storybook/test';
import { mockReview, Story } from './_ReviewCard.default';

export default {};
export const Default: Story = {
  args: {
    item: mockReview,
    hideReplies: false,
    theme: 'default',
    shortenTextTo: 125,
    autoOpenProposedText: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(mockReview.message ?? 'NON_EXISTENT')).toBeInTheDocument();
  },
};
