import { fireEvent, render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { AvatarCheckbox } from './AvatarCheckbox';

const root = (container: HTMLElement) => container.querySelector('[data-slot="avatar-checkbox"]') as HTMLElement;

describe('AvatarCheckbox onCheckedChange (5.0 contract)', () => {
  it('reports the next checked state with ChangeDetails: reason press, the native event, source', () => {
    const onCheckedChange = vi.fn();
    const { container } = render(<AvatarCheckbox icon={null} onCheckedChange={onCheckedChange} />);
    fireEvent.click(root(container));
    expect(onCheckedChange).toHaveBeenCalledTimes(1);
    const [checked, details] = onCheckedChange.mock.calls[0];
    expect(checked).toBe(true);
    expect(details.reason).toBe('press');
    expect(details.event).toBeInstanceOf(MouseEvent);
    expect(details.source).toBe('mouse');
    expect(root(container).hasAttribute('data-checked')).toBe(true);
  });

  it('is not cancelable (its nested CheckBox and form binding update first): details have no cancel, on the real checkbox too', () => {
    const onCheckedChange = vi.fn();
    const { container } = render(<AvatarCheckbox icon={null} onCheckedChange={onCheckedChange} />);
    fireEvent.click(container.querySelector('input[type="checkbox"]') as HTMLInputElement);
    expect(onCheckedChange).toHaveBeenCalled();
    // 4.x behaviour kept: one click on the real checkbox reports several times (nested CheckBox, its container click and
    // the outer div); the last report matches the resulting state.
    expect(onCheckedChange.mock.calls.at(-1)?.[0]).toBe(true);
    for (const [, details] of onCheckedChange.mock.calls) {
      expect('cancel' in details).toBe(false);
      expect('canceled' in details).toBe(false);
    }
    expect(root(container).hasAttribute('data-checked')).toBe(true);
  });
});
