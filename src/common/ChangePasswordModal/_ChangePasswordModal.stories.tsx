import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { ChangePasswordModal } from './ChangePasswordModal';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/ChangePasswordModal',
    component: ChangePasswordModal,
    extra: {
      ...disableControls(['']),
    },
  }),
};

type Story = StoryObj<typeof ChangePasswordModal>;

/** Save succeeds (no request: the promise resolves locally). */
export const Default: Story = {
  args: { email: 'owner@example.com', close: () => {}, onSave: () => Promise.resolve() },
};

/** Save fails: the message from the rejection shows under the inputs. */
export const SaveError: Story = {
  args: {
    email: 'owner@example.com',
    close: () => {},
    onSave: () => Promise.reject('The password could not be changed. Please try again.'),
  },
};
