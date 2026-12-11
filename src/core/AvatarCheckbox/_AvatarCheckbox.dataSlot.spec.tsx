import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { AvatarCheckbox } from './AvatarCheckbox';

describe('AvatarCheckbox data-slot contract', () => {
  it('slots the root and its avatar and check parts, with checked and disabled as state', () => {
    const { container, rerender } = render(<AvatarCheckbox checked={false} />);
    const root = () => container.querySelector('[data-slot="avatar-checkbox"]') as HTMLElement;
    expect(root().tagName).toBe('DIV');
    expect(root().hasAttribute('data-checked')).toBe(false);
    expect(root().hasAttribute('data-disabled')).toBe(false);
    expect(root().querySelector('[data-slot="avatar-checkbox-avatar"]')?.tagName).toBe('SPAN');
    expect(root().querySelector('[data-slot="avatar-checkbox-check"]')?.tagName).toBe('SPAN');
    rerender(<AvatarCheckbox checked={true} disabled={true} />);
    expect(root().getAttribute('data-checked')).toBe('');
    expect(root().getAttribute('data-disabled')).toBe('');
  });
});
