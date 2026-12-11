import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { CardMotion } from './CardMotion';

describe('CardMotion data-slot contract', () => {
  it('slots the animated root, and the shell and content parts of the glow-in preset', () => {
    const { container, rerender } = render(
      <CardMotion delay={0}>
        <span>card</span>
      </CardMotion>,
    );
    expect(container.querySelector('[data-slot="card-motion"]')?.tagName).toBe('DIV');
    expect(container.querySelector('[data-slot="card-motion-shell"]')).toBeNull();
    rerender(
      <CardMotion delay={0} glowIn={true}>
        <span>card</span>
      </CardMotion>,
    );
    const shell = container.querySelector('[data-slot="card-motion"] > [data-slot="card-motion-shell"]');
    expect(shell?.tagName).toBe('DIV');
    expect(shell?.querySelector('[data-slot="card-motion-content"]')?.textContent).toBe('card');
  });
});
