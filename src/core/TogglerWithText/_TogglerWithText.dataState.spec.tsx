import { fireEvent, render } from '@test-utils/test-utils';
import React, { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { ChangeDetails } from '../../primitives/core/change-details';
import { TogglerWithText } from './TogglerWithText';

describe('TogglerWithText state attributes', () => {
  it('cancels the option change before updating the selected side or the bound form value', () => {
    const onValueChange = vi.fn((_value: string, details: ChangeDetails<'item-press'>) => details.cancel());
    const BoundToggler = () => {
      const [leftActive, setLeftActive] = useState(true);
      const props = { onValueChange, setLeftActive };
      return (
        <form>
          <input type="hidden" name="period" value={leftActive ? 'year' : 'month'} />
          <TogglerWithText {...props} left="Year" right={{ value: 'month', component: 'Month' }} togglerState="left" />
        </form>
      );
    };
    const { container, getByTestId } = render(<BoundToggler />);
    const form = container.querySelector('form')!;
    const left = getByTestId('left');
    const right = getByTestId('right');
    const event = new MouseEvent('click', { bubbles: true });

    fireEvent(right, event);

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('month', expect.objectContaining({
      reason: 'item-press', source: 'mouse', event, canceled: true,
    }));
    expect(left).toHaveAttribute('data-selected');
    expect(right).not.toHaveAttribute('data-selected');
    expect(new FormData(form).get('period')).toBe('year');

    onValueChange.mockImplementation(() => {});
    fireEvent.click(right);
    expect(right).toHaveAttribute('data-selected');
    expect(new FormData(form).get('period')).toBe('month');
  });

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
