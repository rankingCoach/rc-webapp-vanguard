import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { PhoneNumber } from './PhoneNumber';

describe('PhoneNumber data-slot', () => {
  it('slots the PhoneNumber root', () => {
    const { container } = render(<PhoneNumber />);
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('phone-number');
  });
});
