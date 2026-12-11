import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { SurfaceCard } from './SurfaceCard';

describe('SurfaceCard', () => {
  it('slots the root div and keeps the consumer class', () => {
    render(
      <SurfaceCard testId={'card'} className={'mine'}>
        <span>Content</span>
      </SurfaceCard>,
    );
    const card = screen.getByTestId('card');
    expect(card.tagName).toBe('DIV');
    expect(card.getAttribute('data-slot')).toBe('surface-card');
    expect(card.classList.contains('mine')).toBe(true);
    expect(card.textContent).toBe('Content');
  });

  it('adds the padded and unclipped classes only when asked', () => {
    const { rerender } = render(<SurfaceCard testId={'card'}>x</SurfaceCard>);
    const plainClasses = screen.getByTestId('card').classList.length;
    rerender(
      <SurfaceCard testId={'card'} padded clipContent={false}>
        x
      </SurfaceCard>,
    );
    expect(screen.getByTestId('card').classList.length).toBe(plainClasses + 2);
  });
});
