import { render, screen } from '@test-utils/test-utils';
import { within } from '@testing-library/react';
import React from 'react';
import { describe, test } from 'vitest';
import { OrderSummary } from './OrderSummary';

describe('OrderSummary component tests', () => {
  test('should render', async () => {
    render(
      <OrderSummary
        orderItems={[
          {
            name: 'rankingCoach 360',
            type: 'subscription',
            priceWithCurrency: '60.00$',
          },
          {
            name: 'Ads Prepaid Budget',
            type: 'adsCredit',
            priceWithCurrency: '50.00$',
            discount: null,
            description: null,
          },
        ]}
        vat={{ percentage: 20, vatWithCurrency: '19.00$' }}
        totalWithCurrency="114.00$"
      />,
    );

    const component = screen.getByTestId('order-summary-component');
    await within(component).findByText('Order summary');
    await within(component).findByText('rankingCoach 360');
    await within(component).findByText('60.00$');
    await within(component).findByText('Ads Prepaid Budget');
    await within(component).findByText('50.00$');
    await within(component).findByText('VAT');
    await within(component).findByText('(20%)');
    await within(component).findByText('19.00$');
    await within(component).findByText('Total');
    await within(component).findByText(':');
    await within(component).findByText('114.00$');
  });
});
