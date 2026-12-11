import { createMockReply, mockCallbacks, Story } from './_ReviewCardReply.default';

export default {};
export const HumanReplyNoAuthor: Story = {
  args: {
    reply: createMockReply({
      author: undefined,
    }),
    ...mockCallbacks,
  },
};
