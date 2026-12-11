import { appScreen, render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, test } from 'vitest';

import { DiscountBadge } from './DiscountBadge';

describe('DiscountBadge component tests', () => {
  test('should render', async () => {
    render(<DiscountBadge percentValue={30} resellerName={'123reg'} />);
  });

  test('should render discount and reseller name', async () => {
    const discount = 10;
    const resellerName = 'World4you';

    render(<DiscountBadge percentValue={discount} resellerName={resellerName} />);

    const discountEl = await appScreen.findByTestId('discount');
    expect(discountEl.innerHTML).toBe(`${discount}%`);

    const descriptionEl = await appScreen.findByTestId('description');
    expect(descriptionEl.innerHTML).toContain(resellerName);
  });
});
