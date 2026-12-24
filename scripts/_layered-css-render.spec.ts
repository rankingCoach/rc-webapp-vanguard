import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { type Browser, chromium } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

/**
 * The two sheets paint Vanguard the same (review R-F1 findings 3, 6, 9), checked independently of layer-css.mjs: real
 * Vanguard components from the built dist (scripts/fixtures/_spec-layered-render.jsx, bundled with Vite's esbuild),
 * rendered in Chromium under the default look, once with `vanguard.css` and once with `vanguard.layered.css`. Both
 * pages carry the same host CSS: Tailwind 4's layer statement and the essentials of its preflight in `@layer base`,
 * and a root font. For every element on the page, 31 computed values are compared between the two pages.
 *
 * - With Vanguard's own font stack on the host root, the two sheets must paint every element the same: no host base
 *   rule beats a layered Vanguard rule (the `vanguard` layer comes after `base`), and nothing the layered sheet left
 *   out (the `html` font, `h3 { margin: 0 }`, …) changes a component.
 * - With another host root font (Georgia), the only differences are the ones the design intends (finding 3): an element
 *   that inherits its font from the root takes the host's instead of Vanguard's, and the boxes that hold such text
 *   follow (line boxes and text widths). FONT_FOLLOWS_HOST pins how many elements of each probe inherit it, and
 *   VISIBLE_TEXT_IN_HOST_FONT the elements whose own text is then drawn in the host font. Anything else fails.
 */
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
// A build is there when its entry is. The files this spec reads are checked by a test of their own: a build without
// one of them fails, it does not skip the suites that would have read it.
const NEEDED = ['vanguard.css', 'vanguard.layered.css', 'subpaths/Button.js'];
const built = fs.existsSync(path.join(dist, 'index.js'));
const hasBrowser = fs.existsSync(chromium.executablePath());

const VANGUARD_FONT = 'var(--text-typeface, var(--vgk-role-font-sans, ui-sans-serif, system-ui, sans-serif))';
const HOST_FONT = 'Georgia, serif';
const hostCss = (font: string) => `@layer properties, theme, base, vanguard, components, utilities;
@layer base {
  *, ::before, ::after { box-sizing: border-box; border: 0 solid; }
  html { font-family: ${font}; }
  h1, h2, h3, h4, h5, h6 { font-size: inherit; font-weight: inherit; }
  button { font: inherit; color: inherit; background: transparent; }
}`;

const PROPS = [
  'font-family', 'font-size', 'font-weight', 'line-height', 'color', 'background-color', 'background-image',
  'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width',
  'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
  'border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius',
  'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'display', 'position', 'box-shadow',
  'box-width', 'box-height',
];
const PROBES = ['Button', 'Text', 'Input', 'Select', 'CheckBox', 'RadioButton', 'Switch', 'Tabs', 'Tag', 'Tooltip',
  'DatePicker', 'Table', 'Accordion', 'Menu', 'Snackbar', 'Modal'];

/**
 * Finding 3, pinned: elements per probe whose font-family is inherited from the root (Vanguard's stack under
 * `vanguard.css`, the host's under `vanguard.layered.css`). `portal:Menu` is the open Menu's popup.
 */
const FONT_FOLLOWS_HOST: Record<string, number> = {
  Accordion: 26, Button: 48, CheckBox: 14, DatePicker: 6, Input: 6, Menu: 1, Modal: 9, RadioButton: 6, Select: 4,
  Snackbar: 2, Switch: 4, Table: 1, Tabs: 6, Tag: 8, Tooltip: 3, 'portal:Menu': 6,
};
/**
 * Of those, the elements whose own text is drawn in the host font: all of them text the host passes as a plain string
 * (Accordion `summaryChildren`/`detailsChildren`, `ModalBody` children, a tab's panel, the fixture's own Menu anchor).
 * Text that Vanguard renders through `Text`, buttons, inputs, labels and menu items set their own font.
 */
const VISIBLE_TEXT_IN_HOST_FONT = [
  'Accordion accordion-details "Hidden"',
  'Accordion accordion-details "More settings"',
  'Accordion accordion-summary-content "Closed"',
  'Accordion accordion-summary-content "Settings"',
  'Menu span "Menu anchor"',
  'Modal modal-body "Plain text in the body"',
  'Tabs div "First panel"',
];

/**
 * Finding 6, pinned: `!important` declarations in `vanguard.components` on selectors without a Vanguard anchor (a
 * hashed module class, an `rc-`/`vg-`/`vanguard-` class, `data-slot`, `data-vg-*`). A host cannot override them with
 * an important utility (important declarations reverse layer order). Counted here with this file's own reading.
 */
const IMPORTANT_UNANCHORED = 35;

