import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { EditPhoneNumbersForm } from './EditPhoneNumbersForm';

test('shows populated numbers and forwards an optional number removal', async () => {
  const onRemoveNumber = vi.fn();
  render(
    <EditPhoneNumbersForm
      numbers={{ primaryPhone: '5550100', mobilePhone: '5550101' }}
      onRemoveNumber={onRemoveNumber}
    />,
  );
  expect(screen.getByRole('textbox', { name: /^Phone number(?: Optional)?$/ })).toHaveValue('5550100');
  expect(screen.getByRole('textbox', { name: /^Mobile phone(?: Optional)?$/ })).toHaveValue('5550101');
  await userEvent.click(screen.getByRole('button', { name: 'Remove mobile phone' }));
  expect(onRemoveNumber).toHaveBeenCalledExactlyOnceWith('mobilePhone');
});

test('opens the optional WhatsApp field and shows the original requirements', async () => {
  const onNumberChange = vi.fn();
  render(<EditPhoneNumbersForm numbers={{}} onNumberChange={onNumberChange} />);
  const label = 'A Valid WhatsApp Business Phone Number';
  await waitFor(() => expect(screen.queryByText(label)).not.toBeInTheDocument());
  await userEvent.click(screen.getByRole('button', { name: 'Add WhatsApp' }));
  const input = await screen.findByRole('textbox', { name: /^WhatsApp(?: Optional)?$/ });
  await userEvent.type(input, '5');
  expect(screen.getByText(label)).toBeVisible();
  expect(onNumberChange).toHaveBeenLastCalledWith('whatsappPhone', '5');
});

test('keeps the drawer footer optional and disables both actions while saving', async () => {
  const onSave = vi.fn();
  const onCancel = vi.fn();
  const { rerender } = render(<EditPhoneNumbersForm numbers={{}} />);
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  rerender(<EditPhoneNumbersForm numbers={{}} showFooterButtons />);
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  rerender(
    <EditPhoneNumbersForm
      numbers={{}}
      showFooterButtons
      savable
      savingInProgress
      onSave={onSave}
      onCancel={onCancel}
    />,
  );
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  rerender(<EditPhoneNumbersForm numbers={{}} showFooterButtons savable onSave={onSave} onCancel={onCancel} />);
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onSave).toHaveBeenCalledOnce();
  expect(onCancel).toHaveBeenCalledOnce();
});
