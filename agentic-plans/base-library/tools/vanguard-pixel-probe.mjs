// Vanguard probe for pixel-sweep.mjs (BL 02 §4): applies the five Vanguard setups in a static Storybook build and
// asserts, per capture, that the setup really holds, that the story paints a visible subject, and that busy states and
// pins are exactly the reviewed ones. Capture lists come from vanguard-captures.mjs; the reviewed data (busy at rest,
// blank at rest, pins) from vanguard-at-rest.data.mjs, which this probe imports itself: an exemption is valid only
// when that table holds it, whatever a capture list carries (review m0-part2b finding 14).
//
// Setup fields it reads from capture.probe: { stock: 'on'|'off', host: null|'direct-channel', look: 'classic'|
// 'designLanguage'|'default', scheme: 'light'|'dark' }.
//
// The static-build shim. Under the dev server every stylesheet is a <style data-vite-dev-id="…">; in a static build
// the preview's sheets are bundled into one <link> (assets/iframe-*.css), theming.css first. Everything in Vanguard
// that finds the stock sheet by that attribute is then a silent no-op: the Host theme toolbar (applyHostTheme), the
// stories' withoutStorybookTheme() (217 story files on 2b683654), and stories that look the sheet up and throw when it
// is missing (_ShadcnCards, _ShadcnDialogSurfaces, _TopTasks, …). So, in every setup, the probe moves the rules of
// .storybook/theming.css out of the bundled sheet into <style data-vite-dev-id="<root>/.storybook/theming.css">
// inserted right before that <link> (same cascade position: the rules were the start of the bundle). The rules are
// matched rule by rule against the source parsed by the same browser (selectors, @font-face family/weight/style,
// @media condition), in cascade order (matchShimRules: each bundle rule must match source rules after the last one
// matched, within a window of 40); the shim is refused (problem) when fewer than 90 % of the source rules were
// actually matched. (Until 2026-12-16 the furthest matched index counted, so skipped source rules counted as moved:
// review finding 14.) It runs when the bundled sheet has loaded and at the latest when Storybook constructs its preview
// (window.__STORYBOOK_PREVIEW__ is assigned), i.e. before any story module, beforeEach or decorator runs; the
// assertion checks that order.
//
// The setups on top of the shim:
//   - storybook (stock 'on', host null): nothing more; the stock sheet applies as in `storybook dev`.
//   - hostless (stock 'off', host null): the owner gets media="not all", as the Host theme toolbar switches it off.
//   - directChannelShipped (stock 'off', host 'direct-channel'): the capture URL carries globals=hostTheme:direct-channel
//     and the preview's own applyHostTheme switches the stock owner off and injects .storybook/rc-themes/direct-channel.css
//     (the bundled copy). The probe only asserts the result.
//   - look: body[data-design-language] (absent = classic, "" = designLanguage, "default" = default), set when <body>
//     appears; scheme: html[data-color-scheme] and inline color-scheme, as the preview decorator does.
//
// The theme that wins the cascade is verified, not inferred from which sheets are on (finding 14: a story's own
// host-theme runner switched the stock sheet back on under Direct Channel and passed). readTheme compares, for every
// custom property declared on a top-level :root rule of the stock owner and of the host sheet(s) (declarations without
// var()) and not declared with the same value by any other applying sheet (a story's own copy of a theme), the value
// computed on :root with each sheet's value: `host` when every token the two sheets declare
// differently resolves to the host's value (`mixed` when some do not), and with no host sheet on, `stock` when stock
// tokens reach :root and `none` when none does (a story may override some with its own CSS: its content, in pixels). Expected: storybook →
// stock, directChannelShipped → host, hostless → none (each unless a reviewed pin says otherwise).
//
// Pins are reviewed data, not whatever wrote the attribute. A MutationObserver separates the probe's own writes (taken
// with takeRecords() around each write) from writes by the story or the preview. vanguard-at-rest.data.mjs PINS holds,
// per story and setup, the final state the story pins (look attribute, scheme, stock sheet disabled, stock switched
// back on under a host theme, host sheets in a hostless setup, its own --p100), frozen from both control passes of
// 2b683654 (equal) and cross-checked with the story sources. A deviation from the setup is accepted only when it is
// exactly the reviewed pin for that story and setup AND a foreign write was seen; a reviewed pin that does not happen
// is a problem too (the story changed: re-review). Until 2026-12-16 any foreign write excused any final value, and the
// preview's own scheme write (applyStoryColorScheme, on every story) counted as one.
//
// Visible subject (finding 8): at shot time something of the story must paint inside the shot (readSubject):
// visible text whose colour differs from the background behind it, an element with a visible box whose background,
// border, shadow or background image differs from what is behind it, an SVG shape with a fill or stroke that differs,
// a loaded image with a pixel that differs from what is behind it, a painted canvas, a video or an iframe; each visible (checkVisibility: display, visibility, opacity
// of it and its ancestors), at least 1 px each way and 2 px² after clipping by its overflow ancestors (a hairline
// counts, a 1×1 screen-reader box does not), and intersecting the shot
// (the document's scroll area). Searched in #storybook-root and in portals (children of <body> outside it). Hidden
// text, a role, a sized transparent leaf or a closed portal do not count (they did until 2026-12-16: 615 solid-white
// valid captures per control pass). A story that is blank on purpose in a setup is listed in BLANK_AT_REST with its
// cause and reason, per story and setup. The list is accepted only once a person has reviewed it
// (BLANK_AT_REST_REVIEW.reviewed = { by, at }); until then, and for any capture not listed, a blank capture is invalid
// ("story renders nothing visible …", pixel-sweep class renders-nothing, naming the listed cause when there is one), so
// the first control freezes them as invalid with their image. A listed capture that paints is invalid too (the entry is
// stale: re-review). pixel-sweep's own single-colour check (--blank-control) is separate and also needs the review.
//
// Busy at rest (finding 14): the probe counts the visible elements of every busy kind (ALL_BUSY: pixel-sweep's
// DEFAULT_BUSY, the Vanguard Skeleton without noAnimation, Loader, SmallLoader, ListLoader, ImgLoader, the ImgWithLoader
// placeholder, MUI skeleton and indeterminate progress; a determinate progressbar is content) with pixel-sweep's own
// visibility rule, and compares them with BUSY_AT_REST for the story and setup, exactly: more is "busy indicator
// visible" (class busy), fewer is a stale entry. A story not in the table must show none. The capture's allowBusy and
// busySelectors must be exactly what the table and the shared rule give (until 2026-12-16 a story-id name match —
// "spending" matched "pending" — switched every busy check off for 805 captures).
//
// Declared viewport (finding 8, a capture defect): a story that sets the Storybook viewport global (globals.viewport,
// sized by parameters.viewport.options) is laid out for that size by its author, but a bare iframe.html never applies it
// (the manager resizes the frame); at 1280×800 such stories hid their subject (InsightsPhoneRows' phone layout). The
// probe reads the story's effective viewport global at run time and requires the page to have that size; the capture
// list takes it from VIEWPORTS (measured, per story).
//
// External images (finding 8, a capture defect): with --block-external every request to another host fails, so a story
// that shows a photo from picsum.photos, via.placeholder.com or unsplash painted nothing where the photo goes (avatar
// stacks, ImgWithLoader, the blurred button background: blank in some setups on 2b683654). The probe answers every
// external request of resource type `image` with STUB_IMAGE, a fixed 64×64 grey checker PNG, before pixel-sweep's
// block applies (a later Playwright route runs first; everything else falls back to the block). Nothing leaves the
// machine; the request is still listed as external. External scripts (Google Maps) stay blocked.
//
// Held animations: the Skeleton shimmer (react-spring, JS-driven) is held at its first frame by a stylesheet; see
// holdCss below. Other JS-driven animations are not held; the tool's settle loop makes them "never settles".
//
// assert is a pure reading (it writes nothing into the page) and returns the same identity when called again on the
// same page, so pixel-sweep can read it again after the settled pair of shots and require it unchanged.
//
// Options (--probe-opt key=value): vanguardRoot (default: cwd) → <root>/.storybook/theming.css; themingCss=<file>
// overrides it. Point it at the file of the commit the static build was made from.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { ALL_BUSY, BLANK_AT_REST, BLANK_AT_REST_REVIEW, BUSY_AT_REST, BUSY_SELECTORS, DEFAULT_VIEWPORT, PINS, VIEWPORTS } from './vanguard-at-rest.data.mjs';

