import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { StarRating } from './StarRating';

describe('StarRating state attributes', () => {
  it('flags data-checked on full stars only (aria-checked true)', () => {
    const { container } = render(<StarRating value={2.5} size={16} />);
    const stars = [...container.querySelectorAll('[data-slot="star"]')];
    expect(stars.map((s) => s.getAttribute('aria-checked'))).toEqual(['true', 'true', 'mixed', 'false', 'false']);
    expect(stars.map((s) => s.hasAttribute('data-checked'))).toEqual([true, true, false, false, false]);
  });
});
