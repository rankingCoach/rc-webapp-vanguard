import { createMockReply, mockCallbacks, Story } from './_ReviewCardReply.default';

export default {};
export const AIPublishingError: Story = {
  args: {
    reply: createMockReply({
      isAIGenerated: true,
      publishingStatus: 'PUBLISHING_ERROR',
      text: "Thank you for your positive feedback! We're delighted to hear that you had a great experience with our service.",
    }),
    ...mockCallbacks,
  },
};
