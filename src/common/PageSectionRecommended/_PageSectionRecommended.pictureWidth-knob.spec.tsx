import { render } from '@test-utils/test-utils';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { PageSectionRecommended } from './PageSectionRecommended';

// jsdom has no canvas; same lottie mock as _PageSectionRecommended.spec.tsx.
vi.mock('lottie-web', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));
vi.mock('lottie-web/build/player/lottie_light', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));

/** Prop knob pageSectionRecommended.pictureWidth: 132 in every look. */
const width = (container: HTMLElement) =>
  (container.querySelector('[data-slot="page-section-recommended-image"]') as HTMLElement).style.maxWidth;
const card = (extra: { pictureWidth?: number } = {}) => (
  <PageSectionRecommended title={'Title'} imageUrl={'/x.svg'} {...extra} />
);

describe('PageSectionRecommended picture width = prop knob', () => {
  it('no config: 132', () => {
    expect(width(render(card()).container)).toBe('132px');
  });

  it('a project value applies; the instance prop wins over it', () => {
    const config = { preset: 'default' as const, components: { PageSectionRecommended: { pictureWidth: 160 } } };
    const { container, rerender } = render(<VanguardThemeProvider config={config}>{card()}</VanguardThemeProvider>);
    expect(width(container)).toBe('160px');
    rerender(<VanguardThemeProvider config={config}>{card({ pictureWidth: 100 })}</VanguardThemeProvider>);
    expect(width(container)).toBe('100px');
  });
});
