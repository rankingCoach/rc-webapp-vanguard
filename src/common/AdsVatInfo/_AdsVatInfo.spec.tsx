import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { AdsVatInfo } from './AdsVatInfo';

test('shows the VAT copy and uses the caller-supplied payment-fee notice when given', () => {
  const { rerender } = render(<AdsVatInfo formattedVatText="VAT and taxes not included" />);
  expect(screen.getByText('All ads usage and budget settings are net prices (VAT and taxes not included).')).toBeInTheDocument();

  rerender(<AdsVatInfo paymentFeeNotice={{ text: 'Prices include a %fee%% processing fee.', replacements: { fee: 3 } }} />);
  expect(screen.getByText('Prices include a 3% processing fee.')).toBeInTheDocument();
  expect(screen.queryByText(/net prices/)).not.toBeInTheDocument();
});
