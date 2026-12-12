import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { ReputationReviewBoosterSendInvitationModal } from './ReputationReviewBoosterSendInvitationModal';

const props = {
  title: 'Email preview',
  messageLabel: 'Message',
  previewLabel: 'Preview',
  form: <label>Subject <input /></label>,
  preview: <p>Invitation preview</p>,
  send: { label: 'Send invitation', onClick: vi.fn() },
  onClose: vi.fn(),
};

test('classic first invitation renders the form and preview with only the send footer action', () => {
  render(<ReputationReviewBoosterSendInvitationModal {...props} />);
  expect(screen.getByText('Email preview')).toBeInTheDocument();
  expect(screen.getByLabelText('Subject')).toBeInTheDocument();
  expect(screen.getByText('Invitation preview')).toBeInTheDocument();
  expect(screen.queryByText('Cancel')).not.toBeInTheDocument();
  expect(screen.queryByText('Send and save default')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Send invitation' }));
  expect(props.send.onClick).toHaveBeenCalledOnce();
});

test('design language keeps both send actions and swaps the loading preview while preserving the form', () => {
  const close = vi.fn();
  const save = vi.fn();
  document.body.setAttribute('data-design-language', 'designLanguage');
  try {
    const { rerender } = render(
      <ReputationReviewBoosterSendInvitationModal
        {...props}
        onClose={close}
        send={{ ...props.send, disabled: true }}
        saveDefault={{ label: 'Send and save default', onClick: save }}
        cancelLabel="Cancel"
        previewLoading
      />,
    );
    expect(screen.getByRole('button', { name: 'Send invitation' })).toBeDisabled();
    expect(screen.queryByText('Invitation preview')).not.toBeInTheDocument();
    expect(screen.getByTestId('send-invitation-preview').querySelector('[aria-busy="true"]')).toBeInTheDocument();
    expect(screen.getByLabelText('Subject')).toBeInTheDocument();

    rerender(
      <ReputationReviewBoosterSendInvitationModal
        {...props}
        onClose={close}
        saveDefault={{ label: 'Send and save default', onClick: save }}
        cancelLabel="Cancel"
      />,
    );
    expect(within(screen.getByTestId('send-invitation-preview')).getByText('Invitation preview')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Send and save default' }));
    expect(save).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(close).toHaveBeenCalledOnce();
  } finally {
    document.body.removeAttribute('data-design-language');
  }
});