type Row = { component: string; path: string; name: string; ownText: string; values: Record<string, string> };
type Diff = { component: string; name: string; path: string; ownText: string; prop: string; flat: string; layered: string };

let browser: Browser;
let workDir = '';

const page = (font: string, sheet: string) => {
  const file = path.join(workDir, `${sheet}-${font === HOST_FONT ? 'host' : 'vanguard'}.html`);
  fs.writeFileSync(
    file,
    `<!doctype html><html><head><meta charset="utf-8"><style>${hostCss(font)}</style>` +
      `<link rel="stylesheet" href="${pathToFileURL(path.join(dist, sheet)).href}"></head>` +
      '<body data-design-language="default"><div id="root"></div><script src="page.js"></script></body></html>',
  );
  return pathToFileURL(file).href;
};

const measure = async (url: string) => {
  const tab = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const pageErrors: string[] = [];
  tab.on('pageerror', (error) => pageErrors.push(String(error)));
  try {
    await tab.goto(url, { waitUntil: 'load' });
    await tab.waitForFunction((n) => document.querySelectorAll('section[data-probe]').length >= n, PROBES.length);
    await tab.waitForTimeout(500);
    // the required field's error: type, clear and leave the Input; then open the Menu and the Modal (they take focus)
    await tab.focus('section[data-probe=Input] input');
    await tab.keyboard.type('a');
    await tab.keyboard.press('Backspace');
    await tab.keyboard.press('Tab');
    await tab.waitForTimeout(300);
    await tab.evaluate(() => (window as unknown as { __openOverlays: () => void }).__openOverlays());
    await tab.waitForTimeout(800);
    const result = await tab.evaluate((props) => {
      const label = (el: Element) => {
        const section = el.closest<HTMLElement>('section[data-probe]');
        if (section) return section.dataset.probe as string;
        let top = el;
        while (top.parentElement && top.parentElement !== document.body) top = top.parentElement;
        for (const [needle, name] of [['[data-slot^=menu]', 'Menu'], ['[data-slot^=snackbar]', 'Snackbar'], ['[data-slot^=modal]', 'Modal'], ['[data-slot^=tooltip]', 'Tooltip']]) {
          if (top.matches(needle) || top.querySelector(needle)) return `portal:${name}`;
        }
        return `portal:${top.tagName.toLowerCase()}`;
      };
      const pathOf = (el: Element) => {
        const parts: string[] = [];
        for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
          parts.unshift(`${e.tagName.toLowerCase()}:${[...(e.parentElement?.children ?? [])].indexOf(e)}`);
        }
        return parts.join('/');
      };
      const rows = [];
      for (const el of document.body.querySelectorAll('*')) {
        if (el.tagName === 'SCRIPT' || el.id === 'root' || el.tagName === 'SECTION') continue;
        const style = getComputedStyle(el);
        const box = el.getBoundingClientRect();
        const values: Record<string, string> = {};
        for (const p of props) {
          values[p] = p === 'box-width' ? box.width.toFixed(1) : p === 'box-height' ? box.height.toFixed(1) : style.getPropertyValue(p);
        }
        const className = (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean).slice(0, 2).join('.');
        const ownText = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => (n.textContent ?? '').trim()).join(' ').trim();
        rows.push({ component: label(el), path: pathOf(el), name: (el as HTMLElement).dataset?.slot ?? (className || el.tagName.toLowerCase()), ownText, values });
      }
      return {
        rows,
        probeErrors: (window as unknown as { __probeErrors: string[] }).__probeErrors,
        inputError: document.querySelector('section[data-probe=Input]')?.textContent ?? '',
      };
    }, PROPS);
    return { ...result, pageErrors };
  } finally {
    await tab.close();
  }
};

const compare = (flat: Row[], layered: Row[]): Diff[] => {
  expect(layered.map((r) => r.path)).toEqual(flat.map((r) => r.path));
  const diffs: Diff[] = [];
  flat.forEach((row, i) => {
    for (const prop of PROPS) {
      if (row.values[prop] !== layered[i].values[prop]) {
        diffs.push({ component: row.component, name: row.name, path: row.path, ownText: row.ownText, prop, flat: row.values[prop], layered: layered[i].values[prop] });
      }
    }
  });
  return diffs;
};
const show = (d: Diff) => `${d.component} ${d.name} ${d.prop}: ${d.flat} -> ${d.layered}`;

describe.skipIf(!built)('the build this spec reads', () => {
  test('has both sheets and the component entries', () => {
    expect(NEEDED.filter((f) => !fs.existsSync(path.join(dist, f)))).toEqual([]);
  });
});

