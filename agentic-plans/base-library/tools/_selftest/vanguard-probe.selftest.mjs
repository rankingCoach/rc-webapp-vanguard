#!/usr/bin/env node
// Self-test of vanguard-pixel-probe.mjs and vanguard-captures.mjs (review m0-part2b findings 8 and 14, part 2c findings
// 14, 15, 23, 24, 30 and 33):
//   node agentic-plans/base-library/tools/_selftest/vanguard-probe.selftest.mjs
// No browser, no build, no network. The probe's hooks are called with mock page and context objects; the functions the
// probe runs in the page (page.evaluate, the init script) run in a jsdom document (jsdom 26.1.0, a devDependency of
// this repository) whose layout is given by the fixtures: `data-box="x,y,w,h"` is an element's bounding box (no
// attribute: an empty box), and computed custom properties on :root come from the document's <style> sheets in order.
// The capture-list generator runs as a child process on a small index.json.
//
// Every case marked [F8] or [F14] (part 2b) or [2c-<n>] (part 2c) is a false green the probe before that repair let
// through; each fails on the files before the repair. Every table lookup is required: a fixture the data no longer
// provides is a failure, never a skipped case. To run the cases against older copies:
//   mkdir -p /tmp/vp-head && for f in vanguard-pixel-probe.mjs vanguard-captures.mjs; do
//     git show HEAD:agentic-plans/base-library/tools/$f > /tmp/vp-head/$f; done
//   VG_PROBE=/tmp/vp-head/vanguard-pixel-probe.mjs VG_CAPTURES=/tmp/vp-head/vanguard-captures.mjs \
//     node agentic-plans/base-library/tools/_selftest/vanguard-probe.selftest.mjs
// (cases without a marker are guards that hold on both).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, expectTrue, finish, REPO, scratch, TOOLS, writeJson } from './lib.mjs';
import { BLANK_AT_REST, BLANK_AT_REST_REVIEW, BUSY_AT_REST, BUSY_SELECTORS, PINS, SETUPS } from '../vanguard-at-rest.data.mjs';

const DATA_SHA = createHash('sha256').update(fs.readFileSync(path.join(TOOLS, 'vanguard-at-rest.data.mjs'))).digest('hex');
/** A required fixture from the tables: a missing one is a failed expectation, never a skipped case. */
const need = (value, what) => { if (!value) expectTrue(`fixture available: ${what}`, false, 'the data module no longer provides it'); return value; };

const PROBE = path.resolve(process.env.VG_PROBE ?? path.join(TOOLS, 'vanguard-pixel-probe.mjs'));
const CAPTURES = path.resolve(process.env.VG_CAPTURES ?? path.join(TOOLS, 'vanguard-captures.mjs'));
const probe = (await import(pathToFileURL(PROBE).href)).default;
const { JSDOM, VirtualConsole } = createRequire(path.join(REPO, 'package.json'))('jsdom');
console.log(`probe: ${PROBE}\ncapture list: ${CAPTURES}\n`);
const dir = scratch('vanguard-probe');

