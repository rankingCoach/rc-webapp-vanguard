import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { SlideCarousel } from './SlideCarousel';

describe('SlideCarousel data-slot', () => {
  it('slots root, track, slides, arrows and bullets; the active bullet is selected', () => {
    const { container } = render(
      <SlideCarousel hasArrows={true} hasBullets={true}>
        {[<p key={0}>a</p>, <p key={1}>b</p>]}
      </SlideCarousel>,
    );
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('slide-carousel');
    expect(container.querySelectorAll('[data-slot="slide-carousel-track"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="slide-carousel-slide"]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-slot="slide-carousel-arrow"]').length).toBeGreaterThan(0);
    const bullets = container.querySelectorAll('[data-slot="slide-carousel-bullet"]');
    expect(bullets).toHaveLength(2);
    expect(bullets[0].hasAttribute('data-selected')).toBe(true);
    expect(bullets[1].hasAttribute('data-selected')).toBe(false);
  });
});
