// Vanguard probe for pixel-sweep.mjs (BL 02 §4): applies the five Vanguard setups in a static Storybook build and
// asserts, per capture, that the setup really holds, that the story paints a visible subject, and that busy states and
// pins are exactly the reviewed ones. Capture lists come from vanguard-captures.mjs; the reviewed data (busy at rest,
// blank at rest, pins) from vanguard-at-rest.data.mjs, which this probe imports itself: an exemption is valid only
// when that table holds it, whatever a capture list carries (review m0-part2b finding 14).
//
// Known limits (what this probe cannot detect on its own):
//   - The reviewed tables are data: a hand edit of vanguard-at-rest.data.mjs changes what is exempt, and the list's
//     reviewedDataSha256 only proves the list and the probe read the same file. Tables change only by regenerating
//     them from a measurement, and a person reviews the diff.
//   - Content over a background image (a photo, a gradient) has no single backdrop colour: its text and boxes count as
//     painted without comparing colours (an image that failed to load still makes its own box count as nothing).
//   - Occlusion: an element that paints but is covered by another opaque element counts as a subject. A capture that
//     is a single colour as a whole is caught by pixel-sweep's own uniform-image check.
//   - Images and canvases are judged on a 64×64 sample: detail smaller than a sample cell can average into the
//     background. A cross-origin image (only the probe's own STUB_IMAGE in a gate run) counts without its pixels.
//   - A background url() counts when resource timing lists it with a 2xx answer; a cross-origin background without
//     Timing-Allow-Origin does not count (fails closed). An iframe counts only with same-origin content.
//   - The dark canvas colour is Chromium's (rgb(18, 18, 18), checked by the browser self-test); another browser build
//     with another value makes white-on-dark text read as unpainted (fails closed).
//   - Evidence edited by hand after a capture (attempt records, PNGs) is pixel-sweep's concern, not the probe's.
//   Stated after the narrow check of 2026-12-16 (reviews/2026-12-16-m0-narrow-a-codex.md, points 23, 24, 33); none
//   of them hides a difference between two sides, because the images are still compared pixel by pixel:
//   - Hostless setups accept a theme winner `unconfirmed` in one case: the stock owner is verified off and every
//     evidence token is also set by other CSS (a story that carries a theme copy of its own leaves no token to
//     judge by). In that case the probe proves that the stock sheet is off, not that no theme value reaches :root.
//   - A data: URL in a background image counts as painted without being decoded (a truncated image paints nothing
//     and still makes its box a subject). Inside an iframe, an image, canvas, video or svg with a box counts without
//     its pixels, so an iframe that holds only a blank canvas is a subject.
//   - The shim matcher compares selector × declaration pairs without their order and without letter case in values
//     (the minifier changes case in colours and keywords): a stock sheet whose rules are reordered, or whose values
//     differ only in case (var(--Brand) for var(--brand), which CSS tells apart), is still moved as the stock sheet.
//
// The setup of a capture is the probe's own table entry for its setup name (vanguard-at-rest.data.mjs SETUPS:
// { stock: 'on'|'off', host: null|'direct-channel', look: 'classic'|'designLanguage'|'default', scheme, globals }); the
// list's copy in capture.probe and capture.globals must agree with it, so a classic setup labelled with another look
// fails (review m0-part2c finding 23). Every capture also carries probe.listScope ('full' only from a whole list: a
// list made with --setups, --filter, --sample or --limit is diagnostic and every capture of it is invalid) and
// probe.reviewedDataSha256 (the data module it was made from; it must be the one the probe imports: finding 15).
//
// The static-build shim. Under the dev server every stylesheet is a <style data-vite-dev-id="…">; in a static build
// the preview's sheets are bundled into one <link> (assets/iframe-*.css), theming.css first. Everything in Vanguard
// that finds the stock sheet by that attribute is then a silent no-op: the Host theme toolbar (applyHostTheme), the
// stories' withoutStorybookTheme() (217 story files on 2b683654), and stories that look the sheet up and throw when it
// is missing (_ShadcnCards, _ShadcnDialogSurfaces, _TopTasks, …). So, in every setup, the probe moves the rules of
// .storybook/theming.css out of the bundled sheet into <style data-vite-dev-id="<root>/.storybook/theming.css">
// inserted right before that <link>. What moves is a prefix of the bundle, from its first rule, whose every
// selector × declaration (property, value, priority; normalised for the minifier's rewrites, every url() as url()) is a
// declaration of the source parsed by the same browser, each source declaration used once; any other rule (@media with
// its nested rules, @font-face with every descriptor) must equal a source rule's whole normalised text (matchShimRules,
// describeRule). Declarations, not whole rules, are compared because the bundler merges rules (equal declarations into
// one selector list, the many :root blocks into one; measured on 2b683654). The moved rules keep their bundle order and
// stay before the rest of the bundle, so the cascade the browser applied is unchanged. A source rule counts as matched
// only when every declaration under every one of its selectors was found; the shim is refused (problem) when fewer
// than 90 % of the source rules are matched, or when the bundle's first rule is not a stock rule. (Until 2026-12-16 the furthest
// index counted (part 2b finding 14); until part 2c finding 33 selectors alone matched, so a sheet with every
// declaration changed counted as the stock sheet.) It runs when the bundled sheet has loaded and at the latest when Storybook constructs its preview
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
// The theme that wins the cascade is verified from positive evidence (readTheme; part 2b finding 14, part 2c finding
// 23). Evidence tokens are the custom properties of top-level :root rules of the stock owner and the host sheet(s)
// (every top-level rule of the sheet that matches <html>, e.g. also the dark-scheme rule a pinned scheme turns on; values
// without var(), no CSS-wide keyword, not registered with @property, not set differently by two matching rules) that no
// other applying sheet and no inline style on <html> also declares. `host`: at least one
// token the two sheets set differently, and every one resolves to the host's value; with no host sheet, `stock`: at
// least one stock-only token and every one resolves to the stock value, `none`: none does. Zero evidence is
// `unconfirmed`, some is `mixed`/`partial-stock`; neither ever matches, except `unconfirmed` in a hostless setup whose
// stock owner is verified off and whose tokens are all set by other CSS too (known limit above). A sheet "applies" when it is enabled and its
// media query matches (media="print" does not). Expected: storybook → stock, directChannelShipped → host, hostless →
// none (each unless a reviewed pin says otherwise).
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
// a loaded image or a canvas with a pixel that differs from what is behind it (a white canvas on white does not
// count), a video with a decoded frame, a same-origin iframe whose document shows text or a painted element, a
// background image that loaded or a gradient that differs (a failed url() does not count); each visible
// (checkVisibility: display, visibility, opacity of it and its ancestors), at least 1 px each way and 2 px² after clipping by its overflow ancestors (a hairline
// counts, a 1×1 screen-reader box does not), and intersecting the shot
// (the document's scroll area). Searched in #storybook-root and in portals (children of <body> outside it). Hidden
// text, a role, a sized transparent leaf or a closed portal do not count (they did until 2026-12-16: 615 solid-white
// valid captures per control pass). "Behind" ends at the canvas, which the browser paints dark (rgb(18, 18, 18)) under
// a dark colour scheme: white text on it is visible (until part 2c it read as white on white). A story that is blank on purpose in a setup is listed in BLANK_AT_REST with its
// cause and reason, per story and setup. The list is accepted only once a person has reviewed it
// (BLANK_AT_REST_REVIEW.reviewed = { by, at }); until then, and for any capture not listed, a blank capture is invalid
// ("story renders nothing visible …", pixel-sweep class renders-nothing, naming the listed cause when there is one), so
// the first control freezes them as invalid with their image. A listed capture that paints is invalid too (the entry is
// stale: re-review). pixel-sweep's own single-colour check (--blank-control) is separate and also needs the review.
//
// Busy at rest (finding 14): the probe counts the visible elements of every busy kind (ALL_BUSY: pixel-sweep's
// DEFAULT_BUSY, the Vanguard Skeleton without noAnimation, Loader, SmallLoader, ListLoader, ImgLoader, the ImgWithLoader
// placeholder, MUI skeleton and indeterminate progress; a determinate progressbar is content) twice: as a person sees
// them (checkVisibility through every ancestor) and as pixel-sweep's own rule counts them (the element's own style:
// a loader hidden by an ancestor's opacity is counted by the tool but not seen), and compares both with BUSY_AT_REST
// for the story and setup, exactly (`busy` and `tool` counts): more is "busy indicator visible" (class busy), fewer is
// a stale entry (part 2c finding 24). A story not in the table must show none. The capture's allowBusy and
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
// Expected errors: the Vanguard ErrorBoundary fallback ("Error info:") is the subject only for the stories reviewed in
// EXPECTS_ERROR (each with its reason); there it must show, anywhere else it is a story error. (Until part 2c finding 24
// a story id matching /error-?boundary/ was exempt.)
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
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ALL_BUSY, BLANK_AT_REST, BLANK_AT_REST_REVIEW, BUSY_AT_REST, BUSY_SELECTORS, DEFAULT_VIEWPORT, EXPECTS_ERROR, PINS, SETUPS, VIEWPORTS } from './vanguard-at-rest.data.mjs';

