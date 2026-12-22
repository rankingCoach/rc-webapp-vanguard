import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { type Browser, chromium } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { channelTokens } from './agent-host-facts.mjs';

/**
 * The skill's dark-mode statements (A1e §3; "Theming from the host" in scripts/agent-skill.mjs), measured in Chromium
 * on the built flat sheet: a page with `body[data-design-language=default]` and an element outside and inside a dark
 * wrapper. Each element reads a token (`--vgk-role-accent`), a knob that reads it (`--vgk-button-primary-fill`, declared on
 * the switch element as `var(--vgk-role-accent)`) and the channel tokens. Values are read as computed custom properties and
 * as painted colours of probe elements (`background: var(--vgk-button-primary-fill)`).
 *
 * Pinned: a host mapping on the switch element is resolved there (a wrapper inherits the light value, even when it
 * declares the mapping again, for the knobs); with the dark class on <html> the mapping follows; a `light-dark()`
 * mapping and Vanguard's own values follow a `color-scheme: dark` wrapper; the channel tokens follow only
 * `:root[data-color-scheme=dark]`. If one of these changes, the skill's sentences must change with it.
 */
const root = path.resolve(__dirname, '..');
const sheet = path.join(root, 'dist', 'vanguard.css');
const built = fs.existsSync(sheet);
const hasBrowser = fs.existsSync(chromium.executablePath());

const LIGHT = 'rgb(10, 20, 30)';
const DARK = 'rgb(200, 210, 220)';
const HOST = `:root { --primary: ${LIGHT}; } .dark { --primary: ${DARK}; color-scheme: dark; } body[data-design-language] { --vgk-role-accent: var(--primary); }`;

type Probe = { accent: string; knob: string; knobPaint: string; channels: Record<string, string> };
let browser: Browser;
let channels: string[] = [];

const measure = async (hostCss: string, { htmlClass = '', scheme = '' } = {}): Promise<{ outside: Probe; inside: Probe }> => {
  const page = await browser.newPage();
  try {
    const probe = (id: string) => `<div id="${id}"><i class="paint" style="display:block;width:4px;height:4px;background:var(--vgk-button-primary-fill)"></i></div>`;
    await page.setContent(
      `<!doctype html><html class="${htmlClass}"${scheme ? ` data-color-scheme="${scheme}"` : ''}><head></head><body data-design-language="default">${probe('outside')}<div class="dark">${probe('inside')}</div></body></html>`,
    );
    await page.addStyleTag({ path: sheet });
    if (hostCss) await page.addStyleTag({ content: hostCss });
    return await page.evaluate((names) => {
      const read = (id: string) => {
        const el = document.getElementById(id) as HTMLElement;
        const s = getComputedStyle(el);
        return {
          accent: s.getPropertyValue('--vgk-role-accent').trim(),
          knob: s.getPropertyValue('--vgk-button-primary-fill').trim(),
          knobPaint: getComputedStyle(el.querySelector('.paint') as Element).backgroundColor,
          channels: Object.fromEntries(names.map((n) => [n, s.getPropertyValue(n).trim()])),
        };
      };
      return { outside: read('outside'), inside: read('inside') };
    }, channels);
  } finally {
    await page.close();
  }
};

describe.skipIf(!built || !hasBrowser)('dark mode on a wrapper (skill, "Theming from the host"; measured in Chromium)', () => {
  beforeAll(async () => {
    channels = channelTokens(fs.readFileSync(sheet, 'utf8'), 'data-color-scheme');
    browser = await chromium.launch();
  }, 60_000);
  afterAll(async () => {
    await browser?.close();
  });

  test('the knob reads the token on the switch element (the premise of the statements below)', () => {
    const css = fs.readFileSync(sheet, 'utf8');
    expect(css).toMatch(/body\[data-design-language=default\]\{[^}]*--vgk-button-primary-fill: var\(--vgk-role-accent\)/);
  });

  test('a mapping on the switch element is resolved there: a .dark wrapper inside body inherits the light value', async () => {
    const r = await measure(HOST);
    expect(r.inside.accent).toBe(LIGHT);
    expect(r.inside.knobPaint).toBe(LIGHT);
  });

  test('with the dark class on <html> the mapping follows', async () => {
    const r = await measure(HOST, { htmlClass: 'dark' });
    expect(r.outside.accent).toBe(DARK);
    expect(r.inside.knobPaint).toBe(DARK);
  });

  test('declaring the mapping again under the wrapper changes the token there, not the knob the components read', async () => {
    const r = await measure(`${HOST} body[data-design-language] .dark { --vgk-role-accent: var(--primary); }`);
    expect(r.inside.accent).toBe(DARK);
    expect(r.inside.knobPaint).toBe(LIGHT);
  });

  test('a light-dark() mapping and Vanguard\'s own values follow a color-scheme: dark wrapper', async () => {
    const mapped = await measure(`:root { --primary-light: ${LIGHT}; --primary-dark: ${DARK}; } .dark { color-scheme: dark; } body[data-design-language] { --vgk-role-accent: light-dark(var(--primary-light), var(--primary-dark)); }`);
    expect(mapped.outside.knobPaint).toBe(LIGHT);
    expect(mapped.inside.knobPaint).toBe(DARK);
    const own = await measure('.dark { color-scheme: dark; }');
    expect(own.inside.knobPaint).not.toBe(own.outside.knobPaint);
  });

  test('the channel tokens switch only under :root[data-color-scheme=dark], not with a color-scheme wrapper', async () => {
    expect(channels.length).toBeGreaterThan(0);
    expect(channels.every((n) => n.endsWith('-rgb'))).toBe(true);
    const pane = await measure('.dark { color-scheme: dark; }');
    const attr = await measure('', { scheme: 'dark' });
    for (const n of channels) {
      expect(pane.inside.channels[n], n).toBe(pane.outside.channels[n]);
      expect(attr.outside.channels[n], n).not.toBe(pane.outside.channels[n]);
    }
  });
});

