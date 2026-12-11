import { ToggleButton } from '@vanguard/ToggleButton/ToggleButton';
import { ToggleButtonGroup } from '@vanguard/ToggleButtonGroup/ToggleButtonGroup';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '../../../test-utils/test-utils';

/** 5.0 contract: onValueChange(value, details) with reason item-press; controlled only, so not cancelable. */
describe('ToggleButtonGroup onValueChange (5.0 contract)', () => {
  it('reports the next value with item-press, the native event and the source', () => {
    const onValueChange = vi.fn();
    render(
      <ToggleButtonGroup exclusive value={'a'} onValueChange={onValueChange}>
        <ToggleButton value={'a'}>{'A'}</ToggleButton>
        <ToggleButton value={'b'}>{'B'}</ToggleButton>
      </ToggleButtonGroup>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'B' }));
    expect(onValueChange).toHaveBeenCalledTimes(1);
    const [value, details] = onValueChange.mock.calls[0];
    expect(value).toBe('b');
    expect(details.reason).toBe('item-press');
    expect(details.event).toBeInstanceOf(MouseEvent);
    expect(details.source).toBe('mouse');
  });

  it('is controlled only: details have no cancel, and the pressed state follows the value prop alone', () => {
    const onValueChange = vi.fn();
    render(
      <ToggleButtonGroup value={['a']} onValueChange={onValueChange}>
        <ToggleButton value={'a'}>{'A'}</ToggleButton>
        <ToggleButton value={'b'}>{'B'}</ToggleButton>
      </ToggleButtonGroup>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'B' }));
    const [value, details] = onValueChange.mock.calls[0];
    expect(value).toEqual(['a', 'b']);
    expect('cancel' in details).toBe(false);
    expect(screen.getByRole('button', { name: 'B' }).getAttribute('aria-pressed')).toBe('false');
  });
});
