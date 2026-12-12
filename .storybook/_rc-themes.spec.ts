import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { applyHostTheme, DEFAULT_HOST_THEME, hostThemeToolbarItems, RC_THEMES } from './rc-host-theme';

/**
 * D31: rc-webapp's current co-brand themes, compiled into .storybook/rc-themes/ by scripts/refresh-rc-themes.mjs,
 * selectable in the Storybook "Host theme" toolbar. The stock Storybook theme stays the default, so no story moves.
 */
const root = path.resolve(__dirname, '..');
const folder = path.join(__dirname, 'rc-themes');
const cssOf = (id: string) => path.join(folder, `${id}.css`);

describe('rc host themes', () => {
  test('the stale tracked Direct Channel copy is gone', () => {
    expect(fs.existsSync(path.join(root, 'theming/direct-channel/direct-channel.min.css'))).toBe(false);
  });

  test('every toolbar theme has its compiled CSS, and every compiled sheet is in the toolbar', () => {
    expect(RC_THEMES.length).toBeGreaterThanOrEqual(2);
    const missing = RC_THEMES.filter(({ id }) => !fs.existsSync(cssOf(id)) || fs.statSync(cssOf(id)).size < 10_000);
    expect(missing.map(({ id }) => id)).toEqual([]);
    const orphans = fs
      .readdirSync(folder)
      .filter((file) => file.endsWith('.css'))
      .filter((file) => !RC_THEMES.some(({ id }) => `${id}.css` === file));
    expect(orphans).toEqual([]);
  });

  test('each sheet records its rc-webapp source and defines the host palette', () => {
    for (const { id, definition } of RC_THEMES) {
      const css = fs.readFileSync(cssOf(id), 'utf8');
      expect(css.split('\n')[0], id).toMatch(new RegExp(`rc-webapp [0-9a-f]{7,} \\([^)]+\\) html/theming/definitions/${definition}/`));
      expect(css, id).toMatch(/--p100:/);
      expect(css, id).toMatch(/--fn-fg:/);
    }
  });

  test('Direct Channel ships with and without dark generation', () => {
    const dark = RC_THEMES.find(({ id }) => id === 'direct-channel-dark');
    expect(RC_THEMES.find(({ id }) => id === 'direct-channel')?.generateDark ?? false).toBe(false);
    expect(dark?.generateDark).toBe(true);
    expect(fs.readFileSync(cssOf('direct-channel-dark'), 'utf8')).toMatch(/light-dark\(/);
    expect(fs.readFileSync(cssOf('direct-channel'), 'utf8')).not.toMatch(/light-dark\(/);
  });

  test('no remote URLs or token-like query strings in the imported CSS', () => {
    for (const { id } of RC_THEMES) {
      const css = fs.readFileSync(cssOf(id), 'utf8');
      expect(css.match(/https?:\/\/[^\s)'"]*/g) ?? [], id).toEqual([]);
      expect(css.match(/[?&](?:token|key|sig|signature|auth|access_token|apikey)=/gi) ?? [], id).toEqual([]);
    }
  });

  test('toolbar: the stock Storybook theme first and default, then every rc theme', () => {
    expect(DEFAULT_HOST_THEME).toBe('storybook');
    expect(hostThemeToolbarItems.map(({ value }) => value)).toEqual(['storybook', ...RC_THEMES.map(({ id }) => id)]);
  });
});

describe('applyHostTheme', () => {
  const stock = () => {
    const style = document.createElement('style');
    style.setAttribute('data-vite-dev-id', '/repo/.storybook/theming.css');
    style.textContent = ':root { --p100: #f1f9ff; }';
    document.head.append(style);
    return style;
  };
  const off = (style: HTMLStyleElement) => style.getAttribute('media') === 'not all';
  afterEach(() => {
    applyHostTheme(DEFAULT_HOST_THEME, undefined);
    document.head.innerHTML = '';
  });

  test('the default touches nothing, so the stock sheet keeps whatever state a story gave it', () => {
    const style = stock();
    style.setAttribute('media', 'print');
    applyHostTheme('storybook', undefined);
    expect(style.getAttribute('media')).toBe('print');
    expect(document.querySelector('style[data-rc-host-theme]')).toBeNull();
  });

  test('an rc theme replaces the stock sheet; switching back restores it', () => {
    const style = stock();
    applyHostTheme('direct-channel', ':root { --p100: #ddf0f5; }');
    expect(off(style)).toBe(true);
    expect(document.querySelector('style[data-rc-host-theme]')?.textContent).toBe(':root { --p100: #ddf0f5; }');
    applyHostTheme('direct-channel-dark', ':root { --p100: #ddf0f6; }');
    expect(document.querySelectorAll('style[data-rc-host-theme]')).toHaveLength(1);
    applyHostTheme('storybook', undefined);
    expect(style.hasAttribute('media')).toBe(false);
    expect(document.querySelector('style[data-rc-host-theme]')).toBeNull();
  });

  test('an rc theme without CSS fails loudly', () => {
    expect(() => applyHostTheme('direct-channel', undefined)).toThrow(/no compiled CSS for host theme direct-channel/);
  });
});
