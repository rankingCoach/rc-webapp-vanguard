#!/usr/bin/env node
// Self-test of vanguard-pixel-probe.mjs and vanguard-captures.mjs (review m0-part2b findings 8 and 14):
//   node agentic-plans/base-library/tools/_selftest/vanguard-probe.selftest.mjs
// No browser, no build, no network. The probe's hooks are called with mock page and context objects; the functions the
// probe runs in the page (page.evaluate, the init script) run in a jsdom document (jsdom 26.1.0, a devDependency of
// this repository) whose layout is given by the fixtures: `data-box="x,y,w,h"` is an element's bounding box (no
// attribute: an empty box), and computed custom properties on :root come from the document's <style> sheets in order.
// The capture-list generator runs as a child process on a small index.json.
//
// Every case marked [F8] or [F14] is a false green of the review that the committed probe let through; each fails on
// the committed files. To show that, run the cases against copies of them:
//   mkdir -p /tmp/vp-head && for f in vanguard-pixel-probe.mjs vanguard-captures.mjs; do
//     git show HEAD:agentic-plans/base-library/tools/$f > /tmp/vp-head/$f; done
//   VG_PROBE=/tmp/vp-head/vanguard-pixel-probe.mjs VG_CAPTURES=/tmp/vp-head/vanguard-captures.mjs \
//     node agentic-plans/base-library/tools/_selftest/vanguard-probe.selftest.mjs
// (cases without a marker are guards that hold on both).
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, expectTrue, finish, REPO, scratch, TOOLS, writeJson } from './lib.mjs';
import { BLANK_AT_REST, BLANK_AT_REST_REVIEW, BUSY_AT_REST, BUSY_SELECTORS, PINS } from '../vanguard-at-rest.data.mjs';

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
  w.matchMedia = (q) => ({ matches: q !== 'not all', media: q });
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
            if (s.getAttribute('media') === 'not all' || s.sheet?.disabled) continue;
            for (const r of s.sheet?.cssRules ?? []) if (r.selectorText === ':root' && r.style.getPropertyValue(name)) v = r.style.getPropertyValue(name).trim();
          }
          return v;
        };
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
const GLOBALS = ['window', 'document', 'getComputedStyle', 'matchMedia', 'MutationObserver', 'HTMLLinkElement', 'CSSStyleSheet', 'Node', 'NodeFilter', 'SVGElement'];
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
const STOCK = ':root{--p100:#f1f9ff;--fn-bg:#ffffff}';
const HOST = ':root{--p100:#ddf0f5;--fn-bg:#fefefe}';
const SETUPS = {
  'hostless-classic': { stock: 'off', host: null, look: 'classic', scheme: 'light' },
  'hostless-default': { stock: 'off', host: null, look: 'default', scheme: 'light' },
  'host-storybook': { stock: 'on', host: null, look: 'classic', scheme: 'light' },
  'host-directChannelShipped': { stock: 'off', host: 'direct-channel', look: 'classic', scheme: 'light' },
};
const lookAttr = { classic: '', designLanguage: 'data-design-language=""', default: 'data-design-language="default"' };
/** A capture page: the story's DOM in #storybook-root, the setup's sheets and attributes, the init state. */
function page({ story = 'button-button--primary', setup = 'hostless-classic', root = '', after = '', head, bodyAttrs, state = {}, capture = {} }) {
  const su = SETUPS[setup];
  const owner = `<style data-pixel-sweep-shim data-vite-dev-id="/r/.storybook/theming.css"${su.stock === 'off' ? ' media="not all"' : ''}>${STOCK}</style>`;
  const host = su.host ? `<style data-rc-host-theme="${su.host}">${HOST}</style>` : '';
  const dom = makeDom(`<div id="storybook-root">${root}</div>${after}`, { head: head ?? owner + host, bodyAttrs: bodyAttrs ?? lookAttr[su.look] });
  dom.window.__pxv = pxv(state);
  dom.window.__STORYBOOK_PREVIEW__ = { currentRender: { id: story, phase: 'finished' } };
  const c = { id: `${story}@${setup}`, story, setup, tags: ['dev', 'test'], probe: su, busySelectors: BUSY_SELECTORS, ...capture };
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
const blankStory = Object.entries(BLANK_AT_REST)[0];
if (blankStory) {
  const [story, entry] = blankStory; const setup = entry.setups.find((s) => SETUPS[s]) ?? null;
  if (setup) {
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
  await probe.context({ context: { addInitScript: async () => {}, route: async (match, handler) => routes.push({ match, handler }) }, capture: { probe: SETUPS['hostless-classic'] }, state: STATE });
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
const busyStory = Object.entries(BUSY_AT_REST).find(([, e]) => { const k = Object.keys(e.setups?.['host-storybook']?.busy ?? {}); return k.length === 1 && k[0].startsWith('[data-slot="skeleton"]') && e.setups['host-storybook'].busy[k[0]] > 1; });
if (busyStory) {
  const [story, entry] = busyStory; const want = entry.setups['host-storybook'].busy;
  const sel = Object.keys(want)[0];
  const skeleton = (n) => Array.from({ length: n }, (_, i) => `<div data-slot="skeleton" data-box="16,${40 + 24 * i},200,20" style="background-color: rgb(230, 230, 230)"></div>`).join('');
  const markup = (n) => (sel.includes('skeleton') ? skeleton(n) : sel.includes('loader') ? Array.from({ length: n }, () => '<div data-slot="loader" data-box="16,40,64,64" style="border: 4px solid rgb(25, 118, 210)"></div>').join('') : '');
  if (markup(1) && Object.keys(want).length === 1) {
    const pin = PINS[story]?.['host-storybook'] ?? {};
    const base = { story, setup: 'host-storybook', bodyAttrs: 'look' in pin ? (pin.look === null ? '' : `data-design-language="${pin.look}"`) : undefined, state: 'look' in pin ? { foreignLook: [{ at: 4 }] } : {}, capture: { allowBusy: true } };
    const ok = await run(page({ ...base, root: DARK_TEXT + markup(want[sel]) }));
    expectTrue(`guard: the busy-at-rest entry of ${story} (${sel} ×${want[sel]}) is accepted exactly`, !has(ok, /busy/), show(ok));
    const more = await run(page({ ...base, root: DARK_TEXT + markup(want[sel] + 1) }));
    expectTrue('[F14] one indicator more than the busy-at-rest entry: busy', has(more, /^busy indicator visible:.*allows/), show(more));
    if (want[sel] > 1) {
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
const lookPinned = Object.entries(PINS).find(([, s]) => s['hostless-classic'] && Object.keys(s['hostless-classic']).join() === 'look');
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
const runner = Object.entries(PINS).find(([, s]) => s['host-directChannelShipped']?.stockOnInHost);
if (runner) {
  const [story] = runner;
  const switched = { ownerMedia: [{ at: 4, old: null, now: 'not all' }, { at: 5, old: 'not all', now: null }] };
  const ownerOn = `<style data-pixel-sweep-shim data-vite-dev-id="/r/.storybook/theming.css">${STOCK}</style>`;
  const hostEl = `<style data-rc-host-theme="direct-channel">${HOST}</style>`;
  const hostWins = await run(page({ story, setup: 'host-directChannelShipped', root: DARK_TEXT, head: ownerOn + hostEl, state: switched }));
  expectTrue(`guard: ${story} under Direct Channel, stock switched back on (its reviewed pin), host sheet wins: valid`, hostWins.problems.length === 0 && hostWins.identity.theme === 'host', show(hostWins) + hostWins.identity.theme);
  const stockWins = await run(page({ story, setup: 'host-directChannelShipped', root: DARK_TEXT, head: hostEl + ownerOn, state: switched }));
  expectTrue('[F14] the same with the stock sheet winning the cascade over the host sheet: theme cascade problem', has(stockWins, /^theme cascade: stock wins/), show(stockWins));
}
{
  // a story that injects its own copy of a theme (values equal to the stock's) in a hostless setup: the stock sheet is off
  const own = `<style data-pixel-sweep-shim data-vite-dev-id="/r/.storybook/theming.css" media="not all">${STOCK}</style><style>:root{--p100:#ddf0f5;--fn-bg:#ffffff}</style>`;
  const p100 = Object.entries(PINS).find(([, s]) => s['hostless-classic']?.p100 === '#ddf0f5' && Object.keys(s['hostless-classic']).every((k) => ['p100', 'look'].includes(k)));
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
  await probe.context({ context: { addInitScript: async (fn, arg) => { init = fn; cfg = arg; }, route: async () => {} }, capture: { probe: SETUPS['host-storybook'] }, state: { ...STATE, themingCss: sourceCss } });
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
  expectTrue('guard: a bundle whose rules leave cascade order (.r5 before .r1) is not counted as the stock sheet in order', reordered.shim === null || reordered.shim.matched < 10, JSON.stringify(reordered));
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
  let bl = null; try { bl = JSON.parse((await import('node:fs')).readFileSync(blank, 'utf8')); } catch { /* missing */ }
  expectTrue('[F8] --blank-control-out writes the reviewed blank ids of the list', !!bl && typeof bl.ids === 'object', 'no blank control file');
}

finish('vanguard-probe');
