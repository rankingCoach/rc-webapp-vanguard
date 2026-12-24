import type { Meta, StoryObj } from '@storybook/react';
import { page } from '@test-utils/storybook-browser-events';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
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

export const SingleCustomer: Story = {
  play: ({ canvasElement }) => expectModalVisible(canvasElement, 'Send invitation'),
};
export const ManyCustomers: Story = {
  args: { send: { label: 'Send invitations', onClick: fn() } },
  play: async ({ canvasElement }) => {
    await expectModalVisible(canvasElement, 'Send invitations');
    await expect(within(canvasElement).getByTestId('send-invitation-preview')).toBeVisible();
    await expectClassicPaint(canvasElement.querySelector('.modal-content')!, 'dialog');
  },
};
export const FirstRequest: Story = {
  args: { tone: undefined, cancelLabel: undefined, saveDefault: undefined },
  play: async ({ canvasElement }) => {
    await expectModalVisible(canvasElement, 'Send invitation');
    await expect(within(canvasElement).queryByTestId('send-invitation-send-default')).toBeNull();
    await expectClassicPaint(canvasElement.querySelector('.modal-content')!, 'dialog');
  },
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
      send={{
        ...args.send,
        loading,
        onClick: () => {
          args.send.onClick();
          setLoading(true);
        },
      }}
    />
  );
};

// The button shows a spinner and takes no second click while the request runs.
export const Sending: Story = {
  args: { send: { label: 'Send invitation', onClick: fn() } },
  render: (args) => <SendingPreview {...args} />,
  play: async ({ canvasElement, args }) => {
    await expectModalVisible(canvasElement, 'Send invitation');
    const send = within(canvasElement).getByRole('button', { name: 'Send invitation' });
    await waitFor(() => expect(send).toBeEnabled(), { timeout: 10000 });
    await userEvent.click(send);
    await waitFor(() => expect(send.querySelector('[class*="loader-spinner"]')).toBeVisible(), { timeout: 10000 });
    await userEvent.click(send);
    await expect(args.send.onClick).toHaveBeenCalledOnce();
  },
};

// Phones show the form or the e-mail, picked with the segment.
export const PhoneLongTexts: Story = {
  globals: { theme: 'dark' },
  args: {
    title: 'Vorschau der E-Mail-Einladung zur Bewertung',
    messageLabel: 'Nachricht bearbeiten',
    previewLabel: 'E-Mail-Vorschau',
    tone: {
      label: 'Wählen Sie die Tonalität Ihrer Nachricht',
      value: 'friendly',
      options: [{ key: 'friendly', value: 'friendly', title: 'Freundlich' }],
      onValueChange: fn(),
    },
    send: { label: 'Bewertungseinladungen verschicken', onClick: fn() },
    saveDefault: { label: 'Verschicken und als Standard speichern', onClick: fn() },
    cancelLabel: 'Abbrechen',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const previousViewport = [window.innerWidth, window.innerHeight] as const;
    try {
      await page.viewport(360, 844);
      await waitFor(() => expect(canvas.getByTestId('send-invitation-view-preview')).toBeVisible(), { timeout: 10000 });
      const dialog = canvasElement.querySelector<HTMLElement>('.modal-content')!;
      await expect(canvas.getByTestId('send-invitation-preview')).not.toBeVisible();
      await waitFor(() => expect(dialog.getAnimations({ subtree: true })).toHaveLength(0));
      await expectClassicPaint(dialog, 'form');
      await userEvent.click(canvas.getByTestId('send-invitation-view-preview'));
      await expect(canvas.getByTestId('send-invitation-preview')).toBeVisible();
      await expect(canvas.getByLabelText('Subject')).not.toBeVisible();
      await expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth);
      for (const button of canvas.getAllByRole('button')) {
        await expect(button.scrollWidth, button.textContent ?? '').toBeLessThanOrEqual(button.clientWidth);
      }
    } finally {
      await page.viewport(...previousViewport);
    }
  },
};
