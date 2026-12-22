#!/usr/bin/env node
// Browser self-test of vanguard-pixel-probe.mjs (review m0-part2c findings 23, 24 and 33): the probe's hooks in real
// Chromium on a real static Storybook build, so layout, cascade, canvas pixels, iframes, resource timing and the
// bundled stylesheet are the browser's, not a fixture's. A heavy run: start it through with-heavy-lock.sh.
//
//   node agentic-plans/base-library/tools/_selftest/vanguard-probe.browser-selftest.mjs \
//     [--build <Vanguard checkout with node_modules/playwright and storybook-static>]   (default: the control worktree
//     ~/Projects/vanguard-packs/.work/2b683654)
//   VG_PROBE=<probe copy> … runs the cases against another probe (cases marked [2c-<n>] fail on the probe before the
//   part 2c repair; guards hold on both).
//
// Each case loads one story of the build in a fresh context with the probe's context hook (as pixel-sweep does), waits
// for Storybook's render to finish, optionally changes the page or the served bundle the way the review describes, and
// calls the probe's assert. Pages are served on http://pixel-sweep.test from the build's storybook-static (routing,
// as pixel-sweep's --static-dir); external hosts are blocked. Chromium runs with the gate's flags (software raster).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expectTrue, finish, TOOLS } from './lib.mjs';

const argv = process.argv.slice(2);
const flag = (n) => { const i = argv.indexOf(n); return i === -1 ? undefined : argv[i + 1]; };
const BUILD = path.resolve(flag('--build') ?? path.join(os.homedir(), 'Projects/vanguard-packs/.work/2b683654'));
const STATIC = path.join(BUILD, 'storybook-static');
const PROBE = path.resolve(process.env.VG_PROBE ?? path.join(TOOLS, 'vanguard-pixel-probe.mjs'));
const probe = (await import(pathToFileURL(PROBE).href)).default;
const { listFieldsFor } = await import(pathToFileURL(path.join(TOOLS, 'vanguard-pixel-probe.mjs')).href);
const { chromium } = createRequire(path.join(BUILD, 'package.json'))('playwright');
console.log(`probe: ${PROBE}\nbuild: ${STATIC}\n`);
if (!fs.existsSync(path.join(STATIC, 'index.json'))) { console.error(`no static build at ${STATIC}`); process.exit(2); }

const ORIGIN = 'http://pixel-sweep.test';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.webp': 'image/webp', '.mp4': 'video/mp4', '.ico': 'image/x-icon' };
const state = await probe.setup({ options: { vanguardRoot: BUILD } });
const browser = await chromium.launch({ args: ['--font-render-hinting=none', '--disable-lcd-text', '--force-color-profile=srgb', '--disable-gpu'] });

/**
 * One case: load `story` in `setup`, run `bundle(text)` over the served iframe-*.css first (optional), run `change` in
 * the page after the render finished (optional), and return the probe's assert result (schema 2: typed problems).
 */