/** sha256 of the reviewed data module this probe imports; every capture of a list made from it carries the same value. */
export const DATA_SHA256 = createHash('sha256').update(fs.readFileSync(fileURLToPath(new URL('./vanguard-at-rest.data.mjs', import.meta.url)))).digest('hex');
/** The setup a capture asks for, from the probe's own table (SETUPS), never from the capture's free fields. */
export const setupOf = (capture) => SETUPS[capture.setup] ?? null;

export const SHIM_MIN_SHARE = 0.9;

/**
 * The shim's rule matcher. bundle and source are arrays of rules, each an array of items (describeRule): one item per
 * selector × declaration of a style rule (selector, property, value, priority), one item of its whole normalised text
 * for any other rule (@media with its nested rules, @font-face with every descriptor, …). The bundler merges rules (two
 * adjacent rules with equal declarations become one selector list; the stock sheet's many :root blocks become one), so
 * items, not whole rules, are compared. Only a prefix of the bundle is taken, from its first rule: every item of a
 * taken bundle rule must still be available among the source's items (each source item is used once); the prefix ends
 * at the first bundle rule with an item the source does not have. Moving that prefix in front of the <link> keeps the
 * cascade order the browser applied (the moved rules keep their order and stay before the rest of the bundle). A source
 * rule counts as matched only when all its items were used, i.e. every declaration under every one of its selectors.
 * Returns { start (0, or -1 when the first bundle rule is not stock), take, matched, partial, consumed (items) }.
 * Runs in Node (self-test) and in the page (its source is passed to the init script).
 */
