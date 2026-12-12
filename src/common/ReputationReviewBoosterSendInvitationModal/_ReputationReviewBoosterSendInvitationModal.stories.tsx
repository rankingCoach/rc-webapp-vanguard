import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import {
  ReputationReviewBoosterSendInvitationModal, type ReputationReviewBoosterSendInvitationModalProps,
} from './ReputationReviewBoosterSendInvitationModal';

const meta = {
  title: 'Vanguard/Common/ReputationReviewBoosterSendInvitationModal',
  component: ReputationReviewBoosterSendInvitationModal,
  args: {
    title: 'Email preview',
    messageLabel: 'Message',
    previewLabel: 'Preview',
    form: <label>Subject <input defaultValue="Share your experience" /></label>,
    preview: <p>Hello Morgan, share your experience.</p>,
    tone: {
      label: 'Choose the tone of voice for your message',
      value: 'friendly',
      options: [{ key: 'friendly', value: 'friendly', title: 'Friendly' }],
      onValueChange: fn(),
    },
    send: { label: 'Send invitation', onClick: fn() },
    saveDefault: { label: 'Send and save default', onClick: fn() },
    cancelLabel: 'Cancel',
    onClose: fn(),
  },
} satisfies Meta<typeof ReputationReviewBoosterSendInvitationModal>;
export default meta;
type Story = StoryObj<typeof meta>;

const expectModalVisible = async (container: HTMLElement, label: string) => {
  const canvas = within(container);
  await waitFor(() => expect(canvas.getByText('Email preview')).toBeVisible(), { timeout: 10000 });
  await waitFor(() => expect(canvas.getAllByText(label)[0]).toBeVisible(), { timeout: 10000 });
};

const setDesignLanguage = () => {
  const { body } = document;
  const previous = body.getAttribute('data-design-language');
  body.setAttribute('data-design-language', 'designLanguage');
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  };
};

export const SingleCustomer: Story = {
  play: ({ canvasElement }) => expectModalVisible(canvasElement, 'Send invitation'),
};
export const ManyCustomers: Story = {
  args: { send: { label: 'Send invitations', onClick: fn() } },
  play: ({ canvasElement }) => expectModalVisible(canvasElement, 'Send invitations'),
};
export const FirstRequest: Story = {
  args: { tone: undefined, cancelLabel: undefined, saveDefault: undefined },
  play: ({ canvasElement }) => expectModalVisible(canvasElement, 'Send invitation'),
};
export const FreeUser: Story = SingleCustomer;
export const TemplateLoading: Story = {
  args: { previewLoading: true, send: { label: 'Send invitation', onClick: fn(), disabled: true } },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(within(canvasElement).getByText('Email preview')).toBeVisible(), { timeout: 10000 });
  },
};

const SendingPreview = (args: ReputationReviewBoosterSendInvitationModalProps) => {
  const [loading, setLoading] = useState(false);
  return (
    <ReputationReviewBoosterSendInvitationModal
      {...args}
      send={{ ...args.send, loading, onClick: () => setLoading(true) }}
    />
  );
};

export const Sending: Story = {
  render: (args) => <SendingPreview {...args} />,
  play: async ({ canvasElement }) => {
    await expectModalVisible(canvasElement, 'Send invitation');
    const send = within(canvasElement).getByRole('button', { name: 'Send invitation' });
    await waitFor(() => expect(send).toBeEnabled(), { timeout: 10000 });
    await userEvent.click(send);
    await waitFor(() => expect(send).toBeDisabled(), { timeout: 10000 });
  },
};

export const DesignLanguageManyCustomers: Story = {
  ...ManyCustomers,
  beforeEach: setDesignLanguage,
  play: async ({ canvasElement }) => {
    await expectModalVisible(canvasElement, 'Send invitations');
    await waitFor(() => expect(within(canvasElement).getByTestId('send-invitation-preview')).toBeVisible(), { timeout: 10000 });
  },
};
export const DesignLanguageFirstRequest: Story = {
  ...FirstRequest,
  beforeEach: setDesignLanguage,
  play: async ({ canvasElement }) => {
    await expectModalVisible(canvasElement, 'Send invitation');
    await expect(within(canvasElement).queryByTestId('send-invitation-send-default')).toBeNull();
  },
};
export const DesignLanguageTemplateLoading: Story = { ...TemplateLoading, beforeEach: setDesignLanguage };