export const SHIM_MIN_SHARE = 0.9;
export const SHIM_WINDOW = 40;

/**
 * The shim's rule matcher, in cascade order. bundle and source are arrays of rule keys (one array of keys per rule).
 * From the first bundle rule that matches near the start of the source, every bundle rule must match source rules that
 * come after the last source rule matched (within `windowSize`); the run ends at the first bundle rule that does not.
 * Returns { start, take: bundle indices to move, matched: distinct source rules matched, consumed: last + 1 }.
 * Runs in Node (self-test) and in the page (its source is passed to the init script).
 */
export function matchShimRules(bundle, source, windowSize) {
  const index = new Map();
  source.forEach((ks, j) => ks.forEach((k) => { if (!index.has(k)) index.set(k, []); index.get(k).push(j); }));
  let last = -1, start = -1; const take = []; const matched = new Set();
  for (let i = 0; i < bundle.length; i++) {
    const js = []; let ok = bundle[i].length > 0;
    for (const k of bundle[i]) {
      const cand = index.get(k); const j = cand && cand.find((x) => x > last && x <= last + windowSize);
      if (j === undefined) { ok = false; break; }
      js.push(j);
    }
    if (start < 0) { if (!ok) continue; start = i; }
    else if (!ok) break;
    take.push(i); for (const j of js) matched.add(j); last = Math.max(last, ...js);
  }
  return { start, take, matched: matched.size, consumed: last + 1 };
}

export async function setup({ options }) {
  const root = path.resolve(options.vanguardRoot ?? process.cwd());
  const themingFile = path.resolve(options.themingCss ?? path.join(root, '.storybook/theming.css'));
  const themingCss = fs.existsSync(themingFile) ? fs.readFileSync(themingFile, 'utf8') : null;
  // the dev server's id is the absolute path of the file; stories match it with endsWith('/.storybook/theming.css')
  return { themingFile, themingCss, devId: themingFile };
}

