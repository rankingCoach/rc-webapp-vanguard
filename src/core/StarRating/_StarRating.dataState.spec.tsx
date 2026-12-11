import { fireEvent, render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { StarRating } from './StarRating';

describe('StarRating state attributes', () => {
  it('reports the requested rating and native click without a cancellation API', () => {
    const onValueChange = vi.fn();
    const props = { size: 16, readonly: false, step: 1, onValueChange };
    const { getByTestId, rerender } = render(<StarRating {...props} value={2} />);
    const star = getByTestId('star-2');
    vi.spyOn(star, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 20, 20));
    const event = new MouseEvent('click', { bubbles: true, clientX: 10 });

    fireEvent(star, event);

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(3, { reason: 'item-press', source: 'mouse', event });
    expect(star).toHaveAttribute('aria-checked', 'false');
    rerender(<StarRating {...props} value={3} />);
    expect(star).toHaveAttribute('aria-checked', 'true');
  });

  it('flags data-checked on full stars only (aria-checked true)', () => {
    const { container } = render(<StarRating value={2.5} size={16} />);
    const stars = [...container.querySelectorAll('[data-slot="star"]')];
    expect(stars.map((s) => s.getAttribute('aria-checked'))).toEqual(['true', 'true', 'mixed', 'false', 'false']);
    expect(stars.map((s) => s.hasAttribute('data-checked'))).toEqual([true, true, false, false, false]);
  });
});