describe.skipIf(!built || !hasBrowser)('the two sheets paint Vanguard the same (Chromium)', () => {
  beforeAll(async () => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-layered-render-'));
    const esbuild = createRequire(createRequire(path.join(root, 'package.json')).resolve('vite'))('esbuild');
    await esbuild.build({
      entryPoints: [path.join(root, 'scripts/fixtures/_spec-layered-render.jsx')],
      absWorkingDir: root,
      bundle: true,
      format: 'iife',
      jsx: 'automatic',
      outfile: path.join(workDir, 'page.js'),
      define: { 'process.env.NODE_ENV': '"production"' },
      loader: { '.svg': 'dataurl', '.png': 'dataurl', '.woff': 'dataurl', '.woff2': 'dataurl' },
      logLevel: 'error',
    });
    browser = await chromium.launch();
  });
  afterAll(async () => {
    await browser?.close();
    if (workDir) fs.rmSync(workDir, { recursive: true, force: true });
  });

  test('with Vanguard\'s font on the host root, every element paints the same under both sheets', async () => {
    const flat = await measure(page(VANGUARD_FONT, 'vanguard.css'));
    const layered = await measure(page(VANGUARD_FONT, 'vanguard.layered.css'));
    for (const run of [flat, layered]) {
      expect(run.probeErrors).toEqual([]);
      expect(run.pageErrors).toEqual([]);
      expect(new Set(run.rows.map((r) => r.component))).toEqual(new Set([...PROBES, 'portal:Menu']));
      expect(run.inputError).toContain('validation_required');
    }
    expect(flat.rows.length).toBeGreaterThan(250);
    expect(compare(flat.rows, layered.rows).map(show)).toEqual([]);
  });

  test('with a host root font, only inherited fonts and the boxes around that text differ (finding 3)', async () => {
    const flat = await measure(page(HOST_FONT, 'vanguard.css'));
    const layered = await measure(page(HOST_FONT, 'vanguard.layered.css'));
    const diffs = compare(flat.rows, layered.rows);
    const fonts = diffs.filter((d) => d.prop === 'font-family');
    const fontPaths = fonts.map((d) => d.path);
    const unexpected = diffs.filter((d) => {
      if (d.prop === 'font-family') return !(d.layered === HOST_FONT && d.flat === 'ui-sans-serif, system-ui, sans-serif');
      if (d.prop === 'box-width' || d.prop === 'box-height') return !fontPaths.some((p) => p === d.path || p.startsWith(`${d.path}/`));
      return true;
    });
    expect(unexpected.map(show)).toEqual([]);
    const perProbe: Record<string, number> = {};
    for (const d of fonts) perProbe[d.component] = (perProbe[d.component] ?? 0) + 1;
    expect(perProbe).toEqual(FONT_FOLLOWS_HOST);
    expect(fonts.filter((d) => d.ownText).map((d) => `${d.component} ${d.name} "${d.ownText}"`).sort()).toEqual(VISIBLE_TEXT_IN_HOST_FONT);
  });
});

describe.skipIf(!built)('important declarations a host cannot override (finding 6)', () => {
  test(`vanguard.components has ${IMPORTANT_UNANCHORED} !important declarations on selectors without a Vanguard anchor`, () => {
    const postcss = createRequire(createRequire(path.join(root, 'package.json')).resolve('vite'))('postcss');
    const anchored = (selector: string) =>
      /\[data-(?:slot|vg-[\w-]+)\b/.test(selector) ||
      [...selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].some(([, c]) => /^[A-Za-z][\w-]*_[\w-]{2}$/.test(c) || /^(?:rc|vg|vanguard)-/.test(c));
    const list: string[] = [];
    postcss.parse(fs.readFileSync(path.join(dist, 'vanguard.layered.css'), 'utf8')).walkDecls((decl: { important: boolean; prop: string; parent: { selector?: string; selectors?: string[]; parent: unknown } }) => {
      if (!decl.important || !decl.parent.selector) return;
      let layer: string | null = null;
      for (let node = decl.parent.parent as { type?: string; name?: string; params?: string; parent?: unknown } | undefined; node && node.type !== 'root'; node = node.parent as typeof node) {
        if (node.type === 'atrule' && /keyframes$/.test(node.name ?? '')) return;
        if (node.type === 'atrule' && node.name === 'layer') {
          layer = node.params ?? null;
          break;
        }
      }
      // each selector of a list on its own: an anchored one does not anchor the others
      const unanchored = (decl.parent.selectors ?? []).filter((selector) => !anchored(selector));
      if (layer === 'vanguard.components' && unanchored.length) list.push(`${unanchored.join(',')} { ${decl.prop} }`);
    });
    expect(list.length, list.join('\n')).toBe(IMPORTANT_UNANCHORED);
  });
});
