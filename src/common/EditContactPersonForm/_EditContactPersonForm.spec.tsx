import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { EditContactPersonForm } from './EditContactPersonForm';

const contact = {
  gender: 'f',
  academicTitle: 'Dr.',
  firstName: 'Alex',
  lastName: 'River',
  email: 'alex@example.test',
};

test('shows the contact details and delegates radio and field changes', async () => {
  const onGenderChange = vi.fn();
  const onFieldChange = vi.fn();
  const user = userEvent.setup();
  const { rerender } = render(
    <EditContactPersonForm {...contact} onGenderChange={onGenderChange} onFieldChange={onFieldChange} />,
  );
  expect(screen.getByRole('radio', { name: 'Ms.' })).toBeChecked();
  expect(screen.getByRole('textbox', { name: /^Title(?:\s*Optional)?$/ })).toHaveValue('Dr.');
  expect(screen.getByRole('textbox', { name: /^First Name/ })).toHaveValue('Alex');
  expect(screen.getByRole('textbox', { name: /^Last Name/ })).toHaveValue('River');

  await user.click(screen.getByText('Mr.'));
  expect(onGenderChange).toHaveBeenCalledExactlyOnceWith('m');
  rerender(<EditContactPersonForm {...contact} gender="m" onFieldChange={onFieldChange} />);
  expect(screen.getByRole('radio', { name: 'Mr.' })).toBeChecked();

  const email = screen.getByRole('textbox', { name: /^Email/ });
  expect(email).toHaveValue('alex@example.test');
  expect(email).toBeRequired();
  await user.type(email, 'x');
  expect(onFieldChange).toHaveBeenLastCalledWith('email', 'alex@example.testx');
});

test('allows the host to hide actions, prevent saving, and cancel a pending save', async () => {
  const onSave = vi.fn();
  const onCancel = vi.fn();
  const user = userEvent.setup();
  const { rerender } = render(<EditContactPersonForm {...contact} showFooterButtons={false} />);
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();

  rerender(<EditContactPersonForm {...contact} onSave={onSave} onCancel={onCancel} />);
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

  rerender(<EditContactPersonForm {...contact} savable savingInProgress onSave={onSave} onCancel={onCancel} />);
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onCancel).toHaveBeenCalledOnce();

  rerender(<EditContactPersonForm {...contact} savable onSave={onSave} onCancel={onCancel} />);
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect(onSave).toHaveBeenCalledOnce();
});
