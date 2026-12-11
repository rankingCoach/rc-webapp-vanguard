import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { SlideTransition } from './SlideTransition';

describe('SlideTransition data-slot', () => {
  it('slots each transition item (the root is a fragment)', () => {
    const { container } = render(<SlideTransition>{[<p key={0}>a</p>, <p key={1}>b</p>]}</SlideTransition>);
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('slide-transition-item');
  });
});
