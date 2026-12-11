import { createMockReply, mockCallbacks, Story } from './_ReviewCardReply.default';

export default {};
export const Default: Story = {
  args: {
    reply: createMockReply(),
    ...mockCallbacks,
  },
};
