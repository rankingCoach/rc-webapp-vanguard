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

  it('details.cancel() keeps it as it is', () => {
    const { container } = render(
      <AvatarCheckbox icon={null} onCheckedChange={(_checked, details) => details.cancel()} />,
    );
    fireEvent.click(root(container));
    expect(root(container).hasAttribute('data-checked')).toBe(false);
  });
});
