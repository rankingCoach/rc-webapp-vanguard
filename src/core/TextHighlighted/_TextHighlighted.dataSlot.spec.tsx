import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { TextHighlighted } from './TextHighlighted';

describe('TextHighlighted data-slot', () => {
  // Exception: the root is Text's own element, so it carries Text's slot; TextHighlighted adds none.
  it('keeps the Text-owned root slot', () => {
    const { container } = render(<TextHighlighted>hello</TextHighlighted>);
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('text');
  });
});
