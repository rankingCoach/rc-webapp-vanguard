import { afterEach, describe, expect, test } from 'vitest';
import { applyStoryColorScheme } from './story-color-scheme';

/**
 * Dark-ready contract (audit unit 1): the toolbar sets the html attribute together with inline color-scheme, so the
 * attribute-gated RGB aliases (:root[data-color-scheme=dark] --fn-shadow-rgb, --s500-rgb …) follow light-dark().
 */
describe('Storybook theme toolbar', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-color-scheme');
    document.documentElement.style.colorScheme = '';
  });

  test.each(['light', 'dark'] as const)('%s: inline colorScheme and html[data-color-scheme] agree', (theme) => {
    applyStoryColorScheme(theme, document);
    expect(document.documentElement.style.colorScheme).toBe(theme);
    expect(document.documentElement.getAttribute('data-color-scheme')).toBe(theme);
  });
});