describe.skipIf(!built || !hasBrowser)('the button radius (template "Corner radii", skill "Theming from the host"; Chromium)', () => {
  let tab: Browser;
  beforeAll(async () => {
    tab = await chromium.launch();
  }, 60_000);
  afterAll(async () => {
    await tab?.close();
  });
  const radius = async (hostCss: string) => {
    const requireFromRoot = createRequire(path.join(root, 'package.json'));
    const React = requireFromRoot('react');
    const { renderToString } = requireFromRoot('react-dom/server');
    const { Button } = await import(path.join(root, 'dist', 'subpaths', 'Button.js'));
    const page = await tab.newPage();
    try {
      await page.setContent(`<!doctype html><html><body data-design-language="default">${renderToString(React.createElement(Button, null, 'Go'))}</body></html>`);
      await page.addStyleTag({ path: sheet });
      // the button transitions its corners: read the end state, not a frame of the transition
      await page.addStyleTag({ content: `*, *::before, *::after { transition: none !important; }${hostCss}` });
      return await page.$eval('button', (b) => getComputedStyle(b).borderTopLeftRadius);
    } finally {
      await page.close();
    }
  };

  test('the radius role tokens do not move the button; its knob does, and the co-brand variable read before it does too', async () => {
    expect(await radius('')).toBe('8px');
    expect(await radius('body[data-design-language] { --vgk-role-ctl-radius: 3px; --vgk-role-r-md: 3px; --vgk-role-radius: 3px; }')).toBe('8px');
    expect(await radius('body[data-design-language] { --vgk-button-radius: 10px; }')).toBe('10px');
    expect(await radius('body[data-design-language] { --buttons-border-radius: 12px; }')).toBe('12px');
    expect(await radius('body[data-design-language] { --vgk-button-radius: 10px; --buttons-border-radius: 12px; }')).toBe('12px');
  });
});

describe('first paint: the provider writes the look attribute after hydration (skill, "Provider and look")', () => {
  test('renderToString of VanguardThemeProvider with a preset carries no data-design-language', async () => {
    const requireFromRoot = createRequire(path.join(root, 'package.json'));
    const React = requireFromRoot('react');
    const { renderToString } = requireFromRoot('react-dom/server');
    const { VanguardThemeProvider } = await import(path.join(root, 'dist', 'subpaths', 'VanguardThemeProvider.js'));
    const { defineVanguardConfig } = await import(path.join(root, 'dist', 'subpaths', 'config.js'));
    const html = renderToString(React.createElement(VanguardThemeProvider, { config: defineVanguardConfig({ preset: 'default' }) }, React.createElement('p', null, 'x')));
    expect(html).toContain('<p>x</p>');
    expect(html).not.toMatch(/data-design-language/);
  });

  test('an uncontrolled Tabs selects index 0: with string values no tab is selected (Tabs page)', async () => {
    const requireFromRoot = createRequire(path.join(root, 'package.json'));
    const React = requireFromRoot('react');
    const { renderToString } = requireFromRoot('react-dom/server');
    const { Tabs } = await import(path.join(root, 'dist', 'subpaths', 'Tabs.js'));
    const selected = (tabs: object[], props = {}) => (renderToString(React.createElement(Tabs, { tabs, ...props })).match(/aria-selected="true"/g) ?? []).length;
    expect(selected([{ label: 'One', value: 'one' }, { label: 'Two', value: 'two' }])).toBe(0);
    expect(selected([{ label: 'One', value: 'one' }, { label: 'Two', value: 'two' }], { value: 'one' })).toBe(1);
    expect(selected([{ label: 'One' }, { label: 'Two' }])).toBe(1);
  });

  test('a subpath does not resolve under require: ERR_PACKAGE_PATH_NOT_EXPORTED (skill, "Imports")', () => {
    const requireFromRoot = createRequire(path.join(root, 'package.json'));
    expect(() => requireFromRoot.resolve('@rankingcoach/vanguard/Button')).toThrow(expect.objectContaining({ code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' }));
  });
});
