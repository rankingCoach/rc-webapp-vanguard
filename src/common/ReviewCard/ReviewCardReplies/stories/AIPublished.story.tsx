import { createMockReply, mockCallbacks, Story } from './_ReviewCardReply.default';

export default {};
export const AIPublished: Story = {
  args: {
    reply: createMockReply({
      isAIGenerated: true,
      publishingStatus: 'PUBLISHED',
      text: "Thank you for your positive feedback! We're delighted to hear that you had a great experience with our service.",
    }),
    ...mockCallbacks,
  },
};