export function matchShimRules(bundle, source) {
  const owners = new Map();
  source.forEach((items, j) => items.forEach((k) => { if (!owners.has(k)) owners.set(k, []); owners.get(k).push(j); }));
  const used = new Map(); const take = []; let consumed = 0;
  for (let i = 0; i < bundle.length; i++) {
    const items = bundle[i]; if (!items.length) break;
    const need = new Map(); for (const k of items) need.set(k, (need.get(k) ?? 0) + 1);
    let ok = true; for (const [k, n] of need) if ((owners.get(k)?.length ?? 0) < n) { ok = false; break; }
    if (!ok) break;
    for (const k of items) { const j = owners.get(k).shift(); used.set(j, (used.get(j) ?? 0) + 1); consumed++; }
    take.push(i);
  }
  let matched = 0, partial = 0;
  for (const [j, n] of used) { if (n === source[j].length) matched++; else partial++; }
  return { start: take.length ? 0 : -1, take, matched, partial, consumed };
}

/**
 * A rule's items as the matcher sees them (in the page and in Node), normalised for what the minifier rewrites in a
 * value the browser keeps verbatim (custom properties): leading zeros, quote style, short hex, spaces around
 * punctuation, letter case, and url() (paths are rehashed or inlined as data: URLs, so every url() compares as url()).
 */
