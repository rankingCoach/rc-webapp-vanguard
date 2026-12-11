import { appScreen, render } from '@test-utils/test-utils';
import { findByTestId, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, test } from 'vitest';
import { InvoiceAddress } from './InvoiceAddress';

describe('InvoiceAddress component tests', () => {
  test('should render', async () => {
    render(<InvoiceAddress invoiceCompanyName={'test name'} formattedAddress={'test address'} />);
  });

  test('should render name', async () => {
    const name = 'Test name';
    const address = 'Test address';

    render(<InvoiceAddress invoiceCompanyName={name} formattedAddress={address} />);

    const nameEl = await screen.findByTestId('name');
    expect(nameEl.innerHTML).toBe(name);
  });

  test('should render address', async () => {
    const name = 'Test name';
    const address = 'Test address';

    render(<InvoiceAddress invoiceCompanyName={name} formattedAddress={address} />);

    const addressEl = await screen.findByTestId('address');
    expect(addressEl.innerHTML).toBe(address);
  });
});
