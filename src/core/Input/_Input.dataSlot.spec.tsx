import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { Input } from './Input';

describe('Input data-slot contract', () => {
  it('slots its own root; the field inside stays InputBase-owned', () => {
    const { container } = render(<Input className={'mine'} />);
    const root = container.firstElementChild as HTMLElement;
    expect(root.getAttribute('data-slot')).toBe('input');
    expect(root.classList.contains('mine')).toBe(true);
    expect(root.querySelector('input')).not.toBeNull();
  });
});
