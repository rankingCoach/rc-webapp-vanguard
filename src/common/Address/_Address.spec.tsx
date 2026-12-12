import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { Address } from './Address';

const copy = {
  title: 'Business type',
  editLabel: 'Edit business type',
  serveModelLabel: 'Customers come to us',
  visibilityLabel: 'Address shown on Google Maps and in directories',
};

test('shows supplied address details, the map slot, and forwards edit', () => {
  const onEdit = vi.fn();
  render(<Address {...copy} formattedAddress="12 Market Street" map={<span>Map preview</span>} onEdit={onEdit} />);

  expect(screen.getByText('Customers come to us')).toBeInTheDocument();
  expect(screen.getByText('Address shown on Google Maps and in directories')).toBeInTheDocument();
  expect(screen.getByText('12 Market Street')).toBeInTheDocument();
  expect(screen.getByTestId('business-profile-address-editable-card-geocode')).toHaveTextContent('Map preview');
  fireEvent.click(screen.getByRole('button'));
  expect(onEdit).toHaveBeenCalledOnce();
});

test('renders a read-only hidden address without map or edit action', () => {
  render(<Address {...copy} visibilityLabel="Address hidden" isAddressHidden />);
  expect(screen.getByText('Address hidden')).toBeInTheDocument();
  expect(screen.queryByTestId('business-profile-address-editable-card-geocode')).not.toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