async function capture(args) {
  try { return await captureOnce(args); } catch (e) { return { problems: [`case failed: ${String(e.message).split('\n')[0]}`], identity: {}, diagnostics: {} }; }
}
async function captureOnce({ story, setup, bundle, change, changeArg }) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce', locale: 'en-US', timezoneId: 'UTC' });
  try {
    await context.route((u) => u.origin === ORIGIN, async (route) => {
      const rel = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\/+/, '') || 'index.html';
      const file = path.join(STATIC, rel);
      if (!file.startsWith(STATIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
      let body = fs.readFileSync(file);
      if (bundle && /^assets\/iframe-[^/]*\.css$/.test(rel)) body = Buffer.from(bundle(body.toString('utf8')));
      return route.fulfill({ status: 200, headers: { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }, body });
    });
    await context.route((u) => /^https?:$/.test(u.protocol) && u.origin !== ORIGIN, (r) => r.abort());
    const f = listFieldsFor(story, setup);
    const cap = { id: `${story}@${setup}`, story, setup, ...(f.globals ? { globals: f.globals } : {}), ...(f.allowBusy ? { allowBusy: true } : {}), busySelectors: f.busySelectors, tags: f.expectsError ? ['expects-error'] : [], steps: [{ probe: 'fontsAtRest' }], probe: f.probe };
    await probe.context({ context, capture: cap, state, options: {} });
    const page = await context.newPage();
    await page.goto(`${ORIGIN}/iframe.html?id=${encodeURIComponent(story)}&viewMode=story${cap.globals ? `&globals=${cap.globals}` : ''}`);
    await page.waitForFunction(() => ['finished', 'errored', 'aborted'].includes(window.__STORYBOOK_PREVIEW__?.currentRender?.phase) || document.body?.classList.contains('sb-show-errordisplay'), null, { timeout: 30000 });
    const shown = await page.evaluate(() => (document.body.classList.contains('sb-show-errordisplay') ? document.getElementById('error-message')?.textContent ?? 'error display' : null));
    if (shown) throw new Error(`${story}@${setup}: Storybook shows its error display: ${shown.slice(0, 160)}`);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    // the list's probe step, as pixel-sweep runs it (absent in probes before part 2c)
    if (typeof probe.steps?.fontsAtRest === 'function') await probe.steps.fontsAtRest({ page, capture: cap, step: { probe: 'fontsAtRest' }, state });
    if (change) { try { await page.evaluate(change, changeArg); } catch (e) { return { problems: [`case change failed: ${String(e.message).split('\n')[0]}`], identity: {}, diagnostics: {} }; } }
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))));
    const out = await probe.assert({ page, capture: cap, state, options: {}, openRequests: [] });
    return { problems: (out.problems ?? []).map((p) => (typeof p === 'string' ? p : p.text)), identity: out.identity ?? {}, diagnostics: out.diagnostics ?? {} };
  } finally { await context.close(); }
}
const has = (r, re) => r.problems.some((p) => re.test(p));
const show = (r) => JSON.stringify(r.problems).slice(0, 600);
const replaceRoot = (html) => { document.getElementById('storybook-root').innerHTML = html; };

// ── finding 33 and 23, positive: the real bundle is shimmed in cascade order and each setup's theme wins ─────────────
for (const setup of ['hostless-classic', 'host-storybook', 'host-directChannelShipped']) {
  const r = await capture({ story: 'button-button--button-type-primary', setup });
  const sh = r.identity.shim ?? {};
  expectTrue(`guard: button-type-primary@${setup} on the real build is valid (shim ${sh.matched}/${sh.sourceRules} from rule ${sh.startRule}, theme ${r.identity.theme})`, r.problems.length === 0, show(r));
}

