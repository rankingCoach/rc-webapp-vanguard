import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { AnimatedSwitchConditional } from './AnimatedSwitchConditional';

describe('AnimatedSwitchConditional data-slot contract', () => {
  it('slots the positioned root and the animated item', () => {
    const { container } = render(
      <AnimatedSwitchConditional condition={true}>
        <span>child</span>
      </AnimatedSwitchConditional>,
    );
    const root = container.querySelector('[data-slot="animated-switch-conditional"]');
    expect(root?.tagName).toBe('DIV');
    expect(root?.querySelector('[data-slot="animated-switch-conditional-item"]')?.textContent).toBe('child');
  });
});