// ── the fake page ───────────────────────────────────────────────────────────────────────────────────────────────────
const box = (el) => {
  const b = el?.getAttribute?.('data-box'); const [x, y, w, h] = b ? b.split(',').map(Number) : [0, 0, 0, 0];
  return { x, y, width: w, height: h, left: x, top: y, right: x + w, bottom: y + h };
};
function makeDom(bodyHtml, { head = '', bodyAttrs = '' } = {}) {
  const dom = new JSDOM(`<!doctype html><html lang="en" data-color-scheme="light"><head>${head}</head><body class="sb-main-padded sb-show-main" ${bodyAttrs}>${bodyHtml}</body></html>`, { pretendToBeVisual: true, url: 'http://127.0.0.1:6006/iframe.html', virtualConsole: process.env.VG_SELFTEST_VERBOSE ? undefined : new VirtualConsole() });
  const w = dom.window;
  w.Element.prototype.getBoundingClientRect = function () { return box(this); };
  w.Range.prototype.getClientRects = function () { const el = this.startContainer?.parentElement ?? this.startContainer; const b = box(el); return b.width || b.height ? [b] : []; };
  w.matchMedia = (q) => ({ matches: !['not all', 'print'].includes(q), media: q });
  w.CSSStyleSheet.prototype.replaceSync = function (text) {
    const s = w.document.createElement('style'); s.textContent = text; w.document.head.append(s);
    const rules = Array.from(s.sheet.cssRules); s.remove(); Object.defineProperty(this, 'cssRules', { value: rules, configurable: true });
  };
  // jsdom's document.styleSheets carries no ownerNode: give each <style> sheet its element, as a browser does
  Object.defineProperty(w.document, 'styleSheets', { configurable: true, get: () => [...w.document.querySelectorAll('style')].filter((el) => el.sheet).map((el) => { if (!el.sheet.ownerNode) Object.defineProperty(el.sheet, 'ownerNode', { value: el, configurable: true }); return el.sheet; }) });
  Object.defineProperty(w, 'innerWidth', { value: 1280, configurable: true });
  Object.defineProperty(w, 'innerHeight', { value: 800, configurable: true });
  // computed style: jsdom's, with the defaults a browser reports, and custom properties of :root from the sheets that
  // apply (in document order, the last declaration wins)
  const real = w.getComputedStyle.bind(w);
  const DEFAULTS = { opacity: '1', backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none', boxShadow: 'none', fontSize: '16px', outlineStyle: 'none', fill: 'rgb(0, 0, 0)', stroke: 'none' };
  w.getComputedStyle = (el) => {
    const cs = real(el);
    return new Proxy(cs, {
      get(t, prop) {
        if (prop === 'getPropertyValue') return (name) => {
          if (!name.startsWith('--')) return t.getPropertyValue(name);
          if (el !== w.document.documentElement) return '';
          let v = '';
          for (const s of w.document.querySelectorAll('style')) {
            if (['not all', 'print'].includes(s.getAttribute('media')) || s.sheet?.disabled) continue;
            for (const r of s.sheet?.cssRules ?? []) if (r.selectorText === ':root' && r.style.getPropertyValue(name)) v = r.style.getPropertyValue(name).trim();
          }
          return el.style.getPropertyValue(name).trim() || v;
        };
        if (prop === 'colorScheme') return (/color-scheme:\s*([a-z ]+)/.exec(el.getAttribute?.('style') ?? '') ?? [])[1]?.trim() ?? 'normal';
        const v = t[prop];
        if (typeof v === 'function') return v.bind(t);
        if ((v === '' || v === undefined) && prop in DEFAULTS) {
          if (prop === 'fill' && el.getAttribute?.('fill')) return el.getAttribute('fill') === 'none' ? 'none' : el.getAttribute('fill');
          return DEFAULTS[prop];
        }
        return v;
      },
    });
  };
  return dom;
}
const GLOBALS = ['window', 'document', 'getComputedStyle', 'matchMedia', 'MutationObserver', 'HTMLLinkElement', 'CSSStyleSheet', 'Node', 'NodeFilter', 'SVGElement', 'location'];
/** Runs fn with the page's globals (window, document, …) and lets the page's queued callbacks run before restoring them. */
async function inDom(dom, fn) {
  const saved = Object.fromEntries(GLOBALS.map((g) => [g, Object.getOwnPropertyDescriptor(globalThis, g)]));
  for (const g of GLOBALS) Object.defineProperty(globalThis, g, { value: g === 'window' ? dom.window : dom.window[g], configurable: true, writable: true });
  try { const r = await fn(); await new Promise((ok) => setTimeout(ok, 0)); return r; }
  finally { for (const g of GLOBALS) { if (saved[g]) Object.defineProperty(globalThis, g, saved[g]); else delete globalThis[g]; } }
}
const mockPage = (dom) => ({ evaluate: async (fn, arg) => inDom(dom, () => fn(arg)) });

/** The init script's state as it is when the shim worked and nothing but the probe wrote the look and the scheme. */
const pxv = (o = {}) => ({ shim: { moved: 1, matched: 1, startRule: 0, sourceRules: 1, consumed: 1, bundle: '/assets/iframe.css' }, shimNote: null, shimAt: 1, shimVia: 'load', previewAt: 2, firstContentAt: 3, lookApplied: 1, foreignLook: [], foreignScheme: [], ownerMedia: [], ...o });
const STOCK = ':root{--p100:#f1f9ff;--fn-bg:#ffffff;--s100:#eeeeee}';
const HOST = ':root{--p100:#ddf0f5;--fn-bg:#fefefe}';
const lookAttr = { classic: '', designLanguage: 'data-design-language=""', default: 'data-design-language="default"' };
/** A capture page: the story's DOM in #storybook-root, the setup's sheets and attributes, the init state. */
function page({ story = 'button-button--primary', setup = 'hostless-classic', root = '', after = '', head, bodyAttrs, state = {}, capture = {} }) {
  const su = SETUPS[setup];
  const owner = `<style data-pixel-sweep-shim data-vite-dev-id="/r/.storybook/theming.css"${su.stock === 'off' ? ' media="not all"' : ''}>${STOCK}</style>`;
  const host = su.host ? `<style data-rc-host-theme="${su.host}">${HOST}</style>` : '';
  const dom = makeDom(`<div id="storybook-root">${root}</div>${after}`, { head: head ?? owner + host, bodyAttrs: bodyAttrs ?? lookAttr[su.look] });
  dom.window.__pxv = pxv(state);
  dom.window.__STORYBOOK_PREVIEW__ = { currentRender: { id: story, phase: 'finished' } };
  // the capture as vanguard-captures.mjs writes it from the tables (a fixture's `capture` overrides fields)
  const tool = BUSY_AT_REST[story]?.setups?.[setup]?.tool ?? BUSY_AT_REST[story]?.setups?.[setup]?.busy ?? {};
  const c = { id: `${story}@${setup}`, story, setup, tags: ['dev', 'test'], ...(su.globals ? { globals: su.globals } : {}), ...(Object.keys(tool).length ? { allowBusy: true } : {}),
    probe: { stock: su.stock, host: su.host, look: su.look, scheme: su.scheme, listScope: 'full', reviewedDataSha256: DATA_SHA }, busySelectors: BUSY_SELECTORS, steps: [{ probe: 'fontsAtRest' }], ...capture };
  return { page: mockPage(dom), capture: c, dom };
}
const STATE = { themingCss: STOCK, themingFile: '/r/.storybook/theming.css', devId: '/r/.storybook/theming.css' };
const run = async (fx) => {
  try { const r = await probe.assert({ page: fx.page, capture: fx.capture, state: STATE, options: {} }); return { problems: r?.problems ?? [], identity: r?.identity ?? {}, raw: r }; }
  catch (e) { return { problems: [`assert threw: ${e.message}`], identity: {}, raw: null }; }
};
const has = (r, re) => r.problems.some((p) => re.test(p));
const only = (r, re) => r.problems.length > 0 && r.problems.every((p) => re.test(p));
const show = (r) => JSON.stringify(r.problems);

const DARK_TEXT = '<p data-box="16,16,200,20" style="color: rgb(20, 20, 20)">Visible label</p>';

// ── finding 8: a visible subject at shot time ──────────────────────────────────────────────────────────────────────
{
  const r = await run(page({ root: DARK_TEXT }));
  expectTrue('guard: dark text on the white canvas is a visible subject (valid, subject text)', r.problems.length === 0 && (!r.identity.subject || r.identity.subject.includes('text')), show(r));
  const r2 = await run(page({ root: DARK_TEXT })); // pixel-sweep reads the probe again after the settled pair of shots
  expectTrue('guard: assert is a pure reading (same identity when called again)', JSON.stringify(r.identity) === JSON.stringify(r2.identity), `${JSON.stringify(r.identity)} vs ${JSON.stringify(r2.identity)}`);
  expectTrue('guard: assert returns { problems: string[], identity: object }', Array.isArray(r.raw?.problems) && r.raw?.identity && typeof r.raw.identity === 'object', JSON.stringify(r.raw));
}
{
  // ActionButton default in hostless-classic on 2b683654: white label, no background (no tokens), white canvas
  const r = await run(page({ root: '<button data-box="16,16,120,36" style="color: rgb(255, 255, 255); background-color: transparent; border: 0 none"><span data-box="28,24,96,20" style="color: rgb(255, 255, 255)">Save</span></button>' }));
  expectTrue('[F8] white text and a borderless transparent button on the white canvas: "story renders nothing visible"', has(r, /^story renders nothing visible/), show(r));
}
{
  const r = await run(page({ root: '<div data-box="16,16,200,40" style="opacity: 0"><p data-box="16,16,200,20" style="color: rgb(20, 20, 20)">Revealed on hover</p></div>' }));
  expectTrue('[F8] text hidden by opacity 0 (shown on hover only): renders nothing visible', has(r, /^story renders nothing visible/), show(r));
}
{
  const r = await run(page({ root: '<div role="button" data-box="16,16,40,40"></div>' }));
  expectTrue('[F8] a bare role and a sized transparent leaf are no subject', has(r, /^story renders nothing visible/), show(r));
}
{
  const r = await run(page({ root: '', after: '<div role="presentation" class="MuiModal-root" data-box="0,0,1280,800" style="visibility: hidden"><div data-box="400,200,480,300" style="background-color: rgb(255, 255, 255)"><p data-box="420,220,200,20" style="color: rgb(20, 20, 20)">Dialog</p></div></div>' }));
  expectTrue('[F8] a closed portal (hidden dialog outside #storybook-root) is no subject', has(r, /^story renders nothing visible/), show(r));
}
{
  const r = await run(page({ root: '<p data-box="16,-400,200,20" style="color: rgb(20, 20, 20)">Above the page</p>' }));
  expectTrue('[F8] text entirely outside the shot (above the page) is no subject', has(r, /^story renders nothing visible/), show(r));
}
{
  const r = await run(page({ root: '<div data-box="16,16,300,40" style="overflow: hidden"><p data-box="16,80,200,20" style="color: rgb(20, 20, 20)">Clipped</p></div>' }));
  expectTrue('[F8] text clipped away by an overflow:hidden ancestor is no subject', has(r, /^story renders nothing visible/), show(r));
}
{
  const r = await run(page({ setup: 'hostless-default', root: '<div class="rc-divider" data-box="16,16,1248,1" style="border-top: 1px solid rgb(200, 200, 200)"></div>' }));
  expectTrue('guard: a 1 px divider line is a subject (hairlines count)', r.problems.length === 0, show(r));
  const sr = await run(page({ root: '<span data-box="16,16,1,1" style="color: rgb(20, 20, 20)">Screen reader only</span>' }));
  expectTrue('[F8] 1×1 screen-reader-only text is no subject', has(sr, /^story renders nothing visible/), show(sr));
}
{
  const r = await run(page({ root: '<div data-box="16,16,300,40" style="background-color: rgb(25, 118, 210)"><span data-box="20,20,80,20" style="color: rgb(255, 255, 255)">On brand</span></div>' }));
  expectTrue('guard: white text on a blue box is a subject', r.problems.length === 0, show(r));
}
{
  const r = await run(page({ root: '<svg data-box="16,16,24,24"><path d="M0 0h24v24z" fill="rgb(20, 20, 20)" data-box="16,16,24,24"></path></svg>' }));
  expectTrue('guard: an SVG icon with a dark fill is a subject', r.problems.length === 0, show(r));
}
const blankStory = need(Object.entries(BLANK_AT_REST).find(([, e]) => e.setups.includes('hostless-classic')), 'a BLANK_AT_REST story blank in hostless-classic');
if (blankStory) {
  const [story, entry] = blankStory; const setup = 'hostless-classic';
  {
    const pin = PINS[story]?.[setup] ?? {};
    const fx = () => page({ story, setup, root: '', bodyAttrs: 'look' in pin ? (pin.look === null ? '' : `data-design-language="${pin.look}"`) : undefined, state: 'look' in pin ? { foreignLook: [{ at: 4 }] } : {} });
    const r = await run(fx());
    if (BLANK_AT_REST_REVIEW?.reviewed?.by) expectTrue(`[F8] a story listed blank in BLANK_AT_REST (${story}@${setup}), list reviewed: valid, and its identity says so`, !has(r, /renders nothing visible/) && r.identity.blank === 'listed, reviewed', show(r) + JSON.stringify(r.identity));
    else expectTrue(`[F8] a story listed blank in BLANK_AT_REST (${story}@${setup}) while the list awaits a person's review: still invalid (renders-nothing), naming the listed cause`, has(r, new RegExp(`^story renders nothing visible.*listed in vanguard-at-rest.data.mjs BLANK_AT_REST as ${entry.cause}, not accepted until a person has reviewed`)) && r.identity.blank === 'listed, review pending', show(r) + JSON.stringify(r.identity));
    const p2 = fx(); p2.dom.window.document.getElementById('storybook-root').innerHTML = DARK_TEXT;
    const r2 = await run(p2);
    expectTrue('[F8] a reviewed blank story that paints is invalid (the entry is stale)', has(r2, /^reviewed blank entry not matched/), show(r2));
  }
}
{
  const r = await run(page({ story: 'button-button--primary', setup: 'host-storybook', root: '' }));
  expectTrue('[F8] a blank story that is not reviewed blank is invalid in host-storybook too', has(r, /^story renders nothing visible/), show(r));
}

{
  // InsightsPhoneRows' Phone story declares the phone viewport (globals.viewport) and hides its rows at 1280 px
  const fx = page({ story: 'components-insightsphonerows--phone', root: DARK_TEXT });
  fx.dom.window.__STORYBOOK_PREVIEW__ = { currentRender: { id: fx.capture.story, phase: 'finished', story: {} }, storyStoreValue: { getStoryContext: () => ({ globals: { viewport: { value: 'phone', isRotated: false } }, parameters: { viewport: { options: { phone: { name: 'Phone', styles: { width: '390px', height: '844px' } } } } } }) } };
  const r = await run(fx);
  expectTrue('[F8] a story that declares a 390×844 viewport captured at 1280×800: viewport problem', has(r, /^viewport: the story declares "phone" 390×844/), show(r));
}

{
  // external images: answered with the fixed local PNG before pixel-sweep's block; other external requests fall back
  const routes = [];
  await probe.context({ context: { addInitScript: async () => {}, route: async (match, handler) => routes.push({ match, handler }) }, capture: { setup: 'hostless-classic', probe: SETUPS['hostless-classic'] }, state: STATE });
  const call = async (url, type) => {
    const u = new URL(url); const r = routes.find((x) => (typeof x.match === 'function' ? x.match(u) : false));
    if (!r) return 'not routed';
    let out = 'nothing'; await r.handler({ request: () => ({ resourceType: () => type, url: () => url, frame: () => ({ url: () => 'http://pixel-sweep.test/iframe.html?id=x--y&viewMode=story' }) }), fulfill: async (o) => { out = `fulfilled ${o.contentType} ${o.body?.length ?? 0} bytes`; }, fallback: async () => { out = 'fallback'; }, abort: async () => { out = 'aborted'; } });
    return out;
  };
  const img = await call('https://picsum.photos/32/32?random=1', 'image');
  const script = await call('https://maps.googleapis.com/maps/api/js?libraries=marker', 'script');
  const local = await call('http://127.0.0.1:6006/assets/a.png', 'image');
  const served = await call('http://pixel-sweep.test/assets/a.png', 'image');
  expectTrue('[F8] an external image (picsum.photos) is answered with the fixed local PNG instead of failing blank', /^fulfilled image\/png \d+ bytes$/.test(img), img);
  expectTrue('guard: an external script still falls back to the block; a local or served-origin image is left alone', (script === 'fallback' || script === 'not routed') && local === 'not routed' && (served === 'not routed' || served === 'fallback'), `${script} / ${local} / ${served}`);
}

{
  // pixel-sweep schema 2 passes openRequests and reads typed problems: the class must survive
  const fx = page({ root: '<div data-slot="skeleton" data-box="16,60,200,20" style="background-color: rgb(230, 230, 230)"></div>' });
  const r = await probe.assert({ page: fx.page, capture: fx.capture, state: STATE, options: {}, openRequests: [] }).catch((e) => ({ problems: [String(e)] }));
  const cls = (re) => (r.problems ?? []).find((x) => re.test(typeof x === 'string' ? x : x.text));
  const busy = cls(/^busy indicator visible/);
  expectTrue('[F14] with schema 2 (openRequests given) a busy problem is typed class busy', busy && busy.class === 'busy' && typeof busy.code === 'string', JSON.stringify(busy));
  const fx2 = page({ root: '<p data-box="16,16,200,20" style="color: rgb(255, 255, 255)">white</p>', capture: { allowBusy: true } });
  const r2 = await probe.assert({ page: fx2.page, capture: fx2.capture, state: STATE, options: {}, openRequests: [] }).catch((e) => ({ problems: [String(e)] }));
  const blank = (r2.problems ?? []).find((x) => /^story renders nothing visible/.test(x.text ?? x));
  const list = (r2.problems ?? []).find((x) => /^capture list: allowBusy/.test(x.text ?? x));
  expectTrue('[F8] with schema 2 a blank capture is typed class renders-nothing', blank?.class === 'renders-nothing', JSON.stringify(blank));
  expectTrue('[F14] with schema 2 a hand-set exemption is a tool problem (never freezable)', list?.class === 'tool', JSON.stringify(list));
}

// ── finding 14: busy at rest, exactly as reviewed ──────────────────────────────────────────────────────────────────
{
  const r = await run(page({ root: `${DARK_TEXT}<div data-slot="skeleton" data-box="16,60,200,20" style="background-color: rgb(230, 230, 230)"><div data-slot="skeleton-shimmer"></div></div>` }));
  expectTrue('[F14] a Vanguard skeleton ([data-slot=skeleton]) in a story without a busy entry: busy', has(r, /^busy indicator visible: \[data-slot="skeleton"\]/), show(r));
}
{
  const r = await run(page({ root: `${DARK_TEXT}<div data-slot="loader-container" data-box="16,60,64,64"><div class="loading" data-slot="loader" data-box="16,60,64,64"><div class="uil-ring-css" data-box="20,64,56,56" style="border: 4px solid rgb(25, 118, 210)"></div></div></div>` }));
  expectTrue('[F14] Vanguard\'s Loader ([data-slot=loader]) in a story without a busy entry: busy', has(r, /^busy indicator visible: \[data-slot="loader"\]/), show(r));
}
{
  const r = await run(page({ root: `${DARK_TEXT}<div role="progressbar" aria-valuenow="40" data-box="16,60,200,8" style="background-color: rgb(25, 118, 210)"></div><div data-slot="skeleton" data-no-animation="" data-box="16,80,200,20" style="background-color: rgb(230, 230, 230)"></div>` }));
  expectTrue('guard: a determinate progressbar and a static (noAnimation) skeleton are content, not busy', !has(r, /busy/), show(r));
}
{
  const r = await run(page({ root: DARK_TEXT, capture: { allowBusy: true } }));
  expectTrue('[F14] allowBusy on a capture the busy-at-rest table does not exempt: capture list problem', has(r, /^capture list: allowBusy/), show(r));
}
{
  const r = await run(page({ root: DARK_TEXT, capture: { busySelectors: undefined } }));
  expectTrue('[F14] a capture without the shared busy selectors: capture list problem', has(r, /^capture list: busySelectors/), show(r));
}
const busyStory = need(Object.entries(BUSY_AT_REST).find(([, e]) => { const x = e.setups?.['host-storybook']; const k = Object.keys(x?.busy ?? {}); return k.length === 1 && k[0].startsWith('[data-slot="skeleton"]') && x.busy[k[0]] > 1 && JSON.stringify(x.busy) === JSON.stringify(x.tool ?? x.busy); }), 'a BUSY_AT_REST story with one skeleton kind ×2 or more in host-storybook');
if (busyStory) {
  const [story, entry] = busyStory; const want = entry.setups['host-storybook'].busy;
  const sel = Object.keys(want)[0];
  const skeleton = (n) => Array.from({ length: n }, (_, i) => `<div data-slot="skeleton" data-box="16,${40 + 24 * i},200,20" style="background-color: rgb(230, 230, 230)"></div>`).join('');
  const markup = (n) => (sel.includes('skeleton') ? skeleton(n) : sel.includes('loader') ? Array.from({ length: n }, () => '<div data-slot="loader" data-box="16,40,64,64" style="border: 4px solid rgb(25, 118, 210)"></div>').join('') : '');
  {
    const pin = PINS[story]?.['host-storybook'] ?? {};
    const base = { story, setup: 'host-storybook', bodyAttrs: 'look' in pin ? (pin.look === null ? '' : `data-design-language="${pin.look}"`) : undefined, state: 'look' in pin ? { foreignLook: [{ at: 4 }] } : {}, capture: { allowBusy: true } };
    const ok = await run(page({ ...base, root: DARK_TEXT + markup(want[sel]) }));
    expectTrue(`guard: the busy-at-rest entry of ${story} (${sel} ×${want[sel]}) is accepted exactly`, !has(ok, /busy/), show(ok));
    const more = await run(page({ ...base, root: DARK_TEXT + markup(want[sel] + 1) }));
    expectTrue('[F14] one indicator more than the busy-at-rest entry: busy', has(more, /^busy indicator visible:.*allows/), show(more));
    {
      const fewer = await run(page({ ...base, root: DARK_TEXT + markup(want[sel] - 1) }));
      expectTrue('[F14] fewer indicators than the busy-at-rest entry: the entry is stale', has(fewer, /^busy-at-rest entry not matched/), show(fewer));
    }
  }
}

// ── finding 14: pins are reviewed, and the theme that wins is verified ──────────────────────────────────────────────
const unpinned = 'button-button--primary';
{
  const r = await run(page({ story: unpinned, root: DARK_TEXT, bodyAttrs: 'data-design-language="default"', state: { foreignLook: [{ at: 4, old: null, now: 'default' }] } }));
  expectTrue('[F14] a story without a reviewed look pin writes the look: problem (any foreign write used to excuse it)', has(r, /^look: /), show(r));
}
{
  const fx = page({ story: unpinned, root: DARK_TEXT, state: { foreignScheme: [{ at: 4, old: 'light', now: 'dark' }] } });
  fx.dom.window.document.documentElement.setAttribute('data-color-scheme', 'dark');
  const r = await run(fx);
  expectTrue('[F14] a dark scheme written by the preview or a story without a reviewed scheme pin: problem', has(r, /^scheme: /), show(r));
}
{
  const fx = page({ story: unpinned, setup: 'host-storybook', root: DARK_TEXT });
  fx.dom.window.document.querySelector('style[data-pixel-sweep-shim]').sheet.disabled = true;
  const r = await run(fx);
  expectTrue('[F14] the stock sheet disabled by a story without that reviewed pin: problem', has(r, /stock sheet is disabled/), show(r));
}
const lookPinned = need(Object.entries(PINS).find(([, s]) => s['hostless-classic'] && Object.keys(s['hostless-classic']).join() === 'look'), 'a story whose only hostless-classic pin is its look');
if (lookPinned) {
  const [story, s] = lookPinned; const v = s['hostless-classic'].look;
  const attrs = v === null ? '' : `data-design-language="${v}"`;
  const ok = await run(page({ story, root: DARK_TEXT, bodyAttrs: attrs, state: { foreignLook: [{ at: 4, old: null, now: v }] } }));
  expectTrue(`guard: the reviewed look pin of ${story} in hostless-classic (${JSON.stringify(v)}) is accepted`, ok.problems.length === 0, show(ok));
  const other = v === 'default' ? '' : 'default';
  const bad = await run(page({ story, root: DARK_TEXT, bodyAttrs: `data-design-language="${other}"`, state: { foreignLook: [{ at: 4, old: null, now: other }] } }));
  expectTrue('[F14] the same story pinning another look than its reviewed one: problem', has(bad, /^look: /), show(bad));
  const none = await run(page({ story, root: DARK_TEXT }));
  expectTrue('[F14] the reviewed pin does not happen: problem (re-review)', has(none, /^reviewed pin not observed: look/), show(none));
}
const runner = need(Object.entries(PINS).find(([, s]) => s['host-directChannelShipped']?.stockOnInHost), 'the story that switches the stock sheet back on under Direct Channel (PINS stockOnInHost)');
if (runner) {
  const [story] = runner;
  const switched = { ownerMedia: [{ at: 4, old: null, now: 'not all' }, { at: 5, old: 'not all', now: null }] };
  const ownerOn = `<style data-pixel-sweep-shim data-vite-dev-id="/r/.storybook/theming.css">${STOCK}</style>`;
  const hostEl = `<style data-rc-host-theme="direct-channel">${HOST}</style>`;
  const hostWins = await run(page({ story, setup: 'host-directChannelShipped', root: DARK_TEXT, head: ownerOn + hostEl, state: switched }));
  expectTrue(`guard: ${story} under Direct Channel, stock switched back on (its reviewed pin), host sheet wins: valid`, hostWins.problems.length === 0 && hostWins.identity.theme === 'host', show(hostWins) + hostWins.identity.theme);
  const stockWins = await run(page({ story, setup: 'host-directChannelShipped', root: DARK_TEXT, head: hostEl + ownerOn, state: switched }));
  expectTrue('[F14] the same with the stock sheet winning the cascade over the host sheet: theme cascade problem', has(stockWins, /^theme cascade: stock/), show(stockWins));
}
{
  // a story that injects its own copy of a theme (values equal to the stock's) in a hostless setup: the stock sheet is off
  const own = `<style data-pixel-sweep-shim data-vite-dev-id="/r/.storybook/theming.css" media="not all">${STOCK}</style><style>:root{--p100:#ddf0f5;--fn-bg:#ffffff}</style>`;
  const p100 = need(Object.entries(PINS).find(([, s]) => s['hostless-classic']?.p100 === '#ddf0f5' && Object.keys(s['hostless-classic']).every((k) => ['p100', 'look'].includes(k))), 'a story pinning its own --p100 in hostless-classic');
  if (p100) {
    const [story, s] = p100; const pin = s['hostless-classic'];
    const r = await run(page({ story, root: DARK_TEXT, head: own, bodyAttrs: 'look' in pin ? (pin.look === null ? '' : `data-design-language="${pin.look}"`) : undefined, state: 'look' in pin ? { foreignLook: [{ at: 4 }] } : {} }));
    expectTrue(`guard: ${story} (hostless) with its own theme copy whose --fn-bg equals the stock value: no theme-cascade problem`, !has(r, /theme cascade/), show(r));
  }
}
{
  const switched = { ownerMedia: [{ at: 4, old: null, now: 'not all' }, { at: 5, old: 'not all', now: null }] };
  const ownerOn = `<style data-pixel-sweep-shim data-vite-dev-id="/r/.storybook/theming.css">${STOCK}</style>`;
  const r = await run(page({ story: unpinned, setup: 'host-directChannelShipped', root: DARK_TEXT, head: ownerOn + `<style data-rc-host-theme="direct-channel">${HOST}</style>`, state: switched }));
  expectTrue('[F14] a story without that reviewed pin switches the stock sheet back on under Direct Channel: problem', has(r, /switched back on, and that is not a reviewed pin/), show(r));
}

// ── finding 14: the shim counts the source rules it actually matched, in cascade order ──────────────────────────────
async function shimRun(sourceCss, bundleCss) {
  let init = null, cfg = null;
  await probe.context({ context: { addInitScript: async (fn, arg) => { init = fn; cfg = arg; }, route: async () => {} }, capture: { setup: 'host-storybook', probe: SETUPS['host-storybook'] }, state: { ...STATE, themingCss: sourceCss } });
  const dom = makeDom('<div id="storybook-root"></div>', { head: '<link rel="stylesheet" href="/assets/iframe.css">' });
  const w = dom.window;
  await new Promise((ok) => (w.document.readyState === 'complete' ? ok() : w.addEventListener('load', ok))); const link = w.document.querySelector('link');
  const parsed = new w.CSSStyleSheet(); parsed.replaceSync(bundleCss);
  const rules = [...parsed.cssRules];
  const sheet = { ownerNode: link, href: 'http://127.0.0.1:6006/assets/iframe.css', get cssRules() { return rules; }, deleteRule(i) { rules.splice(i, 1); } };
  Object.defineProperty(w.document, 'styleSheets', { get: () => [sheet], configurable: true });
  await inDom(dom, () => { init(cfg); w.__STORYBOOK_PREVIEW__ = { currentRender: null }; });
  return { shim: w.__pxv?.shim ?? null, note: w.__pxv?.shimNote ?? null, left: rules.length };
}
{
  const src = Array.from({ length: 10 }, (_, i) => `.r${i}{color:red}`).join('\n');
  const full = await shimRun(src, `${src}\n.app{margin:0}`);
  expectTrue('guard: a bundle that starts with all 10 source rules is shimmed (10 moved, 1 left)', full.shim?.moved === 10 && full.left === 1, JSON.stringify(full));
  // 2 of 10 source rules in the bundle: .r0 and .r9 (the furthest index reached 10 of 10 under the old count)
  const sparse = await shimRun(src, '.r0{color:red}\n.r9{color:red}\n.app{margin:0}');
  expectTrue('[F14] a bundle with 2 of 10 source rules (0 and 9) is refused: matched rules count, not the furthest index', sparse.shim === null, JSON.stringify(sparse));
  const reordered = await shimRun(src, '.r0{color:red}\n.r5{color:red}\n.r1{color:red}\n.r2{color:red}\n.r3{color:red}\n.r4{color:red}\n.r6{color:red}\n.r7{color:red}\n.r8{color:red}\n.r9{color:red}\n.app{margin:0}');
  // the bundler may reorder and merge stock rules (it merges the :root blocks): the moved prefix keeps the bundle's own
  // order, so the cascade the browser applied is unchanged; what matters is that every moved declaration is stock
  expectTrue('guard: a bundle that reorders stock rules among themselves is shimmed as served (10 moved in bundle order)', reordered.shim?.moved === 10 && reordered.shim?.matched === 10, JSON.stringify(reordered));
}

// ── finding 14: the capture list sets exemptions only from the reviewed tables ──────────────────────────────────────
{
  const ids = ['spendingforecastsection--spending-forecast-section-story', 'loader-loader--not-loading', 'loader-loader--loading', 'components-presenceinsightsbodyplaceholder--loading', 'button-button--primary'];
  const index = writeJson(path.join(dir, 'index.json'), { v: 5, entries: Object.fromEntries(ids.map((id) => [id, { id, type: 'story', importPath: './x.stories.tsx', tags: ['dev', 'test'] }])) });
  const out = path.join(dir, 'captures.json'); const blank = path.join(dir, 'blank-control.json');
  const r = spawnSync(process.execPath, [CAPTURES, '--index', index, '--out', out, '--blank-control-out', blank], { encoding: 'utf8', cwd: REPO });
  expect('guard: the capture list generator runs', { status: r.status, out: `${r.stdout}${r.stderr}` }, 0);
  let list = { captures: [] }; try { list = JSON.parse((await import('node:fs')).readFileSync(out, 'utf8')); } catch { /* reported above */ }
  const allow = (id) => list.captures.filter((c) => c.story === id && c.allowBusy).map((c) => c.setup);
  const wantAllow = (id) => Object.entries(BUSY_AT_REST[id]?.setups ?? {}).filter(([, e]) => Object.keys(e.busy ?? {}).length).map(([s]) => s).sort();
  expectTrue('[F14] "spending" no longer matches "pending": no allowBusy for spendingforecastsection', allow(ids[0]).length === 0, JSON.stringify(allow(ids[0])));
  expectTrue('[F14] "not-loading" no longer matches "loading": no allowBusy for loader--not-loading', allow(ids[1]).length === 0, JSON.stringify(allow(ids[1])));
  expectTrue('[F14] allowBusy only where BUSY_AT_REST lists indicators, per story and setup', ids.every((id) => JSON.stringify(allow(id).sort()) === JSON.stringify(wantAllow(id))), JSON.stringify(ids.map((id) => [id, allow(id), wantAllow(id)])));
  expectTrue('[F14] every capture carries the shared busy selectors', list.captures.length === ids.length * 5 && list.captures.every((c) => JSON.stringify(c.busySelectors) === JSON.stringify(BUSY_SELECTORS)), String(list.captures.length));
}

// ── part 2c: the capture list (findings 14, 15, 30) and the blank control file it writes ───────────────────────────────
{
  const [blankId, blankEntry] = need(Object.entries(BLANK_AT_REST).find(([, e]) => e.setups.length >= 2), 'a BLANK_AT_REST story blank in two setups or more') ?? [null, { setups: [] }];
  const ids = ['button-button--primary', 'xyz-errorboundary--normal-children', 'vanguard-rcerrorboundary--rc-error-boundary', ...(blankId ? [blankId] : [])];
  const idx = writeJson(path.join(dir, 'index-2c.json'), { v: 5, entries: Object.fromEntries(ids.map((id) => [id, { id, type: 'story', importPath: './x.stories.tsx', tags: ['dev', 'test'] }])) });
  const gen = (args) => { const r = spawnSync(process.execPath, [CAPTURES, ...args], { encoding: 'utf8', cwd: REPO }); return { status: r.status, out: `${r.stdout}${r.stderr}` }; };
  const full = path.join(dir, 'full-2c.json'), blanks = path.join(dir, 'blanks-2c.json');
  expect('guard: the generator writes a full list and its blank control file', gen(['--index', idx, '--out', full, '--blank-control-out', blanks]), 0);
  let L = { captures: [] }; try { L = JSON.parse(fs.readFileSync(full, 'utf8')); } catch { /* reported */ }
  let B = null; try { B = JSON.parse(fs.readFileSync(blanks, 'utf8')); } catch { /* reported below */ }
  // the old check only asked for an object; now: exactly the listed ids of this index, each with its control colour
  const wantBlank = Object.fromEntries((blankEntry.setups ?? []).map((st) => [`${blankId}@${st}`, blankEntry.colors?.[st]]));
  const gotBlank = Object.fromEntries(Object.entries(B?.ids ?? {}).map(([k, v]) => [k, v.color]));
  expectTrue('[2c-audit] --blank-control-out lists exactly the BLANK_AT_REST captures of the index, each with its control colour', !!B && Object.keys(wantBlank).length > 0 && JSON.stringify(Object.entries(gotBlank).sort()) === JSON.stringify(Object.entries(wantBlank).sort()) && Object.values(gotBlank).every((c) => Array.isArray(c) && c.length === 4), `${JSON.stringify(gotBlank)} vs ${JSON.stringify(wantBlank)}`);
  expectTrue('[2c-audit] the blank control file claims a review only when BLANK_AT_REST_REVIEW.reviewed is filled, and names schema pixel-sweep-blanks/1', B?.schema === 'pixel-sweep-blanks/1' && (BLANK_AT_REST_REVIEW?.reviewed?.by ? B.reviewed?.by === BLANK_AT_REST_REVIEW.reviewed.by : B.reviewed === null), JSON.stringify({ schema: B?.schema, reviewed: B?.reviewed }));
  const tagOf = (id) => (L.captures.find((c) => c.story === id)?.tags ?? []).includes('expects-error');
  expectTrue('[2c-24] a story whose id contains "errorboundary" gets no expects-error by its name', L.captures.length > 0 && !tagOf('xyz-errorboundary--normal-children'), JSON.stringify(L.captures.find((c) => c.story === 'xyz-errorboundary--normal-children')?.tags));
  expectTrue('guard: a reviewed EXPECTS_ERROR story keeps expects-error', tagOf('vanguard-rcerrorboundary--rc-error-boundary'), 'missing');
  expectTrue('[2c-15] every capture names the reviewed data it was made from (sha256 of vanguard-at-rest.data.mjs)', L.captures.length > 0 && L.captures.every((c) => c.probe?.reviewedDataSha256 === DATA_SHA), JSON.stringify(L.captures[0]?.probe));
  const part = path.join(dir, 'sample-2c.json');
  gen(['--index', idx, '--out', part, '--setups', 'hostless-classic']);
  let S = { captures: [] }; try { S = JSON.parse(fs.readFileSync(part, 'utf8')); } catch { /* reported */ }
  expectTrue('[2c-14] a list made with --setups is marked partial on every capture', S.captures.length > 0 && S.captures.every((c) => /^partial: --setups hostless-classic/.test(c.probe?.listScope ?? '')), JSON.stringify(S.captures[0]?.probe));
  expectTrue('guard: a full list is marked full on every capture', L.captures.length > 0 && L.captures.every((c) => c.probe?.listScope === 'full'), JSON.stringify(L.captures[0]?.probe));
  expectTrue('[2c-14] the full list declares a complete storybook-index inventory of the five setups; a --setups list an incomplete one', L.inventory?.kind === 'storybook-index' && L.inventory?.complete === true && JSON.stringify(L.inventory?.setups) === JSON.stringify(Object.keys(SETUPS)) && S.inventory?.complete === false, JSON.stringify({ full: L.inventory, part: S.inventory }));
  expect('[2c-14] --verify accepts the canonical full list', gen(['--verify', full, '--index', idx]), 0, /the canonical full list/);
  expect('[2c-14] --verify refuses a partial list (missing story × setup captures)', gen(['--verify', part, '--index', idx]), 1, /missing/);
  const edited = path.join(dir, 'edited-2c.json'); fs.writeFileSync(edited, fs.readFileSync(full, 'utf8').replace('"allowBusy": true', '"allowBusy": false').replace(/"look": "classic"/, '"look": "default"'));
  expect('[2c-14] --verify refuses a full list with a changed capture field', gen(['--verify', edited, '--index', idx]), 1, /changed|differs/);
  const same = path.join(dir, 'same-2c.json');
  expect('[2c-30] the capture list and the blank control file cannot be the same file', gen(['--index', idx, '--out', same, '--blank-control-out', same]), 2, /same file/);
  expect('[2c-30] an existing output (here the index itself) is never overwritten', gen(['--index', idx, '--out', idx]), 2, /is the index|exists/);
}
{
  const fx = page({ root: DARK_TEXT, capture: { probe: { ...SETUPS['hostless-classic'], listScope: 'partial: --sample 5', reviewedDataSha256: DATA_SHA } } });
  const r = await run(fx);
  expectTrue('[2c-14] a capture from a partial list is invalid (diagnostic only, never a gate)', has(r, /not a full list/), show(r));
  const r2 = await run(page({ root: DARK_TEXT, capture: { probe: { ...SETUPS['hostless-classic'], listScope: 'full', reviewedDataSha256: 'f'.repeat(64) } } }));
  expectTrue('[2c-15] a capture made from other reviewed data than the probe imports is invalid', has(r2, /made from reviewed data/), show(r2));
}

{
  // pixel-sweep's probe-inputs contract: inputs() names the shared data module and the side's own theming.css; every
  // hook is a function; per-side state comes from setup
  const mod = await import(pathToFileURL(PROBE).href);
  const d = typeof (mod.inputs ?? mod.default?.inputs) === 'function' ? await (mod.inputs ?? mod.default.inputs)({ options: { vanguardRoot: '/r' }, list: {} }) : null;
  expectTrue('[2c-15] the probe declares its inputs: the data module shared, theming.css its own', !!d && d.shared?.['vanguard-at-rest.data.mjs'] === path.join(TOOLS, 'vanguard-at-rest.data.mjs') && d.own?.['theming.css'] === '/r/.storybook/theming.css' && Array.isArray(d.sharedOptions), JSON.stringify(d));
  const hooks = { ...mod, ...(mod.default ?? {}) };
  expectTrue('guard: every hook the probe exports is a function', ['inputs', 'setup', 'context', 'assert', 'page', 'teardown', 'classifyFailedRequest'].every((h) => !(h in hooks) || typeof hooks[h] === 'function'), Object.keys(hooks).join(','));
}

{
  // the font-rebuild step: every capture carries it, the probe refuses a capture without it, and the step waits, shoots
  // once and waits for the fonts (a mock page records the calls)
  const r = await run(page({ root: DARK_TEXT, capture: { steps: undefined } }));
  expectTrue('[2c-new] a capture without the fontsAtRest step is a capture-list problem', has(r, /^capture list: steps/), show(r));
  const mod = await import(pathToFileURL(PROBE).href); const st = (mod.steps ?? mod.default?.steps)?.fontsAtRest;
  const calls = []; if (st) await st({ page: { waitForFunction: async () => calls.push('wait'), screenshot: async (o) => calls.push(`shot fullPage=${o?.fullPage}`), evaluate: async () => calls.push('fonts.ready') }, capture: {}, step: {}, state: {} });
  expectTrue('[2c-new] fontsAtRest waits for the render, takes one full-page shot, then waits for the fonts', JSON.stringify(calls) === JSON.stringify(['wait', 'shot fullPage=true', 'fonts.ready']), JSON.stringify(calls));
}
{
  // the stock sheet's own dark-scheme rule (a rule on :root[data-color-scheme="dark"]) under a story's dark pin: the
  // stock still wins; the reader takes every stock rule that matches <html>
  const story = need(Object.entries(PINS).find(([, s]) => Object.keys(s['host-storybook'] ?? {}).join() === 'scheme' && s['host-storybook'].scheme === 'dark'), 'a story whose only host-storybook pin is the dark scheme')?.[0];
  if (story) {
    const head = `<style data-pixel-sweep-shim data-vite-dev-id="/r/.storybook/theming.css">${STOCK}:root[data-color-scheme="dark"]{--s100:#111111}</style>`;
    const fx = page({ story, setup: 'host-storybook', root: DARK_TEXT, head, state: { foreignScheme: [{ at: 4, old: 'light', now: 'dark' }] } });
    fx.dom.window.document.documentElement.setAttribute('data-color-scheme', 'dark');
    const real = fx.dom.window.getComputedStyle; fx.dom.window.getComputedStyle = (el) => { const cs = real(el); return el === fx.dom.window.document.documentElement ? new Proxy(cs, { get: (t, k) => (k === 'getPropertyValue' ? (n) => (n === '--s100' ? '#111111' : t.getPropertyValue(n)) : t[k]) }) : cs; };
    const r = await run(fx);
    expectTrue(`guard: ${story}: the stock sheet's own dark-scheme token under its dark pin is no "partial-stock"`, !has(r, /theme cascade/), show(r));
  }
}

// ── part 2c finding 23: a winning theme needs positive evidence; a setup comes from its name ───────────────────────────
{
  // a host sheet with one unrelated token: nothing the two sheets set differently
  const r = await run(page({ setup: 'host-directChannelShipped', root: DARK_TEXT, head: `<style data-pixel-sweep-shim data-vite-dev-id="/r/.storybook/theming.css" media="not all">${STOCK}</style><style data-rc-host-theme="direct-channel">:root{--unrelated:#123456}</style>` }));
  expectTrue('[2c-23] a host sheet with one unrelated token and no token the sheets set differently does not win', has(r, /^theme cascade: unconfirmed/), show(r));
  const r2 = await run(page({ setup: 'host-directChannelShipped', root: DARK_TEXT, head: `<style data-pixel-sweep-shim data-vite-dev-id="/r/.storybook/theming.css" media="not all">${STOCK}</style><style data-rc-host-theme="direct-channel">:root{--p100:var(--brand);--fn-bg:var(--brand-bg)}</style>` }));
  expectTrue('guard: a host sheet whose tokens are only var() aliases does not win (already refused before part 2c)', has(r2, /^theme cascade: (unconfirmed|none)/), show(r2));
}
{
  // storybook: the stock owner with media="print" (does not apply) and one stock value set inline on <html>
  const fx = page({ setup: 'host-storybook', root: DARK_TEXT, head: `<style data-pixel-sweep-shim data-vite-dev-id="/r/.storybook/theming.css" media="print">${STOCK}</style>` });
  fx.dom.window.document.documentElement.style.setProperty('--p100', '#f1f9ff');
  const r = await run(fx);
  expectTrue('[2c-23] storybook with the stock owner on media="print" and one stock value set inline: no stock winner, owner does not apply', has(r, /stock sheet owner does not apply/) && has(r, /^theme cascade: none/), show(r));
}
if (runner) {
  const [story] = runner;
  const switched = { ownerMedia: [{ at: 4, old: null, now: 'not all' }, { at: 5, old: 'not all', now: 'print' }] };
  const r = await run(page({ story, setup: 'host-directChannelShipped', root: DARK_TEXT, head: `<style data-pixel-sweep-shim data-vite-dev-id="/r/.storybook/theming.css" media="print">${STOCK}</style><style data-rc-host-theme="direct-channel">${HOST}</style>`, state: switched }));
  expectTrue(`[2c-23] ${story}: the stock sheet "switched back on" to media="print" is not its reviewed pin observed`, has(r, /reviewed pin not observed: the stock sheet's media is "print"/), show(r));
}
{
  // a classic setup whose list fields say "default": the probe applies and expects the setup of the NAME
  const fx = page({ setup: 'hostless-classic', root: DARK_TEXT, bodyAttrs: 'data-design-language="default"', capture: { probe: { ...SETUPS['hostless-default'], listScope: 'full', reviewedDataSha256: DATA_SHA } } });
  const r = await run(fx);
  expectTrue('[2c-23] a hostless-classic capture labelled with look "default" is invalid (setup from SETUPS by name)', has(r, /capture list: probe\.look "default", setup hostless-classic is "classic"/) && has(r, /^look: /), show(r));
}

// ── part 2c finding 24: empty iframes, failed backgrounds, hidden loaders, error boundaries, the dark canvas ─────────────
{
  const r = await run(page({ root: '<iframe data-box="16,16,600,300" style="border: 0 none"></iframe>' }));
  expectTrue('[2c-24] an empty same-origin iframe is no subject', has(r, /^story renders nothing visible/), show(r));
  const r2 = await run(page({ root: '<div data-box="16,16,600,300" style="background-image: url(/missing/photo.png)"></div>' }));
  expectTrue('[2c-24] a background image whose url() never loaded is no subject', has(r2, /^story renders nothing visible/), show(r2));
  const r3 = await run(page({ root: '<div data-box="16,16,600,300" style="background-image: linear-gradient(rgb(255, 255, 255), rgb(255, 255, 255))"></div>' }));
  expectTrue('[2c-24] a white-to-white gradient on the white canvas is no subject', has(r3, /^story renders nothing visible/), show(r3));
  const r4 = await run(page({ root: '<div data-box="16,16,600,300" style="background-image: linear-gradient(rgb(255, 255, 255), rgb(25, 118, 210))"></div>' }));
  expectTrue('guard: a gradient with a colour that differs from the canvas is a subject', r4.problems.length === 0, show(r4));
}
{
  // a dark scheme pinned by a story: the browser paints the canvas rgb(18, 18, 18); white text on it is visible
  const [story] = need(Object.entries(PINS).find(([, s]) => Object.keys(s['hostless-classic'] ?? {}).join() === 'scheme' && s['hostless-classic'].scheme === 'dark'), 'a story whose only hostless-classic pin is the dark scheme') ?? [null];
  if (story) {
    const fx = page({ story, root: '<p data-box="16,16,200,20" style="color: rgb(255, 255, 255)">Heading</p>', state: { foreignScheme: [{ at: 4, old: 'light', now: 'dark' }] } });
    const de = fx.dom.window.document.documentElement; de.setAttribute('data-color-scheme', 'dark'); de.setAttribute('style', 'color-scheme: dark;');
    const r = await run(fx);
    expectTrue(`[2c-new] ${story}: white text on the dark canvas of a dark scheme is a visible subject`, !has(r, /renders nothing visible/), show(r));
  }
}
{
  // a loader hidden by an ancestor's opacity, in a story whose entry allows one visible loader
  const elFor = (sel, inner = '') => { const m = /^\[data-slot="([^"]+)"\]/.exec(sel); if (m) return `<div data-slot="${m[1]}" data-box="16,60,64,64" style="background-color: rgb(25, 118, 210)">${inner}</div>`; if (sel.startsWith('.')) return `<div class="${sel.slice(1)}" data-box="16,60,64,64" style="background-color: rgb(25, 118, 210)"></div>`; return null; };
  const hit = need(Object.entries(BUSY_AT_REST).map(([k, e]) => [k, e.setups?.['host-storybook']]).find(([k, x]) => x && Object.keys(x.busy ?? {}).length === 1 && Object.values(x.busy)[0] === 1 && JSON.stringify(x.busy) === JSON.stringify(x.tool ?? x.busy) && elFor(Object.keys(x.busy)[0]) && !PINS[k]?.['host-storybook']), 'a BUSY_AT_REST story with exactly one data-slot or class indicator in host-storybook and no pin there');
  if (hit) {
    const [story, x] = hit; const sel = Object.keys(x.busy)[0];
    const shown = await run(page({ story, setup: 'host-storybook', root: DARK_TEXT + elFor(sel) }));
    expectTrue(`guard: ${story} with its one ${sel} visible matches its entry`, !has(shown, /busy/), show(shown));
    const hidden = await run(page({ story, setup: 'host-storybook', root: `${DARK_TEXT}<div data-box="16,60,64,64" style="opacity: 0">${elFor(sel)}</div>` }));
    expectTrue(`[2c-24] ${story} with that ${sel} hidden by an ancestor's opacity: the entry is not matched (nothing visible to exempt)`, has(hidden, /^busy-at-rest entry not matched: .* visible, the entry expects/), show(hidden));
  }
}
{
  const crash = '<div data-box="16,16,300,80" style="background-color: rgb(250, 230, 230)"><p data-box="20,20,100,20" style="color: rgb(20, 20, 20)">Error info:</p></div>';
  const r = await run(page({ story: 'xyz-errorboundary--normal-children', root: crash, capture: { tags: ['dev', 'test', 'expects-error'] } }));
  expectTrue('[2c-24] the ErrorBoundary fallback in a story only named "errorboundary" is a story error, whatever its tags', has(r, /ErrorBoundary fallback shown/), show(r));
  const ok = await run(page({ story: 'vanguard-rcerrorboundary--rc-error-boundary', root: crash, capture: { tags: ['dev', 'test', 'expects-error'] } }));
  expectTrue('guard: the reviewed EXPECTS_ERROR story shows its fallback without a problem', !has(ok, /ErrorBoundary|expects-error/), show(ok));
}

// ── part 2c finding 33: the shim matches declarations, whole selector lists, and the start of the bundle ────────────────
{
  const src = Array.from({ length: 10 }, (_, i) => `.r${i}{color:red}`).join('\n');
  const blue = await shimRun(src, `${src.replaceAll('red', 'blue')}\n.app{margin:0}`);
  expectTrue('[2c-33] ten rules with the same selectors but every declaration changed are not the stock sheet', blue.shim === null, JSON.stringify(blue));
  const pairs = Array.from({ length: 10 }, (_, i) => `.a${i}, .b${i}{color:red}`).join('\n');
  const half = await shimRun(pairs, `${Array.from({ length: 10 }, (_, i) => `.a${i}{color:red}`).join('\n')}\n.app{margin:0}`);
  expectTrue('[2c-33] a two-selector source rule matched by one selector only is not counted', half.shim === null, JSON.stringify(half));
  const prefixed = await shimRun(src, `.x{color:green}\n${src}\n.app{margin:0}`);
  expectTrue('[2c-33] stock rules after a conflicting prefix rule are not moved in front of it (cascade order)', prefixed.shim === null, JSON.stringify(prefixed));
  const media = '@media (min-width: 600px){.m{color:red}}';
  const mediaChanged = await shimRun(`${src}\n${media}`, `${src}\n@media (min-width: 600px){.m{color:blue}}\n.app{margin:0}`);
  expectTrue('guard: an @media rule whose nested declaration changed is not matched (10 of 11 matched, 90 % still met)', mediaChanged.shim?.matched === 10 && mediaChanged.shim?.moved === 10, JSON.stringify(mediaChanged));
}

finish('vanguard-probe');
