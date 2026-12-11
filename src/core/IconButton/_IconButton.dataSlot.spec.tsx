import { render } from '@test-utils/test-utils';
import { IconNames } from '@vanguard/Icon/IconNames';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { IconButton } from './IconButton';

describe('IconButton data-slot contract', () => {
  it('slots the button, with active as data-pressed and disabled as state', () => {
    const { container, rerender } = render(<IconButton isActive={false} icon={IconNames.add} />);
    const root = () => container.querySelector('[data-slot="icon-button"]') as HTMLElement;
    expect(root().getAttribute('role')).toBe('button');
    expect(root().hasAttribute('data-pressed')).toBe(false);
    expect(root().hasAttribute('data-disabled')).toBe(false);
    rerender(<IconButton isActive={true} isDisabled={true} icon={IconNames.add} />);
    expect(root().getAttribute('data-pressed')).toBe('');
    expect(root().getAttribute('data-disabled')).toBe('');
  });
});
