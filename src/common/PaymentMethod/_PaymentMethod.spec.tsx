import { render, screen, within } from '@test-utils/test-utils';
import React from 'react';
import { describe, test } from 'vitest';
import { PaymentMethod, PaymentType } from './PaymentMethod';

describe('PaymentMethod component tests', () => {
  test('should render credit card payment method', async () => {
    render(
      <PaymentMethod type={PaymentType.CreditCard} data={{ cardNumber: '1111 2222 3333 4242', expireDate: '02/23' }} />,
    );

    const component = screen.getByTestId('credit-card-component');
    await within(component).findByText('XXXX XXXX XXXX 4242');
    await within(component).findByText('Expires on');
    await within(component).findByText('02/23');
  });

  test('should render sepa payment method', async () => {
    render(
      <PaymentMethod
        type={PaymentType.Sepa}
        data={{
          country: 'United Kingdom',
          accountOwner: 'Steve Buscemi',
          accountNumberOrIBAN: '1111222233334444555699',
        }}
      />,
    );

    const component = screen.getByTestId('sepa-component');
    await within(component).findByText('Country');
    await within(component).findByText('United Kingdom');
    await within(component).findByText('Account owner');
    await within(component).findByText('Steve Buscemi');
    await within(component).findByText('Account number or IBAN');
    await within(component).findByText('XXXXXXXXXXXXXXXXXX5699');
  });

  test('should render PayPal payment method', async () => {
    render(<PaymentMethod type={PaymentType.PayPal} data={{}} />);

    const component = screen.getByTestId('paypal-component');
    await within(component).findByText('You are using PayPal');
  });
});