export function describeRule(r) {
  // the minifier rewrites values the browser keeps verbatim in custom properties: 0.8 → .8, quotes, short hex, spaces
  // around punctuation, and inlines small files as data: URLs (so every url() is compared as url())
  const norm = (t) => String(t).replace(/url\((['"]?)[^'")]*\1\)/g, 'url()').replace(/'/g, '"')
    .replace(/(^|[^\w.#-])0+\.(\d)/g, '$1.$2').replace(/#([0-9a-f])([0-9a-f])([0-9a-f])(?![0-9a-f])/gi, '#$1$1$2$2$3$3')
    .replace(/\s+/g, ' ').replace(/\s*([,()/:;{}])\s*/g, '$1').toLowerCase().trim();
  const splitSel = (s) => { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d--; if (ch === ',' && d === 0) { out.push(cur.trim()); cur = ''; } else cur += ch; } out.push(cur.trim()); return out; };
  if (typeof r.selectorText === 'string' && r.style && !(r.cssRules && r.cssRules.length)) {
    const decls = []; for (let i = 0; i < r.style.length; i++) { const p = r.style[i]; decls.push(`${p}:${norm(r.style.getPropertyValue(p))}${r.style.getPropertyPriority(p) ? '!' : ''}`); }
    if (!decls.length) decls.push('<empty>');
    return splitSel(r.selectorText).flatMap((sel) => decls.map((d) => `s:${sel}\u0000${d}`));
  }
  return [`x:${norm(r.cssText)}`];
}

/**
 * Probe steps (pixel-sweep `{ "probe": "<name>" }` steps). fontsAtRest, the first step of every Vanguard capture:
 * Chromium rebuilds the page's CSS font faces when a full-page shot changes the device metrics (measured on 2b683654:
 * 0 of 13 FontFace objects survive the first shot, no stylesheet or node changes); a face that only text shown earlier
 * needed (a play function that opened and closed a dialog) comes back "unloaded", so pixel-sweep's readiness read
 * before the shots and after them differed (/fonts) on 110 of 2,975 host-storybook captures, with equal images. The
 * step waits for the story's render to end, takes one full-page shot that is thrown away (the rebuild happens there,
 * before readiness is read), and waits for the fonts the page at rest needs. It changes nothing in the page.
 */
export const steps = {
  async fontsAtRest({ page }) {
    await page.waitForFunction(() => ['finished', 'errored', 'aborted'].includes(window.__STORYBOOK_PREVIEW__?.currentRender?.phase) || document.body?.classList.contains('sb-show-errordisplay'), null, { timeout: 30000 }).catch(() => {});
    await page.screenshot({ fullPage: true, animations: 'disabled', caret: 'hide', scale: 'css' });
    await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))));
  },
};
export const STEPS = [{ probe: 'fontsAtRest' }];

const themingFileOf = (options = {}) => path.resolve(options.themingCss ?? path.join(path.resolve(options.vanguardRoot ?? process.cwd()), '.storybook/theming.css'));

/**
 * The files this probe reads (pixel-sweep "Probe inputs"): the reviewed data module is shared (byte-equal on both
 * sides: the exemptions must be the same); .storybook/theming.css is the side's own (the shim moves that side's stock
 * sheet; from M2 the candidate's may differ). The data module has no imports of its own. No option must be equal on
 * both sides (vanguardRoot and themingCss name each side's checkout).
 */
export function inputs({ options } = {}) {
  return {
    shared: { 'vanguard-at-rest.data.mjs': fileURLToPath(new URL('./vanguard-at-rest.data.mjs', import.meta.url)) },
    own: { 'theming.css': themingFileOf(options) },
    sharedOptions: [],
  };
}

/** Per side: the stock sheet to shim, and the record of stubbed external images per browser context. */
export async function setup({ options }) {
  const themingFile = themingFileOf(options);
  const themingCss = fs.existsSync(themingFile) ? fs.readFileSync(themingFile, 'utf8') : null;
  // the dev server's id is the absolute path of the file; stories match it with endsWith('/.storybook/theming.css')
  return { themingFile, themingCss, devId: themingFile, stubbed: new WeakMap() };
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
  const keys = (0, eval)(`(${cfg.describeSrc})`);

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
      const m = matchShimRules(Array.from(rules).map(keys), T);
      // the stock rules must be the bundle's first rules: moving them in front of the <link> then keeps cascade order
      if (m.start === 0 && m.matched >= cfg.minShare * T.length) {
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
        st.shim = { moved: m.take.length, matched: m.matched, partial: m.partial, startRule: m.start, sourceRules: T.length, consumed: m.consumed, bundle: new URL(sheet.href).pathname, movedRulesInOwner: owner.sheet ? owner.sheet.cssRules.length : -1 };
        st.shimAt = now(); st.shimVia = via;
        return;
      }
      st.shimNote = m.start === 0 ? `the first ${m.take.length} rules of ${new URL(sheet.href).pathname} cover ${m.matched} of ${T.length} source rules completely (${m.partial} in part)` : `the first rule of ${new URL(sheet.href).pathname} is not a stock rule`;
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
  // the setup comes from SETUPS by name; an unknown name applies nothing a capture could mislabel (assert fails it)
  const p = setupOf(capture) ?? { stock: 'on', host: null, look: 'classic', scheme: 'light' };
  // the external image URLs answered with STUB_IMAGE, per browser context, in the side's state (they loaded; the page's
  // resource timing cannot tell them from blocked ones: both are cross-origin entries without a status)
  const stubbed = new Set(); state?.stubbed?.set(context, stubbed);
  await context.route((u) => /^https?:$/.test(u.protocol) && !LOCAL.includes(u.hostname), (route) => {
    if (!externalImage(route.request())) return route.fallback();
    stubbed.add(route.request().url());
    return route.fulfill({ status: 200, contentType: 'image/png', body: STUB_IMAGE });
  });
  await context.addInitScript(vanguardInit, {
    stock: p.stock, host: p.host ?? null, look: p.look, scheme: p.scheme ?? 'light',
    themingCss: state.themingCss, devId: state.devId, matchSrc: matchShimRules.toString(), describeSrc: describeRule.toString(), minShare: SHIM_MIN_SHARE,
  });
}

/**
 * In the page: is a subject of the story painted inside the shot? Returns { visible, kinds, detail }. Self-contained
 * (serialised by Playwright); see the header for the rule.
 */
export function readSubject(stubbed = []) {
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
  // the canvas: the browser paints it in the used colour scheme of the root (Chromium: white, or rgb(18, 18, 18) under
  // color-scheme: dark; a dark scheme pinned by a story made white text on that canvas read as "same colour" before)
  const canvasColour = /\bdark\b/.test(cs(de).colorScheme || '') && !/\blight\b/.test(cs(de).colorScheme || '') ? [18, 18, 18, 1] : [255, 255, 255, 1];
  // the colour behind an element: its ancestors' backgrounds composited over the canvas (html, body included)
  const behindCache = new Map();
  const bgOf = (el) => {
    if (!el) return canvasColour;
    if (behindCache.has(el)) return behindCache.get(el);
    const under = bgOf(el.parentElement);
    // an ancestor with a background image (a photo, a gradient): what is behind its content is not one colour
    const bi = cs(el).backgroundImage; if (bi && bi !== 'none') { behindCache.set(el, null); return null; }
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
  // an image or canvas counts when some of its pixels differ from what is behind it (read through a 64×64 sample); one
  // the page may not read (cross-origin, tainted) counts as painted only when it is an image that loaded
  const pixelsPaint = (src, behind, unreadable) => {
    try {
      const n = 64; const c = document.createElement('canvas'); c.width = n; c.height = n;
      const x = c.getContext && c.getContext('2d', { willReadFrequently: true }); if (!x) return unreadable;
      x.drawImage(src, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] === 0) continue; if (behind === null || differs(over([d[i], d[i + 1], d[i + 2], d[i + 3] / 255], behind), behind)) return true; }
      return false;
    } catch { return unreadable; }
  };
  // a background image paints when it is a gradient with a colour that differs from behind, or a url() whose resource
  // loaded with a 2xx answer (resource timing; data: URLs are inline); a failed or blocked url() paints nothing
  const loaded = new Set([...stubbed, ...performance.getEntriesByType('resource').filter((e) => !(e.responseStatus >= 300 || e.responseStatus === 0 && e.transferSize === 0 && e.decodedBodySize === 0)).map((e) => e.name)]);
  const backgroundPaints = (value, behind) => {
    if (!value || value === 'none') return false;
    for (const m of value.matchAll(/url\((['"]?)([^'")]+)\1\)/g)) { if (/^data:/i.test(m[2]) || loaded.has(new URL(m[2], location.href).href)) return true; }
    if (/gradient\(/.test(value)) for (const m of value.matchAll(/(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\((?:[^()]|\([^()]*\))*\)|#[0-9a-f]{3,8}\b/gi)) if (paintsAgainst(m[0], behind)) return true;
    return false;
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
          if (backgroundPaints(ps.backgroundImage, bgOf(el)) || paintsAgainst(ps.backgroundColor, bgOf(el)) || (ps.boxShadow && ps.boxShadow !== 'none')) { if (Number.parseFloat(ps.width) >= 2 && Number.parseFloat(ps.height) >= 2) { note('box', el); break; } }
        }
      }
      const behind = bgOf(el.parentElement);
      if (tag === 'img') { if (el.complete && el.naturalWidth > 0 && pixelsPaint(el, behind, true)) note('image', el); continue; }
      // a canvas counts by its pixels against what is behind it (a white-filled canvas on white paints nothing)
      if (tag === 'canvas') { if (el.width > 0 && el.height > 0 && pixelsPaint(el, behind, false)) note('canvas', el); continue; }
      // a video counts with a decoded frame; an iframe only when its same-origin document shows text or a painted element
      if (tag === 'video') { if (el.readyState >= 2 && el.videoWidth > 0) note('video', el); continue; }
      if (tag === 'iframe') {
        let doc = null; try { doc = el.contentDocument; } catch { doc = null; }
        const w = doc?.defaultView;
        const paints = !!doc?.body && !!w && ((doc.body.innerText ?? '').trim().length > 0
          || [...doc.body.querySelectorAll('*')].some((e) => { const b = e.getBoundingClientRect(); if (b.width < 1 || b.height < 1) return false; const st = w.getComputedStyle(e); return ['IMG', 'CANVAS', 'VIDEO', 'svg'].includes(e.tagName) || (rgba(st.backgroundColor)?.[3] ?? 1) > 0 || st.backgroundImage !== 'none'; })
          || (rgba(w.getComputedStyle(doc.body).backgroundColor)?.[3] ?? 0) > 0);
        if (paints) note('iframe', el);
        continue;
      }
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
      if (backgroundPaints(s.backgroundImage, behind)) { note('box', el); continue; }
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

/**
 * In the page: which theme wins the cascade on :root, from positive evidence only (see the header). Tokens are the
 * custom properties of top-level :root rules without var(); a token that any other applying sheet or the root's inline
 * style also declares is not evidence for either theme sheet. `host`: at least one token the stock and host sheets set
 * differently, and every such token resolves to the host's value. `stock` / `none` (no host sheet): at least one
 * stock-only token, and every one resolves to the stock value / none does. Anything else is `mixed`, `partial-stock`
 * or `unconfirmed` (no evidence), which never matches an expected winner.
 */
function readTheme() {
  const owner = document.querySelector('style[data-pixel-sweep-shim]');
  const applies = (el) => !!el?.sheet && !el.sheet.disabled && (!el.media || matchMedia(el.media).matches);
  const hostEls = Array.from(document.querySelectorAll('style[data-rc-host-theme]')).filter(applies);
  // tokens registered with @property compute to a normalised value, and a CSS-wide keyword (unset, initial, …) never
  // computes to itself: neither is evidence for any sheet
  const registered = new Set();
  for (const sh of Array.from(document.styleSheets)) { try { for (const rule of sh.cssRules) if (rule.constructor?.name === 'CSSPropertyRule') registered.add(rule.name); } catch { /* unreadable */ } }
  // a sheet's value for each token on <html>: every top-level style rule that matches <html> (`:root`, and rules such as
  // `:root[data-color-scheme="dark"]` a pinned scheme or look turns on); a token two matching rules set differently is
  // decided by specificity, which this reader does not compute, so it is no evidence (left out)
  const de0 = document.documentElement;
  const decls = (sheet) => {
    const m = new Map(), clash = new Set();
    try {
      for (const rule of sheet?.cssRules ?? []) {
        if (typeof rule.selectorText !== 'string') continue;
        let hits = false; try { hits = de0.matches(rule.selectorText); } catch { hits = false; }
        if (!hits) continue;
        for (let i = 0; i < rule.style.length; i++) {
          const p = rule.style[i]; const v = rule.style.getPropertyValue(p).trim();
          if (!p.startsWith('--')) continue;
          if (v.includes('var(') || /^(initial|inherit|unset|revert|revert-layer)$/i.test(v) || registered.has(p)) { clash.add(p); continue; }
          if (m.has(p) && m.get(p) !== v) clash.add(p); else m.set(p, v);
        }
      }
    } catch { /* unreadable */ }
    for (const p of clash) m.delete(p);
    return m;
  };
  const SALL = decls(owner?.sheet);
  const H = new Map(); for (const h of hostEls) for (const [k, v] of decls(h.sheet)) H.set(k, v);
  const O = new Set();
  for (const sh of Array.from(document.styleSheets)) {
    if (sh.ownerNode === owner || hostEls.includes(sh.ownerNode) || sh.disabled || (sh.media?.mediaText && !matchMedia(sh.media.mediaText).matches)) continue;
    for (const k of decls(sh).keys()) O.add(k);
  }
  const de = document.documentElement; for (let i = 0; i < de.style.length; i++) if (de.style[i].startsWith('--')) O.add(de.style[i]);
  const root = getComputedStyle(de);
  let discriminating = 0, host = 0, stock = 0, other = 0, stockOnly = 0, stockOnlyApplied = 0, ambiguous = 0;
  // the stock values are read whether or not the owner applies: a stock value reaching :root with the owner off is a leak
  for (const [t, sv] of SALL) {
    if (O.has(t)) { ambiguous++; continue; }
    const c = root.getPropertyValue(t).trim(); const hv = H.get(t);
    if (hv !== undefined && hv !== sv) { discriminating++; if (c === hv) host++; else if (c === sv) stock++; else other++; }
    else if (hv === undefined) { stockOnly++; if (c === sv) stockOnlyApplied++; }
  }
  let winner;
  if (hostEls.length) winner = !discriminating ? 'unconfirmed' : host === discriminating ? 'host' : stock === discriminating ? 'stock' : 'mixed';
  else if (!stockOnly) winner = 'unconfirmed';
  else winner = stockOnlyApplied === 0 ? 'none' : stockOnlyApplied === stockOnly ? 'stock' : 'partial-stock';
  return { winner, stockTokens: SALL.size, stockApplies: applies(owner), hostTokens: H.size, discriminating, host, stock, other, stockOnly, stockOnlyApplied, ambiguous };
}

/**
 * In the page: per busy selector, the elements a person can see (`seen`: checkVisibility with opacity and visibility
 * of every ancestor, and a box) and the elements pixel-sweep's own rule counts (`tool`: a box and the element's own
 * display, visibility and opacity). Both are compared with the table: the probe never accepts more than it measured,
 * and the tool's broader count must be exempted explicitly.
 */
function readBusy(selectors) {
  const box = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const toolVisible = (el) => { const cs = getComputedStyle(el); return box(el) && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) !== 0; };
  const seenVisible = (el) => box(el) && (typeof el.checkVisibility === 'function' ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : (() => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || (cs.opacity !== '' && Number(cs.opacity) === 0)) return false; } return true; })());
  const seen = {}, tool = {};
  for (const s of selectors) {
    const all = [...document.querySelectorAll(s)];
    const a = all.filter(seenVisible).length, b = all.filter(toolVisible).length;
    if (a) seen[s] = a; if (b) tool[s] = b;
  }
  return { seen, tool };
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

/** The fields a capture list must carry for a capture, from the tables (vanguard-captures.mjs writes exactly these). */
export const listFieldsFor = (story, setupName) => {
  const su = SETUPS[setupName];
  return {
    probe: { stock: su.stock, host: su.host, look: su.look, scheme: su.scheme, listScope: 'full', reviewedDataSha256: DATA_SHA256 },
    globals: su.globals,
    allowBusy: Object.keys(BUSY_AT_REST[story]?.setups?.[setupName]?.tool ?? {}).length ? true : undefined,
    busySelectors: BUSY_SELECTORS,
    expectsError: !!EXPECTS_ERROR[story],
  };
};

export async function assert({ page, capture, state, openRequests }) {
  const problems = [];
  const typed = Array.isArray(openRequests);
  // the setup is the probe's own table entry for the capture's setup name; the list's copy must agree with it
  const su = setupOf(capture);
  const p = su ?? capture.probe ?? {};
  if (!su) problems.push(P('tool', 'capture-list', `capture list: unknown setup ${JSON.stringify(capture.setup)} (vanguard-at-rest.data.mjs SETUPS)`));
  else {
    const want = listFieldsFor(capture.story, capture.setup);
    for (const k of ['stock', 'host', 'look', 'scheme']) if ((capture.probe ?? {})[k] !== want.probe[k]) problems.push(P('tool', 'capture-list', `capture list: probe.${k} ${JSON.stringify(capture.probe?.[k])}, setup ${capture.setup} is ${JSON.stringify(want.probe[k])} (SETUPS)`));
    if ((capture.globals ?? undefined) !== want.globals) problems.push(P('tool', 'capture-list', `capture list: globals ${JSON.stringify(capture.globals)}, setup ${capture.setup} needs ${JSON.stringify(want.globals)} (SETUPS)`));
    if ((capture.probe ?? {}).listScope !== 'full') problems.push(P('tool', 'capture-list', `capture list: not a full list (${JSON.stringify(capture.probe?.listScope ?? null)}): made with a selection, it is diagnostic only and never a gate`));
    if ((capture.probe ?? {}).reviewedDataSha256 !== DATA_SHA256) problems.push(P('tool', 'capture-list', `capture list: made from reviewed data ${String(capture.probe?.reviewedDataSha256).slice(0, 12)}, the probe imports ${DATA_SHA256.slice(0, 12)} (regenerate the list)`));
    if (!sameJson(capture.steps, STEPS)) problems.push(P('tool', 'capture-list', `capture list: steps ${JSON.stringify(capture.steps ?? null)}, every Vanguard capture has ${JSON.stringify(STEPS)}`));
    if (((capture.tags ?? []).includes('expects-error')) !== want.expectsError) problems.push(P('tool', 'capture-list', `capture list: tag expects-error ${want.expectsError ? 'missing' : 'not reviewed'} (vanguard-at-rest.data.mjs EXPECTS_ERROR)`));
  }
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
    const ownerState = owner ? { media: owner.getAttribute('media'), disabled: !!owner.sheet?.disabled, rules: owner.sheet ? owner.sheet.cssRules.length : -1, applies: !!owner.sheet && !owner.sheet.disabled && (!owner.getAttribute('media') || matchMedia(owner.getAttribute('media')).matches) } : null;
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
  let stubbedNow = []; try { stubbedNow = [...(state?.stubbed?.get(page.context?.()) ?? [])]; } catch { stubbedNow = []; }
  const subject = await page.evaluate(readSubject, stubbedNow);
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
      if (r.pxv.shim.startRule !== 0) problems.push(P('tool', 'shim', `shim: the stock rules start at bundle rule ${r.pxv.shim.startRule}, not 0 (moving them would change cascade order)`));
      if (!(r.pxv.shim.matched >= SHIM_MIN_SHARE * r.pxv.shim.sourceRules)) problems.push(P('tool', 'shim', `shim matched ${r.pxv.shim.matched} of ${r.pxv.shim.sourceRules} source rules completely, by every selector and declaration (at least ${SHIM_MIN_SHARE * 100} % required)`));
      if (r.pxv.previewAt === null) problems.push(P('tool', 'shim', 'Storybook preview construction not observed'));
      else if (r.pxv.shimAt > r.pxv.previewAt) problems.push(P('tool', 'shim', 'theming.css owner created only after Storybook built its preview'));
      if (r.pxv.firstContentAt !== null && r.pxv.shimAt > r.pxv.firstContentAt) problems.push(P('tool', 'shim', 'theming.css owner created only after the story started rendering'));
      if (r.ownerState && r.ownerState.rules !== r.pxv.shim.moved) problems.push(P('tool', 'shim', `shim owner has ${r.ownerState.rules} rules, ${r.pxv.shim.moved} moved`));
    }
    const o = r.ownerState;
    // applies: the sheet is enabled and its media query matches (media="print" does not apply on screen)
    const ownerApplies = !!o && o.applies;
    const hostIds = r.hosts.map((h) => h.id);
    if (p.stock === 'off' && !p.host) {
      wantWinner = 'none';
      if (!o || ownerApplies) problems.push(P('tool', 'setup', 'hostless: the stock sheet owner is not switched off'));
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
      if (o && o.disabled) {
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
      if (!o || ownerApplies || o.media !== 'not all') {
        // switched off by the preview and then on again by the story (a host-theme runner restoring a value it saved
        // before the preview ran): accepted only as the reviewed pin; never switched off: the setup failed
        const switchedOff = (r.pxv.ownerMedia ?? []).some((m) => m.now === 'not all');
        if (!switchedOff) problems.push(P('tool', 'setup', `${p.host}: the stock sheet owner was not switched off by the preview`));
        else if (pin.stockOnInHost && ownerApplies) pins.push(`stock sheet switched back on by the story (media ${o?.media === null ? 'removed' : JSON.stringify(o?.media)})`);
        else if (pin.stockOnInHost) problems.push(P('tool', 'pin-not-observed', `reviewed pin not observed: the stock sheet's media is ${JSON.stringify(o?.media)}, which does not apply (re-review PINS)`));
        else problems.push(P('tool', 'setup', `${p.host}: the stock sheet was switched back on, and that is not a reviewed pin of this story (PINS)`));
      } else if (pin.stockOnInHost) problems.push(P('tool', 'pin-not-observed', 'reviewed pin not observed: stock sheet switched back on by the story (re-review PINS)'));
    }
    // the theme that wins the cascade
    // hostless: a story that injects a whole theme copy of its own leaves no token as evidence; with the stock owner
    // verified off (it does not apply) that is accepted, and nothing else is
    const hostlessCopy = wantWinner === 'none' && theme.winner === 'unconfirmed' && !ownerApplies && theme.ambiguous > 0;
    if (wantWinner && theme.winner !== wantWinner && !hostlessCopy) problems.push(P('tool', 'theme-cascade', `theme cascade: ${theme.winner} on :root (${theme.host} host, ${theme.stock} stock, ${theme.other} other of ${theme.discriminating} tokens the sheets set differently; ${theme.stockOnlyApplied} of ${theme.stockOnly} stock-only tokens applied; ${theme.ambiguous} set by other CSS too), expected ${wantWinner}`));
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
  // the ErrorBoundary fallback is the subject only for the reviewed stories of EXPECTS_ERROR; there it must show
  if (r.crashed && !EXPECTS_ERROR[capture.story]) problems.push(P('story-error', 'error-boundary', 'Vanguard ErrorBoundary fallback shown ("Error info:"); a story whose subject it is needs an entry in vanguard-at-rest.data.mjs EXPECTS_ERROR'));
  if (!r.crashed && EXPECTS_ERROR[capture.story] && !r.errorDisplay) problems.push(P('tool', 'expects-error-stale', 'EXPECTS_ERROR lists this story, but the ErrorBoundary fallback is not shown (re-review)'));

  // visible subject at shot time, or a reviewed blank (per story and setup)
  if (!r.errorDisplay) {
    if (!subject.visible && !(reviewed.blank && reviewed.blankAccepted)) problems.push(P('renders-nothing', 'no-visible-subject', `story renders nothing visible: no text, box, SVG, image or canvas of the story paints inside the shot (${subject.detail.elements} elements, ${subject.detail.hidden} hidden, ${subject.detail.outside} text outside the shot, ${subject.detail.sameColour} text in the background colour); ${reviewed.blank ? `listed in vanguard-at-rest.data.mjs BLANK_AT_REST as ${reviewed.blank.cause}, not accepted until a person has reviewed the list (BLANK_AT_REST_REVIEW.reviewed)` : 'a story blank on purpose in this setup needs a reviewed entry in vanguard-at-rest.data.mjs BLANK_AT_REST'}`));
    if (subject.visible && reviewed.blank) problems.push(P('tool', 'blank-entry-stale', `reviewed blank entry not matched: the story paints ${subject.kinds.join(', ')} in this setup (BLANK_AT_REST is stale: re-review)`));
  }

  // busy at rest: exactly the reviewed entry, or nothing, for both counts (what a person sees, and what pixel-sweep's
  // own rule counts: a loader hidden by an ancestor is not seen, but the tool counts it, so it needs an explicit entry)
  const entry = reviewed.busy ?? {};
  const wantAllow = Object.keys(entry.tool ?? {}).length ? true : undefined;
  if (capture.allowBusy !== wantAllow) problems.push(P('tool', 'capture-list', `capture list: allowBusy ${JSON.stringify(capture.allowBusy)}, the busy-at-rest table gives ${JSON.stringify(wantAllow)} (vanguard-captures.mjs makes it from vanguard-at-rest.data.mjs)`));
  if (!sameJson(capture.busySelectors, BUSY_SELECTORS)) problems.push(P('tool', 'capture-list', 'capture list: busySelectors differ from the shared rule (vanguard-at-rest.data.mjs BUSY_SELECTORS)'));
  for (const [what, got, ok] of [['visible', busy.seen, entry.busy ?? {}], ['counted by pixel-sweep', busy.tool, entry.tool ?? {}]]) {
    for (const sel of [...new Set([...Object.keys(got), ...Object.keys(ok)])].sort()) {
      const n = got[sel] ?? 0, m = ok[sel] ?? 0;
      if (n > m) problems.push(P('busy', 'busy-at-rest', reviewed.busy ? `busy indicator visible: ${sel} ×${n} ${what}, the busy-at-rest entry allows ×${m}` : `busy indicator visible: ${sel} ×${n} ${what} (not a reviewed busy-at-rest story of vanguard-at-rest.data.mjs)`));
      else if (n < m) problems.push(P('tool', 'busy-entry-stale', `busy-at-rest entry not matched: ${sel} ×${n} ${what}, the entry expects ×${m} (the loading state changed or ended; re-measure)`));
    }
  }

  const shim = r.pxv?.shim ?? null;
  return {
    problems: typed ? problems : problems.map((x) => x.text),
    identity: {
      shim: shim && { moved: shim.moved, matched: shim.matched, sourceRules: shim.sourceRules, consumed: shim.consumed, startRule: shim.startRule },
      owner: r.ownerState, hosts: r.hosts, p100: r.p100, look: r.look, scheme: r.scheme, pins, theme: theme.winner, viewport: r.declared,
      subject: subject.kinds, blank: reviewed.blank ? (reviewed.blankAccepted ? 'listed, reviewed' : 'listed, review pending') : null,
      ...(Object.keys(busy.seen).length || Object.keys(busy.tool).length || reviewed.busy ? { busy: busy.seen, busyTool: busy.tool } : {}),
    },
    // not compared across sides (timings, counts), kept in pass.json for inspection
    diagnostics: r.pxv && { bundle: shim?.bundle ?? null, shimVia: r.pxv.shimVia, shimAt: r.pxv.shimAt, previewAt: r.pxv.previewAt, firstContentAt: r.pxv.firstContentAt, foreignLook: r.pxv.foreignLook.length, foreignScheme: r.pxv.foreignScheme.length, theme, subject: subject.detail },
  };
}

export default { inputs, setup, context, steps, assert };
