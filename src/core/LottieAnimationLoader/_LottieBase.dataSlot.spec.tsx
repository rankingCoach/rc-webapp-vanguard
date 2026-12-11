import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { LottieBase } from './LottieBase/LottieBase';

// jsdom has no canvas, which lottie-web needs at import: only the container element is under test here
// Every method of the animation item is a no-op.
const item = new Proxy({}, { get: () => () => undefined });
vi.mock('lottie-web/build/player/lottie_light', () => ({ default: { loadAnimation: () => item } }));

describe('LottieBase data-slot', () => {
  it('slots the animation container', () => {
    const { container } = render(<LottieBase animationData={{}} />);
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('lottie-base');
  });

  it('lets a consumer data-slot win', () => {
    const { container } = render(<LottieBase animationData={{}} {...{ 'data-slot': 'mine' }} />);
    expect(container.firstElementChild?.getAttribute('data-slot')).toBe('mine');
  });
});
