import { render, screen } from '@test-utils/test-utils';
import { fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';
import { ChangePasswordModal } from './ChangePasswordModal';

const saveButton = () => screen.getByText('Save and continue to offer').closest('button') as HTMLButtonElement;

const fillPasswords = (password: string, confirmPassword: string) => {
  fireEvent.change(document.getElementById('password') as HTMLInputElement, { target: { value: password } });
  fireEvent.change(document.getElementById('confirmPassword') as HTMLInputElement, {
    target: { value: confirmPassword },
  });
};

describe('ChangePasswordModal component tests', () => {
  test('should render with the account email and a disabled save button', async () => {
    render(<ChangePasswordModal close={() => {}} email={'owner@example.com'} onSave={() => Promise.resolve()} />);

    expect(await screen.findByText('Add a new password')).toBeTruthy();
    expect(document.body.textContent).toContain('owner@example.com');
    expect(saveButton().disabled).toBe(true);
  });

  test('saves the passwords and closes with isOk', async () => {
    const onSave = vi.fn(() => Promise.resolve());
    const close = vi.fn();
    render(<ChangePasswordModal close={close} email={'owner@example.com'} onSave={onSave} />);

    fillPasswords('new-secret', 'new-secret');
    await waitFor(() => expect(saveButton().disabled).toBe(false));
    fireEvent.click(saveButton());

    expect(onSave).toHaveBeenCalledWith({ password: 'new-secret', confirmPassword: 'new-secret' });
    await waitFor(() => expect(close).toHaveBeenCalledWith({ isOk: true }));
  });

  test('shows the rejection message and stays open', async () => {
    const onSave = vi.fn(() => Promise.reject('Passwords do not match'));
    const close = vi.fn();
    render(<ChangePasswordModal close={close} email={'owner@example.com'} onSave={onSave} />);

    fillPasswords('new-secret', 'other-secret');
    await waitFor(() => expect(saveButton().disabled).toBe(false));
    fireEvent.click(saveButton());

    expect(await screen.findByText('Passwords do not match')).toBeTruthy();
    expect(close).not.toHaveBeenCalled();
  });
});
