import { fireEvent, render, screen } from '@test-utils/test-utils';
import React from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { BundleBadge } from './BundleBadge';

// jsdom has no SVG geometry; rc-webapp's Vitest setup stubs getBBox globally (src/__mocks__/vitest/browser-api.mock.ts).
beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, 'getBBox', {
    configurable: true,
    value: vi.fn(() => ({ x: 0, y: 0, width: 0, height: 0 })),
  });
});

describe('BundleBadge', () => {
  it('slots the badge at the given size, shows the headline and calls the button handler', () => {
    const onButtonClick = vi.fn();
    const { container } = render(
      <BundleBadge percent={'20%'} features={['SEO', 'Ads']} size={200} onButtonClick={onButtonClick} />,
    );
    const badge = container.querySelector<HTMLElement>('[data-slot="bundle-badge"]');
    expect(badge?.style.width).toBe('200px');
    expect(screen.queryByText('Get more for less')).not.toBeNull();
    fireEvent.click(screen.getByText('Learn more'));
    expect(onButtonClick).toHaveBeenCalledTimes(1);
  });
});
