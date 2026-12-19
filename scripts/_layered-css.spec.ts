import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { describe, expect, test } from 'vitest';
import {
  COMPONENTS_LAYER,
  LAYER_STATEMENT,
  REANCHORED,
  compounds,
  hostReach,
  layerCss,
  ruleList,
  writeLayeredCss,
} from './layer-css.mjs';

/**
 * The layered stylesheet (plan 05 §3 step 4; fast track F1b): `./style.layered.css` is `./style.css` with every rule
 * in a `vanguard.*` cascade layer and nothing that reaches the host's own markup (Dineful findings F10: the font on
 * `html`, F12: `h3 { margin: 0 }`). `./style.css` keeps its bytes.
 */
const root = path.resolve(__dirname, '..');
const flatFile = path.join(root, 'dist/vanguard.css');
const layeredFile = path.join(root, 'dist/vanguard.layered.css');
const built = fs.existsSync(flatFile) && fs.existsSync(layeredFile);
const browser = fs.existsSync(chromium.executablePath());

type Rule = { layer: string | null; context: string; selector: string; decls: string };
const key = (r: Rule) => `${r.context} | ${r.selector} | ${r.decls}`;

describe('layered stylesheet', () => {
  test('hostReach: subject html/body/:root with non-custom declarations, and selectors without any anchor', () => {
    expect(compounds(':where(.a) > .b  .c+d ~ e[x="a b"]')).toEqual([':where(.a)', '.b', '.c', 'd', 'e[x="a b"]']);
    expect(hostReach(':where(html:has(>body[data-design-language=default]))', ['font-family'])).toBe('host-root');
    expect(hostReach('body.vjs-full-window', ['margin'])).toBe('host-root');
    expect(hostReach(':root', ['--0'])).toBeNull();
    expect(hostReach(':root[data-color-scheme=dark] body[data-design-language]', ['--x'])).toBeNull();
    expect(hostReach('body[data-design-language] .icon_9Z', ['font-family'])).toBeNull();
    expect(hostReach('h3', ['margin'])).toBe('bare');
    expect(hostReach('video::-webkit-media-text-track-display', ['transform'])).toBe('bare');
    expect(hostReach('.rc-text h3', ['margin'])).toBeNull();
  });

  test('layerCss: statement first, every rule layered, host rules out, re-anchored in place, @property unlayered', () => {
    const source =
      '@charset "UTF-8";@layer vanguard.defaults{:where(html:has(>body[data-design-language=default])){font-family:x}' +
      'body[data-design-language]{--a:1}}:root{--0:0px}.a_Bc{color:red}h3{margin:0}@media (max-width:1px){.b_Cd,p{color:blue}}' +
      '@keyframes k_Ef{0%{opacity:0}}@property --p{syntax:"<angle>";inherits:true;initial-value:0turn}' +
      'video::-webkit-media-text-track-display{transform:translateY(-3em)}';
    const { css, report } = layerCss(source);
    expect(css.startsWith(`@charset "UTF-8";${LAYER_STATEMENT}`)).toBe(true);
    expect(css).toContain('@layer vanguard.defaults{body[data-design-language]{--a:1}}');
    expect(css).not.toContain('html');
    expect(css).toContain(`@layer ${COMPONENTS_LAYER}{:root{--0:0px}.a_Bc{color:red}${REANCHORED.h3}{margin:0}@media (max-width:1px){.b_Cd{color:blue}}@keyframes k_Ef{0%{opacity:0}}}@property --p`);
    expect(report.leftOut.map((r: { selector: string }) => r.selector)).toEqual([
      ':where(html:has(>body[data-design-language=default]))',
      'h3',
      'p',
      'video::-webkit-media-text-track-display',
    ]);
    expect(report.reanchored).toHaveLength(2);
    expect(() => layerCss('.a_Bc{color:red}')).toThrow(/REANCHORED selectors no longer in vanguard.css/);
  });

  describe.skipIf(!built)('built sheets', () => {
    const flat = built ? fs.readFileSync(flatFile, 'utf8') : '';
    const layered = built ? fs.readFileSync(layeredFile, 'utf8') : '';
    const layeredRules: Rule[] = built ? ruleList(layered) : [];

    test('the layer order is the first statement (after @charset, which must be the first bytes)', () => {
      expect(layered.replace(/^@charset "UTF-8";/, '').startsWith(LAYER_STATEMENT)).toBe(true);
    });

    test('every style rule is inside a vanguard.* layer', () => {
      expect(layeredRules.filter((r) => !r.layer?.startsWith('vanguard.')).map(key)).toEqual([]);
    });

    test('no rule sets a non-custom property on html, body or :root, and no selector is without an anchor', () => {
      const reaching = layeredRules.filter((r) =>
        hostReach(r.selector, r.decls.split(';').filter(Boolean).map((d) => d.split(':')[0])),
      );
      expect(reaching.map(key)).toEqual([]);
    });

    test("the layered rules are vanguard.css's rules minus the left-out ones plus the re-anchored ones, in order", () => {
      const { report } = layerCss(flat);
      const out = new Set(report.leftOut.map((r: { selector: string; decls: string[] }) => `${r.selector} | ${r.decls.join(';')}`));
      const reanchors = new Map(Object.entries(REANCHORED));
      const expected: string[] = [];
      for (const r of ruleList(flat) as Rule[]) {
        const anchor = reanchors.get(r.selector);
        if (anchor) expected.push(`${r.context} | ${anchor} | ${r.decls}`);
        if (!out.has(`${r.selector} | ${r.decls}`)) expected.push(key(r));
      }
      expect(layeredRules.map(key)).toEqual(expected);
      expect(report.leftOut.length).toBe(4);
      // layers kept: a rule already in vanguard.defaults stays there
      const layerOfFlat = new Map((ruleList(flat) as Rule[]).filter((r) => r.layer).map((r) => [key(r), r.layer]));
      for (const r of layeredRules) if (layerOfFlat.has(key(r))) expect(r.layer, key(r)).toBe(layerOfFlat.get(key(r)));
      for (const r of layeredRules) if (!layerOfFlat.has(key(r))) expect(r.layer, key(r)).toBe(COMPONENTS_LAYER);
    });

    test('layer-css leaves vanguard.css untouched and writes the same layered sheet again', () => {
      const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-layered-'));
      fs.mkdirSync(path.join(scratch, 'dist'));
      fs.writeFileSync(path.join(scratch, 'dist/vanguard.css'), flat);
      const before = createHash('sha256').update(flat).digest('hex');
      writeLayeredCss(scratch);
      expect(createHash('sha256').update(fs.readFileSync(path.join(scratch, 'dist/vanguard.css'))).digest('hex')).toBe(before);
      expect(fs.readFileSync(path.join(scratch, 'dist/vanguard.layered.css'), 'utf8')).toBe(layered);
      fs.rmSync(scratch, { recursive: true, force: true });
    });
  });
  /**
   * A host with Tailwind 4's layer order, a reset in `base` and a utility in `utilities`, on the switch element of the
   * default look, without a framework: with `vanguard.css` the host's `html` font and an `<h3 class="mb-2">` margin
   * change (F10, F12); with `vanguard.layered.css` they are what the host set.
   */
  describe.skipIf(!built || !browser)('in a browser, next to host CSS in Tailwind 4 order', () => {
    const HOST_CSS = `@layer properties, theme, base, vanguard, components, utilities;
@layer base { *, ::before, ::after { margin: 0; padding: 0; } html { font-family: Georgia, serif; } }
@layer utilities { .mb-2 { margin-bottom: 0.5rem; } }`;
    const measure = async (sheet: string) => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-layered-page-'));
      const page = path.join(dir, 'index.html');
      fs.writeFileSync(
        page,
        `<!doctype html><html><head><style>${HOST_CSS}</style><link rel="stylesheet" href="${pathToFileURL(sheet).href}"></head>` +
          '<body data-design-language="default"><h3 class="mb-2">Shared layout variables</h3><p>after</p></body></html>',
      );
      const instance = await chromium.launch();
      try {
        const tab = await instance.newPage();
        await tab.goto(pathToFileURL(page).href, { waitUntil: 'load' });
        return await tab.evaluate(() => ({
          htmlFont: getComputedStyle(document.documentElement).fontFamily,
          h3MarginBottom: getComputedStyle(document.querySelector('h3') as Element).marginBottom,
          sheets: document.styleSheets.length,
        }));
      } finally {
        await instance.close();
        fs.rmSync(dir, { recursive: true, force: true });
      }
    };

    test('vanguard.css changes the host page; vanguard.layered.css does not', async () => {
      const flatResult = await measure(flatFile);
      const layeredResult = await measure(layeredFile);
      expect(flatResult.sheets).toBe(2);
      expect(layeredResult.sheets).toBe(2);
      expect(flatResult.htmlFont).not.toBe('Georgia, serif');
      expect(flatResult.h3MarginBottom).toBe('0px');
      expect(layeredResult).toEqual({ htmlFont: 'Georgia, serif', h3MarginBottom: '8px', sheets: 2 });
    });
  });
});
