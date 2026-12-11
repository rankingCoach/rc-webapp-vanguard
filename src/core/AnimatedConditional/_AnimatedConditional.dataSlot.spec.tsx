import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { AnimatedConditional } from './AnimatedConditional';

describe('AnimatedConditional data-slot contract', () => {
  it('slots the animated root; the none animation renders its children without a root', () => {
    const { container, unmount } = render(
      <AnimatedConditional condition={true} className={'mine'}>
        <span>child</span>
      </AnimatedConditional>,
    );
    const root = container.querySelector('[data-slot="animated-conditional"]');
    expect(root?.tagName).toBe('DIV');
    expect(root?.classList.contains('mine')).toBe(true);
    unmount();
    // The 'none' animation returns a fragment (no element of its own): nothing to slot.
    const none = render(
      <AnimatedConditional condition={true} animation={'none'}>
        <span>child</span>
      </AnimatedConditional>,
    );
    expect(none.container.querySelector('[data-slot="animated-conditional"]')).toBeNull();
    expect(none.container.firstElementChild?.tagName).toBe('SPAN');
  });
});
