import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { Render } from './Render';

describe('Render data-slot', () => {
  it('slots the keepInDom div and the className span', () => {
    const kept = render(
      <Render if={false} keepInDom={true}>
        x
      </Render>,
    );
    expect(kept.container.firstElementChild?.getAttribute('data-slot')).toBe('render');

    const span = render(
      <Render if={true} className={'c'}>
        x
      </Render>,
    );
    expect(span.container.firstElementChild?.tagName).toBe('SPAN');
    expect(span.container.firstElementChild?.getAttribute('data-slot')).toBe('render');
  });

  it('adds no element on the fragment path', () => {
    const { container } = render(<Render if={true}>x</Render>);
    expect(container.innerHTML).toBe('x');
  });
});