function vanguardInit(cfg) {
  const W = window;
  const st = (W.__pxv = {
    shim: null, shimNote: null, shimAt: null, shimVia: null, previewAt: null, firstContentAt: null,
    lookWrites: 0, foreignLook: [], foreignScheme: [], lookApplied: null, ownerMedia: [],
  });
  const html = () => document.documentElement;
  const now = () => performance.now();
  // eslint-disable-next-line no-eval
  const matchShimRules = (0, eval)(`(${cfg.matchSrc})`);

  // ── foreign writes to the look and the scheme ──
  let lookObs = null, schemeObs = null;
  const drain = (obs, into, attr) => { if (!obs) return; for (const r of obs.takeRecords()) into.push({ at: now(), old: r.oldValue, now: r.target.getAttribute(attr) }); };
  const watch = (target, attr, into) => {
    const o = new MutationObserver((recs) => { for (const r of recs) into.push({ at: now(), old: r.oldValue, now: r.target.getAttribute(attr) }); });
    o.observe(target, { attributes: true, attributeFilter: [attr], attributeOldValue: true }); return o;
  };
  const own = (obs, into, attr, write) => { drain(obs, into, attr); write(); if (obs) obs.takeRecords(); };

  let schemeApplied = false;
  const applyScheme = () => {
    if (schemeApplied || !html()) return;
    html().setAttribute('data-color-scheme', cfg.scheme); html().style.colorScheme = cfg.scheme; schemeApplied = true;
    schemeObs = watch(html(), 'data-color-scheme', st.foreignScheme);
  };
  const applyLook = () => {
    if (st.lookApplied !== null || !document.body) return;
    lookObs = watch(document.body, 'data-design-language', st.foreignLook);
    own(lookObs, st.foreignLook, 'data-design-language', () => {
      if (cfg.look === 'classic') document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', cfg.look === 'default' ? 'default' : '');
    });
    st.lookApplied = now();
  };
  W.__pxvDrain = () => { drain(lookObs, st.foreignLook, 'data-design-language'); drain(schemeObs, st.foreignScheme, 'data-color-scheme'); };

  // ── the theming.css shim ──
  const splitSel = (s) => { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d--; if (ch === ',' && d === 0) { out.push(cur.trim()); cur = ''; } else cur += ch; } out.push(cur.trim()); return out; };
  const keys = (r) => {
    if (typeof r.selectorText === 'string') return splitSel(r.selectorText).map((s) => `s:${s}`);
    if (r.type === 5) return [`f:${r.style.getPropertyValue('font-family')}|${r.style.getPropertyValue('font-weight')}|${r.style.getPropertyValue('font-style')}`];
    if (typeof r.conditionText === 'string') return [`m:${r.conditionText}`];
    return [`o:${r.cssText.slice(0, 80)}`];
  };
  let T = null;
  const parse = () => { const s = new CSSStyleSheet(); s.replaceSync(cfg.themingCss); T = Array.from(s.cssRules).map(keys); };
  // url(...) in a moved rule must keep resolving against the bundle's URL, not the document's
  const absUrls = (text, base) => text.replace(/url\((['"]?)([^'")]+)\1\)/g, (m, q, u) => (/^(data:|[a-z]+:|\/|#)/i.test(u) ? m : `url(${q}${new URL(u, base).href}${q})`));
  const tryShim = (via) => {
    if (st.shim || !cfg.themingCss) return;
    if (!T) parse();
    for (const sheet of Array.from(document.styleSheets)) {
      if (!(sheet.ownerNode instanceof HTMLLinkElement)) continue;
      let rules; try { rules = sheet.cssRules; } catch { continue; }
      if (!rules || !rules.length) continue;
      const m = matchShimRules(Array.from(rules).map(keys), T, cfg.window);
      if (m.start >= 0 && m.matched >= cfg.minShare * T.length) {
        const text = m.take.map((i) => absUrls(rules[i].cssText, sheet.href)).join('\n');
        const owner = document.createElement('style');
        owner.setAttribute('data-vite-dev-id', cfg.devId);
        owner.setAttribute('data-pixel-sweep-shim', '');
        owner.textContent = text;
        sheet.ownerNode.before(owner);
        for (let k = m.take.length - 1; k >= 0; k--) sheet.deleteRule(m.take[k]);
        if (cfg.stock === 'off' && !cfg.host) owner.setAttribute('media', 'not all');
        // every later write of the owner's media (the preview's Host theme toolbar, or a story's own host-theme runner)
        new MutationObserver((recs) => { for (const r of recs) st.ownerMedia.push({ at: now(), old: r.oldValue, now: owner.getAttribute('media') }); })
          .observe(owner, { attributes: true, attributeFilter: ['media'], attributeOldValue: true });
        st.shim = { moved: m.take.length, matched: m.matched, startRule: m.start, sourceRules: T.length, consumed: m.consumed, bundle: new URL(sheet.href).pathname, movedRulesInOwner: owner.sheet ? owner.sheet.cssRules.length : -1 };
        st.shimAt = now(); st.shimVia = via;
        return;
      }
      if (m.start >= 0) st.shimNote = `partial match in ${new URL(sheet.href).pathname}: ${m.matched} of ${T.length} source rules matched in order`;
    }
  };
  // at the latest when Storybook builds its preview: every story module, beforeEach and decorator runs after that,
  // and the bundled sheet has loaded by then (module scripts wait for script-blocking style sheets)
  let preview;
  try {
    Object.defineProperty(W, '__STORYBOOK_PREVIEW__', {
      configurable: true, enumerable: true, get: () => preview,
      set: (v) => { if (st.previewAt === null) { st.previewAt = now(); tryShim('preview'); } preview = v; },
    });
  } catch { st.shimNote = 'could not watch __STORYBOOK_PREVIEW__'; }

  const watchRoot = () => {
    const root = document.getElementById('storybook-root');
    if (root && st.firstContentAt === null && root.childElementCount > 0) st.firstContentAt = now();
  };
  // JS-driven animations held at a defined frame (CSS animation:none and the clock do not stop them):
  //   Skeleton shimmer: a react-spring loop moving [data-slot=skeleton-shimmer] from translate(-100%,0) to
  //   translate(30%,0) (src/core/Skeleton/Skeleton.tsx); held at its first frame.
  const holdCss = '[data-slot="skeleton-shimmer"]{transform:translate(-100%,0)!important}';
  const addHold = () => {
    if (document.getElementById('__pxv_hold') || !document.documentElement) return;
    const h = document.createElement('style'); h.id = '__pxv_hold'; h.textContent = holdCss; (document.head || document.documentElement).append(h);
  };
  const tick = () => { applyScheme(); tryShim('load'); applyLook(); watchRoot(); addHold(); };
  new MutationObserver((muts) => {
    for (const m of muts) for (const n of m.addedNodes) {
      if (n.nodeName === 'LINK' && /stylesheet/i.test(n.rel || '')) n.addEventListener('load', tick);
    }
    tick();
  }).observe(document, { childList: true, subtree: true });
  document.addEventListener('readystatechange', tick);
  window.addEventListener('load', tick);
}

/** A fixed 64×64 PNG, two greys in 8 px squares: what an external image becomes in a capture. */
export const STUB_IMAGE = (() => {
  const w = 64, h = 64; const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const v = ((x >> 3) + (y >> 3)) & 1 ? 0x80 : 0xc0; raw.fill(v, y * (w * 3 + 1) + 1 + x * 3, y * (w * 3 + 1) + 4 + x * 3); } }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
})();
const LOCAL = ['127.0.0.1', 'localhost', 'pixel-sweep.test'];
/** An image request to another origin than the page's own (the served build: pixel-sweep.test, 127.0.0.1, …). */
const externalImage = (req) => {
  if (req.resourceType() !== 'image') return false;
  let own = null; try { own = new URL(req.frame().url()).origin; } catch { own = null; }
  const origin = new URL(req.url()).origin;
  return !!own && own !== 'null' && origin !== own && !LOCAL.includes(new URL(req.url()).hostname);
};

export async function context({ context, capture, state }) {
  const p = capture.probe ?? {};
  await context.route((u) => /^https?:$/.test(u.protocol) && !LOCAL.includes(u.hostname), (route) => (externalImage(route.request()) ? route.fulfill({ status: 200, contentType: 'image/png', body: STUB_IMAGE }) : route.fallback()));
  await context.addInitScript(vanguardInit, {
    stock: p.stock ?? 'on', host: p.host ?? null, look: p.look ?? 'classic', scheme: p.scheme ?? 'light',
    themingCss: state.themingCss, devId: state.devId, matchSrc: matchShimRules.toString(), window: SHIM_WINDOW, minShare: SHIM_MIN_SHARE,
  });
}

/**
 * In the page: is a subject of the story painted inside the shot? Returns { visible, kinds, detail }. Self-contained
 * (serialised by Playwright); see the header for the rule.
 */
export function readSubject() {
  const de = document.documentElement, body = document.body;
  const root = document.getElementById('storybook-root');
  const portals = body ? [...body.children].filter((e) => e !== root && e.id !== 'storybook-docs' && !['SCRIPT', 'STYLE', 'LINK', 'TEMPLATE', 'NOSCRIPT'].includes(e.tagName) && !String(e.className || '').split(/\s+/).some((n) => n.startsWith('sb-'))) : [];
  const scopes = [root, ...portals].filter(Boolean);
  const shot = { w: Math.max(de.scrollWidth, window.innerWidth || 0), h: Math.max(de.scrollHeight, window.innerHeight || 0) };
  const sx = window.scrollX || 0, sy = window.scrollY || 0;
  const cs = (el) => getComputedStyle(el);
  // colours as [r, g, b, a] (a in 0..1); through a canvas when there is one (oklch, color(), color-mix), else rgb()/rgba()
  let ctx = null;
  try { const c = document.createElement('canvas'); c.width = 1; c.height = 1; ctx = c.getContext && c.getContext('2d', { willReadFrequently: true }); } catch { ctx = null; }
  const cache = new Map();
  const rgba = (s) => {
    if (!s || s === 'transparent' || s === 'none') return [0, 0, 0, 0];
    if (cache.has(s)) return cache.get(s);
    let out = null;
    const m = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(s);
    if (m) out = [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : m[4].endsWith('%') ? Number(m[4].slice(0, -1)) / 100 : Number(m[4])];
    else if (ctx) {
      ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = 'rgba(1, 2, 3, 0.5)'; ctx.fillStyle = s;
      if (ctx.fillStyle !== 'rgba(1, 2, 3, 0.5)') { ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; out = [d[0], d[1], d[2], d[3] / 255]; }
    }
    cache.set(s, out); return out; // null: a colour this reader cannot resolve
  };
  const over = (top, under) => { const a = top[3]; return [0, 1, 2].map((i) => Math.round(top[i] * a + under[i] * (1 - a))).concat(1); };
  const differs = (a, b) => a[0] !== b[0] || a[1] !== b[1] || a[2] !== b[2];
  // the colour behind an element: its ancestors' backgrounds composited over the white canvas (html, body included)
  const behindCache = new Map();
  const bgOf = (el) => {
    if (!el) return [255, 255, 255, 1];
    if (behindCache.has(el)) return behindCache.get(el);
    const under = bgOf(el.parentElement);
    const c = rgba(cs(el).backgroundColor);
    const out = c === null ? null : under === null ? null : c[3] === 0 ? under : over(c, under);
    behindCache.set(el, out); return out;
  };
  const shown = (el) => {
    if (typeof el.checkVisibility === 'function') return el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const s = cs(e); if (s.display === 'none' || Number(s.opacity) === 0) return false; }
    return cs(el).visibility !== 'hidden';
  };
  // big enough to paint: at least 1 px each way and 2 px in area (a 1 px rule or divider counts; a 1×1 screen-reader box
  // does not)
  const paintable = (w, h) => w >= 1 && h >= 1 && w * h >= 2;
  // the part of a page-coordinate box that is not clipped away by overflow ancestors and lies inside the shot
  const visibleArea = (b, el) => {
    let x0 = b.left + sx, y0 = b.top + sy, x1 = b.right + sx, y1 = b.bottom + sy;
    for (let e = el.parentElement; e && e !== de && e !== body; e = e.parentElement) {
      const s = cs(e);
      if ((s.overflowX && s.overflowX !== 'visible') || (s.overflowY && s.overflowY !== 'visible') || (s.overflow && s.overflow !== 'visible' && s.overflow !== '')) {
        const p = e.getBoundingClientRect();
        x0 = Math.max(x0, p.left + sx); y0 = Math.max(y0, p.top + sy); x1 = Math.min(x1, p.right + sx); y1 = Math.min(y1, p.bottom + sy);
      }
      if (s.position === 'fixed') break;
    }
    x0 = Math.max(x0, 0); y0 = Math.max(y0, 0); x1 = Math.min(x1, shot.w); y1 = Math.min(y1, shot.h);
    return paintable(x1 - x0, y1 - y0);
  };
  const inShot = (el) => { const b = el.getBoundingClientRect(); return paintable(b.width, b.height) && visibleArea(b, el); };
  // an image counts when some of its pixels differ from what is behind it (read through a 16×16 canvas); an image the
  // page may not read (cross-origin) counts as painted
  const imagePaints = (img, behind) => {
    try {
      const n = 16; const c = document.createElement('canvas'); c.width = n; c.height = n;
      const x = c.getContext && c.getContext('2d', { willReadFrequently: true }); if (!x) return true;
      x.drawImage(img, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] === 0) continue; if (behind === null || differs(over([d[i], d[i + 1], d[i + 2], d[i + 3] / 255], behind), behind)) return true; }
      return false;
    } catch { return true; }
  };
  const kinds = new Set(); const count = { elements: 0, hidden: 0, outside: 0, sameColour: 0, unresolvedColour: 0 };
  const sample = [];
  const note = (k, el) => { if (!kinds.has(k)) { kinds.add(k); if (sample.length < 6) sample.push(`${k}: ${el.tagName.toLowerCase()}${el.getAttribute('data-slot') ? `[data-slot=${el.getAttribute('data-slot')}]` : ''}`); } };
  const SHAPES = 'path, rect, circle, ellipse, line, polyline, polygon, text, use, image';
  const paintsAgainst = (paint, behind) => { const c = rgba(paint); if (c === null || behind === null) { count.unresolvedColour++; return true; } if (c[3] === 0) return false; return differs(over(c, behind), behind); };
  const textFill = (s) => (s.webkitTextFillColor && s.webkitTextFillColor !== s.color ? s.webkitTextFillColor : s.color);
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const textPaints = (s, el) => paintsAgainst(textFill(s), bgOf(el)) || (s.textShadow && s.textShadow !== 'none');
  for (const scope of scopes) {
    for (const el of scope.querySelectorAll('*')) {
      count.elements++;
      if (!shown(el)) { count.hidden++; continue; }
      const tag = el.tagName.toLowerCase(); const s = cs(el); const svg = el.namespaceURI === SVG_NS;
      // text: an own non-empty text node (HTML; SVG text paints with fill, below), painted in a colour that differs
      // from the background behind it, or with a text shadow
      if (!kinds.has('text') && !svg) {
        for (const n of el.childNodes) {
          if (n.nodeType !== 3 || !n.textContent.trim()) continue;
          if (Number.parseFloat(s.fontSize) === 0) break;
          const range = document.createRange(); range.selectNodeContents(n);
          const rects = [...range.getClientRects()].filter((r) => paintable(r.width, r.height));
          if (!rects.some((r) => visibleArea(r, n))) { count.outside++; break; }
          if (textPaints(s, el)) note('text', el); else count.sameColour++;
          break;
        }
      }
      if (!inShot(el)) continue;
      // the value or placeholder of a form control, and generated content (::before, ::after: icon glyphs, bullets)
      if (!kinds.has('text')) {
        const value = (tag === 'input' && !['hidden', 'checkbox', 'radio', 'range', 'color', 'file', 'image', 'button', 'submit', 'reset'].includes(el.type)) || tag === 'textarea' ? el.value : tag === 'select' ? el.selectedOptions?.[0]?.textContent : '';
        if (value && value.trim() && textPaints(s, el)) note('text', el);
        else if (!value && (tag === 'input' || tag === 'textarea') && el.placeholder && el.placeholder.trim()) { const ps = getComputedStyle(el, '::placeholder'); if (textPaints(ps, el)) note('text', el); }
      }
      if (!kinds.has('text') || !kinds.has('box')) {
        for (const pseudo of ['::before', '::after']) {
          const ps = getComputedStyle(el, pseudo);
          if (!ps.content || ps.content === 'none' || ps.content === 'normal' || ps.display === 'none' || ps.visibility === 'hidden' || Number(ps.opacity) === 0) continue;
          if (/^["'].*\S.*["']$/.test(ps.content) && textPaints(ps, el)) { note('text', el); break; }
          if ((ps.backgroundImage && ps.backgroundImage !== 'none') || paintsAgainst(ps.backgroundColor, bgOf(el)) || (ps.boxShadow && ps.boxShadow !== 'none')) { if (Number.parseFloat(ps.width) >= 2 && Number.parseFloat(ps.height) >= 2) { note('box', el); break; } }
        }
      }
      const behind = bgOf(el.parentElement);
      if (tag === 'img') { if (el.complete && el.naturalWidth > 0 && imagePaints(el, behind)) note('image', el); continue; }
      if (tag === 'canvas') {
        try { const blank = document.createElement('canvas'); blank.width = el.width; blank.height = el.height; if (el.width > 0 && el.height > 0 && el.toDataURL() !== blank.toDataURL()) note('canvas', el); } catch { note('canvas', el); }
        continue;
      }
      if (tag === 'video' || tag === 'iframe') { note(tag, el); continue; }
      if (tag === 'svg') {
        if (kinds.has('svg')) continue;
        for (const shape of el.querySelectorAll(SHAPES)) {
          if (!shown(shape)) continue;
          const sb = shape.getBoundingClientRect(); if (!(sb.width > 0 || sb.height > 0)) continue;
          const ss = cs(shape);
          if ((ss.fill && ss.fill !== 'none' && (/^url\(/.test(ss.fill) || paintsAgainst(ss.fill, behind)))
            || (ss.stroke && ss.stroke !== 'none' && Number.parseFloat(ss.strokeWidth || '1') > 0 && (/^url\(/.test(ss.stroke) || paintsAgainst(ss.stroke, behind)))) { note('svg', el); break; }
        }
        continue;
      }
      // a box that paints: background colour, background image, a border side or a shadow that differs from behind
      if (kinds.has('box') || svg) continue;
      if (s.backgroundImage && s.backgroundImage !== 'none') { note('box', el); continue; }
      if (paintsAgainst(s.backgroundColor, behind)) { note('box', el); continue; }
      const own = bgOf(el);
      const border = ['Top', 'Right', 'Bottom', 'Left'].some((side) => Number.parseFloat(s[`border${side}Width`]) > 0 && !['none', 'hidden'].includes(s[`border${side}Style`]) && paintsAgainst(s[`border${side}Color`], own ?? behind));
      if (border) { note('box', el); continue; }
      if (s.boxShadow && s.boxShadow !== 'none') { note('box', el); continue; }
      if (s.outlineStyle && s.outlineStyle !== 'none' && Number.parseFloat(s.outlineWidth) > 0 && paintsAgainst(s.outlineColor, behind)) note('box', el);
    }
  }
  return { visible: kinds.size > 0, kinds: [...kinds].sort(), detail: { ...count, portals: portals.length, shot: [shot.w, shot.h], sample } };
}

/** In the page: which theme wins the cascade on :root (see the header). */
function readTheme() {
  const owner = document.querySelector('style[data-pixel-sweep-shim]');
  const hostEls = Array.from(document.querySelectorAll('style[data-rc-host-theme]')).filter((s) => s.sheet && !s.sheet.disabled && (!s.media || matchMedia(s.media).matches));
  const decls = (sheet) => {
    const m = new Map();
    try { for (const rule of sheet?.cssRules ?? []) if (rule.selectorText === ':root') for (let i = 0; i < rule.style.length; i++) { const p = rule.style[i]; const v = rule.style.getPropertyValue(p).trim(); if (p.startsWith('--') && !v.includes('var(')) m.set(p, v); } } catch { /* unreadable */ }
    return m;
  };
  const S = decls(owner?.sheet); const H = new Map(); for (const h of hostEls) for (const [k, v] of decls(h.sheet)) H.set(k, v);
  // every other sheet that applies (the story's own CSS, a theme copy it injects): a token it declares with the stock
  // value cannot be told apart, so it is not counted for the stock sheet
  const O = new Map();
  for (const sh of Array.from(document.styleSheets)) {
    if (sh.ownerNode === owner || hostEls.includes(sh.ownerNode) || sh.disabled || (sh.media?.mediaText && !matchMedia(sh.media.mediaText).matches)) continue;
    for (const [k, v] of decls(sh)) { if (!O.has(k)) O.set(k, new Set()); O.get(k).add(v); }
  }
  const root = getComputedStyle(document.documentElement);
  let discriminating = 0, host = 0, stock = 0, other = 0, stockOnly = 0, stockOnlyApplied = 0, ambiguous = 0;
  for (const [t, sv] of S) {
    const c = root.getPropertyValue(t).trim(); const hv = H.get(t);
    if (O.get(t)?.has(sv)) { ambiguous++; continue; }
    if (hv !== undefined && hv !== sv) { discriminating++; if (c === hv) host++; else if (c === sv) stock++; else other++; }
    else if (hv === undefined) { stockOnly++; if (c === sv) stockOnlyApplied++; }
  }
  let winner;
  if (H.size && discriminating) winner = host === discriminating ? 'host' : stock === discriminating ? 'stock' : 'mixed';
  else if (H.size) winner = 'host';
  // no host sheet: the stock sheet is the only theme sheet; a story overriding some tokens with its own CSS is content
  else winner = stockOnlyApplied === 0 ? 'none' : 'stock';
  return { winner, stockTokens: S.size, hostTokens: H.size, discriminating, host, stock, other, stockOnly, stockOnlyApplied, ambiguous };
}

/** In the page: visible elements per busy selector, by pixel-sweep's own rule (readPage). */
function readBusy(selectors) {
  const visible = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) !== 0; };
  const out = {};
  for (const s of selectors) { const n = [...document.querySelectorAll(s)].filter(visible).length; if (n) out[s] = n; }
  return out;
}

const LOOK_ATTR = { classic: null, designLanguage: '', default: 'default' };
const sameJson = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const showLook = (v) => (v === null ? 'absent (classic)' : JSON.stringify(v));

/** The reviewed entries for a capture (story and setup asked). */
export const reviewedFor = (capture) => ({
  busy: BUSY_AT_REST[capture.story]?.setups?.[capture.setup] ?? null,
  blank: BLANK_AT_REST[capture.story]?.setups?.includes(capture.setup) ? BLANK_AT_REST[capture.story] : null,
  blankAccepted: !!(BLANK_AT_REST_REVIEW?.reviewed?.by && BLANK_AT_REST_REVIEW?.reviewed?.at),
  pin: PINS[capture.story]?.[capture.setup] ?? null,
});

/**
 * A problem: typed { class, code, text } for pixel-sweep schema 2 (which passes `openRequests` to assert and reads the
 * class), the text alone for the schema-1 tool (which classifies by the wording; the wording keeps its prefixes:
 * "busy indicator visible", "story renders nothing visible", "… ErrorBoundary fallback …").
 */
const P = (cls, code, text) => ({ class: cls, code, text });

export async function assert({ page, capture, state, openRequests }) {
  const p = capture.probe ?? {}; const problems = [];
  const typed = Array.isArray(openRequests);
  const reviewed = reviewedFor(capture);
  const pin = reviewed.pin ?? {};
  if (!state?.themingCss) problems.push(P('tool', 'shim', `setup unavailable: no theming.css at ${state?.themingFile}`));
  const r = await page.evaluate(() => {
    const W = window; W.__pxvDrain?.();
    const crashed = [...document.querySelectorAll("[data-testid='question'], p, span, div")].some((el) => el.childElementCount === 0 && el.textContent?.trim() === 'Error info:');
    const hosts = Array.from(document.querySelectorAll('style[data-rc-host-theme]')).map((s) => ({ id: s.getAttribute('data-rc-host-theme'), rules: s.sheet ? s.sheet.cssRules.length : -1, applies: !!s.sheet && !s.sheet.disabled && (!s.media || matchMedia(s.media).matches) }));
    const owners = Array.from(document.querySelectorAll('style[data-pixel-sweep-shim]'));
    const owner = owners[0];
    let stockP100 = null;
    try { for (const rule of owner?.sheet?.cssRules ?? []) { const v = rule.style?.getPropertyValue('--p100')?.trim(); if (rule.selectorText === ':root' && v) { stockP100 = v; break; } } } catch { /* unreadable */ }
    const ownerState = owner ? { media: owner.getAttribute('media'), disabled: !!owner.sheet?.disabled, rules: owner.sheet ? owner.sheet.cssRules.length : -1 } : null;
    const pxv = W.__pxv ?? null;
    // the viewport the story declares (Storybook viewport global and its options), if any
    let declared = null;
    try {
      const P = W.__STORYBOOK_PREVIEW__; const ctx = P?.storyStoreValue?.getStoryContext?.(P.currentRender.story);
      const g = ctx?.globals?.viewport; const value = typeof g === 'string' ? g : g?.value ?? null;
      const st = value ? ctx?.parameters?.viewport?.options?.[value]?.styles : null;
      if (value) { const w = Number.parseInt(st?.width, 10), h = Number.parseInt(st?.height, 10); declared = { value, width: g?.isRotated ? h : w, height: g?.isRotated ? w : h }; }
    } catch { declared = null; }
    return {
      declared, inner: [W.innerWidth, W.innerHeight],
      pxv: pxv && { shim: pxv.shim, shimNote: pxv.shimNote, shimAt: pxv.shimAt, shimVia: pxv.shimVia, previewAt: pxv.previewAt, firstContentAt: pxv.firstContentAt, lookApplied: pxv.lookApplied, foreignLook: pxv.foreignLook, foreignScheme: pxv.foreignScheme, ownerMedia: pxv.ownerMedia },
      errorDisplay: document.body.classList.contains('sb-show-errordisplay'),
      owners: owners.length, ownerState, stockP100, hosts, crashed,
      p100: getComputedStyle(document.documentElement).getPropertyValue('--p100').trim(),
      look: document.body.getAttribute('data-design-language'), scheme: document.documentElement.getAttribute('data-color-scheme'),
    };
  });
  const subject = await page.evaluate(readSubject);
  const theme = await page.evaluate(readTheme);
  const busy = await page.evaluate(readBusy, ALL_BUSY);
  const pins = [];
  let wantWinner = null;
  if (!r.pxv) problems.push(P('tool', 'setup', 'probe init script did not run'));
  else {
    // the shim
    if (!r.pxv.shim) problems.push(P('tool', 'shim', `stock sheet (.storybook/theming.css) not identified in the built stylesheets${r.pxv.shimNote ? ` (${r.pxv.shimNote})` : ''}`));
    else {
      if (r.owners !== 1) problems.push(P('tool', 'shim', `${r.owners} shim owners`));
      if (!(r.pxv.shim.matched >= SHIM_MIN_SHARE * r.pxv.shim.sourceRules)) problems.push(P('tool', 'shim', `shim matched ${r.pxv.shim.matched} of ${r.pxv.shim.sourceRules} source rules in cascade order (at least ${SHIM_MIN_SHARE * 100} % required)`));
      if (r.pxv.previewAt === null) problems.push(P('tool', 'shim', 'Storybook preview construction not observed'));
      else if (r.pxv.shimAt > r.pxv.previewAt) problems.push(P('tool', 'shim', 'theming.css owner created only after Storybook built its preview'));
      if (r.pxv.firstContentAt !== null && r.pxv.shimAt > r.pxv.firstContentAt) problems.push(P('tool', 'shim', 'theming.css owner created only after the story started rendering'));
      if (r.ownerState && r.ownerState.rules !== r.pxv.shim.moved) problems.push(P('tool', 'shim', `shim owner has ${r.ownerState.rules} rules, ${r.pxv.shim.moved} moved`));
    }
    const o = r.ownerState;
    const ownerApplies = !!o && o.media !== 'not all' && !o.disabled;
    const hostIds = r.hosts.map((h) => h.id);
    if (p.stock === 'off' && !p.host) {
      wantWinner = 'none';
      if (!o || o.media !== 'not all') problems.push(P('tool', 'setup', 'hostless: the stock sheet owner is not switched off'));
      if (r.hosts.length) {
        if (sameJson(pin.hosts, hostIds)) { pins.push(`host sheet set by the story: ${hostIds.join(',')}`); wantWinner = 'host'; }
        else problems.push(P('tool', 'setup', `hostless: host sheet ${hostIds.join(',')} present, not the reviewed pin of this story (PINS: ${JSON.stringify(pin.hosts ?? null)})`));
      } else if (pin.hosts) problems.push(P('tool', 'pin-not-observed', `reviewed pin not observed: host sheet ${pin.hosts.join(',')} (the story changed: re-review vanguard-at-rest.data.mjs PINS)`));
      // the stock sheet's own value must not reach :root; another value comes from CSS the story adds itself
      if (r.p100 && r.p100 === r.stockP100 && !r.hosts.length) problems.push(P('tool', 'setup', `hostless: the stock --p100 still reaches :root (${r.p100})`));
      else if (r.p100 && !r.hosts.length) {
        if (pin.p100 === r.p100) pins.push(`--p100 set by the story's own CSS: ${r.p100}`);
        else problems.push(P('tool', 'setup', `hostless: --p100 is ${r.p100} on :root, not the reviewed pin of this story (PINS: ${JSON.stringify(pin.p100 ?? null)})`));
      } else if (pin.p100 && r.p100 !== pin.p100) problems.push(P('tool', 'pin-not-observed', `reviewed pin not observed: --p100 ${pin.p100}, found ${JSON.stringify(r.p100)} (re-review PINS)`));
    } else if (p.stock !== 'off' && !p.host) {
      wantWinner = 'stock';
      if (r.hosts.length) problems.push(P('tool', 'setup', `unexpected host sheet ${hostIds.join(',')}`));
      if (o && o.disabled && o.media !== 'not all') {
        if (pin.stockDisabled) { pins.push('stock sheet disabled by the story'); wantWinner = 'none'; }
        else problems.push(P('tool', 'setup', 'storybook: the stock sheet is disabled, and disabling it is not a reviewed pin of this story (PINS)'));
      } else if (pin.stockDisabled) problems.push(P('tool', 'pin-not-observed', 'reviewed pin not observed: stock sheet disabled by the story (re-review PINS)'));
      else if (!ownerApplies) problems.push(P('tool', 'setup', 'storybook: the stock sheet owner does not apply'));
      else if (!r.p100) problems.push(P('tool', 'setup', 'storybook: the stock token --p100 does not reach :root'));
    } else if (r.errorDisplay) {
      // the story threw before the preview's decorator ran, so the Host theme global could not be applied: that is the
      // story error (reported by the tool as a failure indicator, class story-error), not a setup that failed
      pins.push('host theme not applied: the story errored before the preview decorator ran');
    } else {
      wantWinner = 'host';
      const h = r.hosts.find((x) => x.id === p.host);
      if (!h || h.rules <= 0 || !h.applies) problems.push(P('tool', 'setup', `host sheet ${p.host} not applied (hostTheme global not honoured)`));
      if (r.hosts.length !== 1) problems.push(P('tool', 'setup', `host sheets present: ${hostIds.join(',') || 'none'}`));
      if (!o || o.media !== 'not all') {
        // switched off by the preview and then on again by the story (a host-theme runner restoring a value it saved
        // before the preview ran): accepted only as the reviewed pin; never switched off: the setup failed
        const switchedOff = (r.pxv.ownerMedia ?? []).some((m) => m.now === 'not all');
        if (!switchedOff) problems.push(P('tool', 'setup', `${p.host}: the stock sheet owner was not switched off by the preview`));
        else if (pin.stockOnInHost) pins.push(`stock sheet switched back on by the story (media ${o?.media === null ? 'removed' : JSON.stringify(o?.media)})`);
        else problems.push(P('tool', 'setup', `${p.host}: the stock sheet was switched back on, and that is not a reviewed pin of this story (PINS)`));
      } else if (pin.stockOnInHost) problems.push(P('tool', 'pin-not-observed', 'reviewed pin not observed: stock sheet switched back on by the story (re-review PINS)'));
    }
    // the theme that wins the cascade
    if (wantWinner && theme.winner !== wantWinner) problems.push(P('tool', 'theme-cascade', `theme cascade: ${theme.winner} wins on :root (${theme.host} host, ${theme.stock} stock, ${theme.other} other of ${theme.discriminating} tokens the sheets set differently; ${theme.stockOnlyApplied} of ${theme.stockOnly} stock-only tokens applied), expected ${wantWinner}`));
    // look and scheme: as the setup asks, or exactly the reviewed pin, written by the story (a foreign write was seen)
    const wantLook = LOOK_ATTR[p.look ?? 'classic'];
    if (r.pxv.lookApplied === null) problems.push(P('tool', 'setup', 'look not applied (no <body> seen)'));
    if (r.look !== wantLook) {
      if ('look' in pin && pin.look === r.look && r.pxv.foreignLook.length) pins.push(`look set by the story: ${r.look === null ? 'classic' : JSON.stringify(r.look)}`);
      else problems.push(P('tool', 'look', `look: body[data-design-language] is ${showLook(r.look)}, expected ${showLook(wantLook)}${'look' in pin ? `; the reviewed pin is ${showLook(pin.look)}` : ', and the story has no reviewed look pin (PINS)'}${r.pxv.foreignLook.length ? '' : '; nothing but the probe wrote it'}`));
    } else if ('look' in pin) problems.push(P('tool', 'pin-not-observed', `reviewed pin not observed: look ${showLook(pin.look)}, found ${showLook(r.look)} (re-review PINS)`));
    const wantScheme = p.scheme ?? 'light';
    if (r.scheme !== wantScheme) {
      if (pin.scheme === r.scheme && r.pxv.foreignScheme.length) pins.push(`scheme set by the story: ${r.scheme}`);
      else problems.push(P('tool', 'scheme', `scheme: html[data-color-scheme] is ${r.scheme}, expected ${wantScheme}${pin.scheme ? `; the reviewed pin is ${pin.scheme}` : ', and the story has no reviewed scheme pin (PINS)'}`));
    } else if (pin.scheme) problems.push(P('tool', 'pin-not-observed', `reviewed pin not observed: scheme ${pin.scheme}, found ${r.scheme} (re-review PINS)`));
  }
  // the viewport the story declares, honoured by the capture, and the capture list's viewport from VIEWPORTS
  const wantVp = VIEWPORTS[capture.story] ?? DEFAULT_VIEWPORT; const gotVp = capture.viewport ?? DEFAULT_VIEWPORT;
  if (gotVp.width !== wantVp.width || gotVp.height !== wantVp.height) problems.push(P('tool', 'capture-list', `capture list: viewport ${JSON.stringify(capture.viewport ?? null)}, VIEWPORTS gives ${wantVp.width}×${wantVp.height} (vanguard-captures.mjs makes it from vanguard-at-rest.data.mjs)`));
  if (r.declared && (r.declared.width !== r.inner[0] || r.declared.height !== r.inner[1])) problems.push(P('tool', 'viewport', `viewport: the story declares ${JSON.stringify(r.declared.value)} ${r.declared.width}×${r.declared.height}, the page is ${r.inner[0]}×${r.inner[1]} (a VIEWPORTS entry is missing or stale: re-measure)`));
  if (r.crashed && !(capture.tags ?? []).includes('expects-error')) problems.push(P('story-error', 'error-boundary', 'Vanguard ErrorBoundary fallback shown ("Error info:"); tag expects-error if that is the subject'));

  // visible subject at shot time, or a reviewed blank (per story and setup)
  if (!r.errorDisplay) {
    if (!subject.visible && !(reviewed.blank && reviewed.blankAccepted)) problems.push(P('renders-nothing', 'no-visible-subject', `story renders nothing visible: no text, box, SVG, image or canvas of the story paints inside the shot (${subject.detail.elements} elements, ${subject.detail.hidden} hidden, ${subject.detail.outside} text outside the shot, ${subject.detail.sameColour} text in the background colour); ${reviewed.blank ? `listed in vanguard-at-rest.data.mjs BLANK_AT_REST as ${reviewed.blank.cause}, not accepted until a person has reviewed the list (BLANK_AT_REST_REVIEW.reviewed)` : 'a story blank on purpose in this setup needs a reviewed entry in vanguard-at-rest.data.mjs BLANK_AT_REST'}`));
    if (subject.visible && reviewed.blank) problems.push(P('tool', 'blank-entry-stale', `reviewed blank entry not matched: the story paints ${subject.kinds.join(', ')} in this setup (BLANK_AT_REST is stale: re-review)`));
  }

  // busy at rest: exactly the reviewed entry, or nothing
  const allowed = reviewed.busy?.busy ?? {};
  const wantAllow = Object.keys(allowed).length ? true : undefined;
  if (capture.allowBusy !== wantAllow) problems.push(P('tool', 'capture-list', `capture list: allowBusy ${JSON.stringify(capture.allowBusy)}, the busy-at-rest table gives ${JSON.stringify(wantAllow)} (vanguard-captures.mjs makes it from vanguard-at-rest.data.mjs)`));
  if (!sameJson(capture.busySelectors, BUSY_SELECTORS)) problems.push(P('tool', 'capture-list', 'capture list: busySelectors differ from the shared rule (vanguard-at-rest.data.mjs BUSY_SELECTORS)'));
  for (const sel of [...new Set([...Object.keys(busy), ...Object.keys(allowed)])].sort()) {
    const seen = busy[sel] ?? 0, ok = allowed[sel] ?? 0;
    if (seen > ok) problems.push(P('busy', 'busy-at-rest', reviewed.busy ? `busy indicator visible: ${sel} ×${seen}, the busy-at-rest entry allows ×${ok}` : `busy indicator visible: ${sel} ×${seen} (not a reviewed busy-at-rest story of vanguard-at-rest.data.mjs)`));
    else if (seen < ok) problems.push(P('tool', 'busy-entry-stale', `busy-at-rest entry not matched: ${sel} ×${seen} visible, the entry expects ×${ok} (the loading state changed or ended; re-measure)`));
  }

  const shim = r.pxv?.shim ?? null;
  return {
    problems: typed ? problems : problems.map((x) => x.text),
    identity: {
      shim: shim && { moved: shim.moved, matched: shim.matched, sourceRules: shim.sourceRules, consumed: shim.consumed },
      owner: r.ownerState, hosts: r.hosts, p100: r.p100, look: r.look, scheme: r.scheme, pins, theme: theme.winner, viewport: r.declared,
      subject: subject.kinds, blank: reviewed.blank ? (reviewed.blankAccepted ? 'listed, reviewed' : 'listed, review pending') : null,
      ...(Object.keys(busy).length || reviewed.busy ? { busy } : {}),
    },
    // not compared across sides (timings, counts), kept in pass.json for inspection
    diagnostics: r.pxv && { bundle: shim?.bundle ?? null, shimVia: r.pxv.shimVia, shimAt: r.pxv.shimAt, previewAt: r.pxv.previewAt, firstContentAt: r.pxv.firstContentAt, foreignLook: r.pxv.foreignLook.length, foreignScheme: r.pxv.foreignScheme.length, theme, subject: subject.detail },
  };
}

export default { setup, context, assert };
