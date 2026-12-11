import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { CreditCard, CreditCardType } from './CreditCard';

describe('CreditCard data-slot contract', () => {
  it('slots the root with disabled as state', () => {
    const { container, rerender } = render(<CreditCard type={CreditCardType.Visa} disabled={false} small={false} />);
    const root = () => container.querySelector('[data-slot="credit-card"]') as HTMLElement;
    expect(root().tagName).toBe('DIV');
    expect(root().hasAttribute('data-disabled')).toBe(false);
    rerender(<CreditCard type={CreditCardType.Visa} disabled={true} small={false} />);
    expect(root().getAttribute('data-disabled')).toBe('');
  });
});