// ── finding 33: a changed bundle is not taken for the stock sheet ────────────────────────────────────────────────────
{
  // every 6-digit hex colour of the bundle changed: same selectors, other declarations
  const r = await capture({ story: 'button-button--button-type-primary', setup: 'host-storybook', bundle: (t) => t.replace(/#[0-9a-fA-F]{6}\b/g, '#010203') });
  expectTrue('[2c-33] real bundle with every hex colour changed: the stock sheet is not identified', has(r, /stock sheet \(\.storybook\/theming\.css\) not identified|shim matched/), show(r));
  const p = await capture({ story: 'button-button--button-type-primary', setup: 'host-storybook', bundle: (t) => `.f11-prefix{color:green}\n${t}` });
  expectTrue('[2c-33] real bundle with a rule before the stock rules: refused (moving them would change cascade order)', has(p, /not identified|starts at bundle rule|not 0/), show(p));
}

// ── finding 23: media="print" does not apply; a host sheet needs a token it sets differently ─────────────────────────
{
  const r = await capture({ story: 'button-button--button-type-primary', setup: 'host-storybook', change: () => document.querySelector('style[data-pixel-sweep-shim]').setAttribute('media', 'print') });
  expectTrue('guard: host-storybook with the stock owner switched to media="print": the owner does not apply (caught before part 2c by the theme check)', has(r, /stock sheet owner does not apply|theme cascade/), show(r));
  // the story whose own host-theme runner switches the stock sheet back on under Direct Channel (its reviewed pin):
  // switched to media="print" instead, the pin is not observed (print does not apply on screen)
  const pr = await capture({ story: 'test-utils-contrast--async-runner-keeps-each-mode-across-await', setup: 'host-directChannelShipped', change: () => document.querySelector('style[data-pixel-sweep-shim]').setAttribute('media', 'print') });
  expectTrue('[2c-23] Direct Channel runner story with the stock sheet "switched back on" to media="print": its pin is not observed', has(pr, /reviewed pin not observed: the stock sheet's media is "print"/), show(pr));
  const h = await capture({ story: 'button-button--button-type-primary', setup: 'host-directChannelShipped', change: () => { document.querySelector('style[data-rc-host-theme]').textContent = ':root{--f11-unrelated:#123456}'; } });
  expectTrue('[2c-23] Direct Channel with a host sheet holding one unrelated token: no host winner', has(h, /theme cascade: unconfirmed/), show(h));
}

// ── finding 24: white canvas on white, empty iframe, failed background, hidden loader; the dark canvas ───────────────
{
  const white = await capture({ story: 'button-button--button-type-primary', setup: 'host-storybook', change: () => { const root = document.getElementById('storybook-root'); root.innerHTML = '<canvas width="300" height="150"></canvas>'; const c = root.querySelector('canvas'); const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 300, 150); } });
  expectTrue('[2c-24] a canvas filled white on the white page is no subject', has(white, /^story renders nothing visible/), show(white));
  const drawn = await capture({ story: 'button-button--button-type-primary', setup: 'host-storybook', change: () => { const root = document.getElementById('storybook-root'); root.innerHTML = '<canvas width="300" height="150"></canvas>'; const x = root.querySelector('canvas').getContext('2d'); x.fillStyle = '#1976d2'; x.fillRect(10, 10, 100, 50); } });
  expectTrue('guard: a canvas with a blue rectangle is a subject', !has(drawn, /renders nothing visible/), show(drawn));
  const iframe = await capture({ story: 'button-button--button-type-primary', setup: 'host-storybook', change: replaceRoot, changeArg: '<iframe style="width:600px;height:300px;border:0"></iframe>' });
  expectTrue('[2c-24] an empty iframe is no subject', has(iframe, /^story renders nothing visible/), show(iframe));
  const bg = await capture({ story: 'button-button--button-type-primary', setup: 'host-storybook', change: replaceRoot, changeArg: '<div style="width:600px;height:300px;background-image:url(/f11-missing.png)"></div>' });
  expectTrue('[2c-24] a background image that failed to load is no subject', has(bg, /^story renders nothing visible/), show(bg));
  const stub = await capture({ story: 'button-button--button-type-primary', setup: 'host-storybook', change: replaceRoot, changeArg: '<div style="width:600px;height:300px;background-image:url(https://picsum.photos/f11.png)"></div>' });
  expectTrue('guard: an external background image answered by the probe\'s stub is a subject', !has(stub, /renders nothing visible/), show(stub));
  const loader = await capture({ story: 'loader-loader--loading', setup: 'host-storybook', change: () => { const l = document.querySelector('[data-slot="loader"]'); l.parentElement.style.opacity = '0'; } });
  expectTrue('[2c-24] Loader story with its loader hidden by an ancestor\'s opacity: the busy entry is not matched', has(loader, /busy-at-rest entry not matched: \[data-slot="loader"\] ×0 visible/), show(loader));
  const dark = await capture({ story: 'vanguard-text-hostless-typography--classic-dark', setup: 'hostless-classic' });
  expectTrue('[2c-new] white text on the dark canvas of a story pinned to the dark scheme is a visible subject', !has(dark, /renders nothing visible/), show(dark));
  const canvas = await capture({ story: 'vanguard-text-hostless-typography--classic-dark', setup: 'hostless-classic', change: () => { const d = document.createElement('div'); d.id = 'f11-canvas'; d.style.cssText = 'position:absolute;width:1px;height:1px;background-color:Canvas'; document.documentElement.append(d); window.__f11Canvas = getComputedStyle(d).backgroundColor; d.remove(); } });
  const seen = await (async () => { const ctx = await browser.newContext(); const pg = await ctx.newPage(); await pg.setContent('<html style="color-scheme: dark"><body><div style="background-color: Canvas; width: 1px; height: 1px"></div></body></html>'); const v = await pg.evaluate(() => getComputedStyle(document.querySelector('div')).backgroundColor); await ctx.close(); return v; })();
  expectTrue('guard: Chromium\'s Canvas colour under color-scheme dark is rgb(18, 18, 18), the value the probe assumes', seen === 'rgb(18, 18, 18)' && !!canvas, seen);
}

await browser.close();
finish('vanguard-probe (browser)');
