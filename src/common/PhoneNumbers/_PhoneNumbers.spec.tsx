import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { PhoneNumbers } from './PhoneNumbers';

const labels = {
  title: 'Business phone numbers', edit: 'Edit business phone numbers',
  primary: 'Main number', additional: 'Additional phone number', mobile: 'Mobile phone',
  fax: 'Fax', whatsapp: 'WhatsApp', sms: 'SMS',
};

test('shows supplied numbers and forwards the edit action', () => {
  const onEdit = vi.fn();
  render(<PhoneNumbers labels={labels} numbers={{ primary: '111', whatsapp: '222' }} onEdit={onEdit} />);
  expect(screen.getByText('111')).toBeInTheDocument();
  expect(screen.getByText('222')).toBeInTheDocument();
  expect(screen.getByText('WhatsApp')).toBeInTheDocument();
  expect(screen.queryByText('Fax')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button'));
  expect(onEdit).toHaveBeenCalledOnce();
});

test('labels every populated row and hides edit in read-only mode', () => {
  render(<PhoneNumbers labels={labels} numbers={{ primary: '111', additional: '222', mobile: '333', fax: '444', whatsapp: '555', sms: '666' }} />);
  for (const label of ['Main number', 'Additional phone number', 'Mobile phone', 'Fax', 'WhatsApp', 'SMS']) {
    expect(screen.getByText(label)).toBeInTheDocument();
  }
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
