import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { Skeleton } from './Skeleton';

describe('Skeleton data-slot', () => {
  it('slots the root and its animated layer', () => {
    const { container } = render(<Skeleton />);
    const root = container.firstElementChild;
    expect(root?.getAttribute('data-slot')).toBe('skeleton');
    expect(root?.firstElementChild?.getAttribute('data-slot')).toBe('skeleton-shimmer');
  });
});
