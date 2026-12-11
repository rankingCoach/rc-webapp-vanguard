import { createMockReply, mockCallbacks, Story } from './_ReviewCardReply.default';

export default {};
export const HumanReplyNoPermissions: Story = {
  args: {
    reply: createMockReply({
      canEdit: false,
      canDelete: false,
    }),
    ...mockCallbacks,
  },
};
