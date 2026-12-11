import { createMockReply, mockCallbacks, Story } from './_ReviewCardReply.default';

export default {};
export const AIDraft: Story = {
  args: {
    reply: createMockReply({
      isAIGenerated: true,
      publishingStatus: 'DRAFT',
      text: "Thank you for your positive feedback! We're delighted to hear that you had a great experience with our service.",
    }),
    ...mockCallbacks,
  },
};
