import { fireEvent, render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { TogglerWithText } from './TogglerWithText';

describe('TogglerWithText state attributes', () => {
  it('flags data-selected on the active side and moves it on click', () => {
    const { container } = render(<TogglerWithText left={'Left'} right={'Right'} togglerState={'left'} />);
    const left = container.querySelector('[data-slot="toggler-with-text-left"]')!;
    const right = container.querySelector('[data-slot="toggler-with-text-right"]')!;
    expect(left.getAttribute('data-selected')).toBe('');
    expect(right.hasAttribute('data-selected')).toBe(false);
    fireEvent.click(right);
    expect(left.hasAttribute('data-selected')).toBe(false);
    expect(right.getAttribute('data-selected')).toBe('');
  });
});
