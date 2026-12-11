import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { IMaskInput } from './IMaskInput';

describe('IMaskInput data-slot contract', () => {
  it('slots the input element; a consumer data-slot still wins', () => {
    const { container, rerender } = render(<IMaskInput mask={'00'} />);
    expect(container.querySelector('input')?.getAttribute('data-slot')).toBe('imask-input');
    rerender(<IMaskInput mask={'00'} {...{ 'data-slot': 'mine' }} />);
    expect(container.querySelector('input')?.getAttribute('data-slot')).toBe('mine');
  });
});
