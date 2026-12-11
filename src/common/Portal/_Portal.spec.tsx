import { render } from '@test-utils/test-utils';
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import Portal from './Portal';

describe('Portal', () => {
  afterEach(() => {
    document.getElementById('portal-target')?.remove();
  });

  it('renders its children into the element with the target id', () => {
    const target = document.createElement('div');
    target.id = 'portal-target';
    document.body.appendChild(target);
    render(
      <Portal targetId={'portal-target'}>
        <span>Ported</span>
      </Portal>,
    );
    expect(target.textContent).toBe('Ported');
  });

  it('renders nothing when the target does not exist', () => {
    const { container } = render(
      <Portal targetId={'missing'}>
        <span>Nowhere</span>
      </Portal>,
    );
    expect(container.textContent).toBe('');
    expect(document.body.textContent).not.toContain('Nowhere');
  });
});
