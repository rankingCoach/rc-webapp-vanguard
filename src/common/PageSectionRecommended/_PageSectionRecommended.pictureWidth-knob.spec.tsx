import { act, render } from '@test-utils/test-utils';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PageSectionRecommended } from './PageSectionRecommended';

// jsdom has no canvas; same lottie mock as _PageSectionRecommended.spec.tsx.
vi.mock('lottie-web', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));
vi.mock('lottie-web/build/player/lottie_light', () => ({ default: { loadAnimation: () => ({ destroy: () => {} }) } }));

/** Prop knob pageSectionRecommended.pictureWidth: classic 204, default look 132 (formerly a design-language branch). */
const width = (container: HTMLElement) =>
  (container.querySelector('[data-slot="page-section-recommended-image"]') as HTMLElement).style.maxWidth;
const card = (extra: { pictureWidth?: number } = {}) => (
  <PageSectionRecommended title={'Title'} imageUrl={'/x.svg'} {...extra} />
);

describe('PageSectionRecommended picture width = prop knob', () => {
  afterEach(() => document.body.removeAttribute('data-design-language'));

  it('no config: 204 without the attribute, 132 with it, live', async () => {
    const { container } = render(card());
    expect(width(container)).toBe('204px');
    await act(async () => {
      document.body.setAttribute('data-design-language', '');
      await Promise.resolve();
    });
    expect(width(container)).toBe('132px');
  });

  it('a project value applies; the instance prop wins over it', () => {
    const config = { preset: 'default' as const, components: { PageSectionRecommended: { pictureWidth: 160 } } };
    const { container, rerender } = render(<VanguardThemeProvider config={config}>{card()}</VanguardThemeProvider>);
    expect(width(container)).toBe('160px');
    rerender(<VanguardThemeProvider config={config}>{card({ pictureWidth: 100 })}</VanguardThemeProvider>);
    expect(width(container)).toBe('100px');
  });
});
