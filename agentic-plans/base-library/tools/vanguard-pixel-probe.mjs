// Vanguard probe for pixel-sweep.mjs (BL 02 §4): applies the five Vanguard setups in a static Storybook build and
// asserts, per capture, that the setup really holds. Capture lists come from vanguard-captures.mjs.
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
// @media condition); the shim is refused (problem) when less than 90 % of the source rules are found in order.
// It runs when the bundled sheet has loaded and at the latest when Storybook constructs its preview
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
// Pins are detected at run time, not guessed from source: a MutationObserver separates the probe's own writes
// (taken with takeRecords() around each write) from writes by the story or the preview. When the final look or
// scheme differs from the setup's and something other than the probe wrote it, the story pinned it: the value is
// recorded (identity, must be equal on both sides) instead of failing. A difference without a foreign write is a
// problem (the setup did not hold). The same for the stock sheet: a story that disabled it itself
// (withoutStorybookTheme) is recorded, not failed.
//
// Held animations: the Skeleton shimmer (react-spring, JS-driven) is held at its first frame by a stylesheet; see
// holdCss below. Other JS-driven animations are not held; the tool's settle loop makes them "never settles".
//
// Options (--probe-opt key=value): vanguardRoot (default: cwd) → <root>/.storybook/theming.css; themingCss=<file>
// overrides it. Point it at the file of the commit the static build was made from.
import fs from 'node:fs';
import path from 'node:path';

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
  let T = null, index = null;
  const parse = () => {
    const s = new CSSStyleSheet(); s.replaceSync(cfg.themingCss);
    T = Array.from(s.cssRules).map(keys); index = new Map();
    T.forEach((ks, j) => ks.forEach((k) => { if (!index.has(k)) index.set(k, []); index.get(k).push(j); }));
  };
  // url(...) in a moved rule must keep resolving against the bundle's URL, not the document's
  const absUrls = (text, base) => text.replace(/url\((['"]?)([^'")]+)\1\)/g, (m, q, u) => (/^(data:|[a-z]+:|\/|#)/i.test(u) ? m : `url(${q}${new URL(u, base).href}${q})`));
  const WINDOW = 40;
  const tryShim = (via) => {
    if (st.shim || !cfg.themingCss) return;
    if (!T) parse();
    for (const sheet of Array.from(document.styleSheets)) {
      if (!(sheet.ownerNode instanceof HTMLLinkElement)) continue;
      let rules; try { rules = sheet.cssRules; } catch { continue; }
      if (!rules || !rules.length) continue;
      let ti = 0, start = -1; const take = [];
      for (let i = 0; i < rules.length; i++) {
        let maxj = -1, ok = true;
        for (const k of keys(rules[i])) {
          const js = index.get(k); const j = js && js.find((x) => x >= ti - 2 && x < ti + WINDOW);
          if (j === undefined) { ok = false; break; } maxj = Math.max(maxj, j);
        }
        if (start < 0) { if (ok && maxj < WINDOW) { start = i; take.push(i); ti = maxj + 1; } continue; }
        if (!ok) break;
        take.push(i); ti = Math.max(ti, maxj + 1);
      }
      if (start >= 0 && ti >= 0.9 * T.length) {
        const text = take.map((i) => absUrls(rules[i].cssText, sheet.href)).join('\n');
        const owner = document.createElement('style');
        owner.setAttribute('data-vite-dev-id', cfg.devId);
        owner.setAttribute('data-pixel-sweep-shim', '');
        owner.textContent = text;
        sheet.ownerNode.before(owner);
        for (let k = take.length - 1; k >= 0; k--) sheet.deleteRule(take[k]);
        if (cfg.stock === 'off' && !cfg.host) owner.setAttribute('media', 'not all');
        // every later write of the owner's media (the preview's Host theme toolbar, or a story's own host-theme runner)
        new MutationObserver((recs) => { for (const m of recs) st.ownerMedia.push({ at: now(), old: m.oldValue, now: owner.getAttribute('media') }); })
          .observe(owner, { attributes: true, attributeFilter: ['media'], attributeOldValue: true });
        st.shim = { moved: take.length, startRule: start, sourceRules: T.length, consumed: ti, bundle: new URL(sheet.href).pathname, movedRulesInOwner: owner.sheet ? owner.sheet.cssRules.length : -1 };
        st.shimAt = now(); st.shimVia = via;
        return;
      }
      if (start >= 0) st.shimNote = `partial match in ${new URL(sheet.href).pathname}: ${ti} of ${T.length} source rules`;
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

export async function context({ context, capture, state }) {
  const p = capture.probe ?? {};
  await context.addInitScript(vanguardInit, {
    stock: p.stock ?? 'on', host: p.host ?? null, look: p.look ?? 'classic', scheme: p.scheme ?? 'light',
    themingCss: state.themingCss, devId: state.devId,
  });
}

const LOOK_ATTR = { classic: null, designLanguage: '', default: 'default' };

export async function assert({ page, capture, state }) {
  const p = capture.probe ?? {}; const problems = [];
  if (!state.themingCss) problems.push(`setup unavailable: no theming.css at ${state.themingFile}`);
  const r = await page.evaluate(() => {
    const W = window; W.__pxvDrain?.();
    const root = document.getElementById('storybook-root');
    // Same rules as rc-webapp's .storybook/story-render-check.ts: content is text, a replaced or role element, a sized
    // leaf element, or an open dialog/drawer anywhere in the document; the ErrorBoundary fallback is a crash.
    const content = !!root && ((root.textContent ?? '').trim().length > 0 ||
      !!root.querySelector('img, svg, canvas, input, textarea, select, button, iframe, video, [role]') ||
      [...root.querySelectorAll('*')].some((el) => { if (el.childElementCount > 0) return false; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; }));
    const portal = !!document.querySelector("[role='dialog'], [role='presentation'], .MuiDrawer-root, .MuiModal-root");
    const crashed = [...document.querySelectorAll("[data-testid='question'], p, span, div")].some((el) => el.childElementCount === 0 && el.textContent?.trim() === 'Error info:');
    const hosts = Array.from(document.querySelectorAll('style[data-rc-host-theme]')).map((s) => ({ id: s.getAttribute('data-rc-host-theme'), rules: s.sheet ? s.sheet.cssRules.length : -1, applies: !!s.sheet && !s.sheet.disabled && (!s.media || matchMedia(s.media).matches) }));
    const owners = Array.from(document.querySelectorAll('style[data-pixel-sweep-shim]'));
    const owner = owners[0];
    let stockP100 = null;
    try { for (const rule of owner?.sheet?.cssRules ?? []) { const v = rule.style?.getPropertyValue('--p100')?.trim(); if (rule.selectorText === ':root' && v) { stockP100 = v; break; } } } catch { /* unreadable */ }
    const ownerState = owner ? { media: owner.getAttribute('media'), disabled: !!owner.sheet?.disabled, rules: owner.sheet ? owner.sheet.cssRules.length : -1 } : null;
    const pxv = W.__pxv ?? null;
    return {
      pxv: pxv && { shim: pxv.shim, shimNote: pxv.shimNote, shimAt: pxv.shimAt, shimVia: pxv.shimVia, previewAt: pxv.previewAt, firstContentAt: pxv.firstContentAt, lookApplied: pxv.lookApplied, foreignLook: pxv.foreignLook, foreignScheme: pxv.foreignScheme, ownerMedia: pxv.ownerMedia },
      errorDisplay: document.body.classList.contains('sb-show-errordisplay'),
      owners: owners.length, ownerState, stockP100, hosts, content: content || portal, crashed,
      p100: getComputedStyle(document.documentElement).getPropertyValue('--p100').trim(),
      phase: W.__STORYBOOK_PREVIEW__?.currentRender?.phase ?? null,
      look: document.body.getAttribute('data-design-language'), scheme: document.documentElement.getAttribute('data-color-scheme'),
    };
  });
  const pins = [];
  if (!r.pxv) problems.push('probe init script did not run');
  else {
    // the shim
    if (!r.pxv.shim) problems.push(`stock sheet (.storybook/theming.css) not identified in the built stylesheets${r.pxv.shimNote ? ` (${r.pxv.shimNote})` : ''}`);
    else {
      if (r.owners !== 1) problems.push(`${r.owners} shim owners`);
      if (r.pxv.previewAt === null) problems.push('Storybook preview construction not observed');
      else if (r.pxv.shimAt > r.pxv.previewAt) problems.push('theming.css owner created only after Storybook built its preview');
      if (r.pxv.firstContentAt !== null && r.pxv.shimAt > r.pxv.firstContentAt) problems.push('theming.css owner created only after the story started rendering');
      if (r.ownerState && r.ownerState.rules !== r.pxv.shim.moved) problems.push(`shim owner has ${r.ownerState.rules} rules, ${r.pxv.shim.moved} moved`);
    }
    const o = r.ownerState;
    const ownerApplies = !!o && o.media !== 'not all' && !o.disabled;
    if (p.stock === 'off' && !p.host) {
      if (!o || o.media !== 'not all') problems.push('hostless: the stock sheet owner is not switched off');
      if (r.hosts.length) pins.push(`host sheet set by the story: ${r.hosts.map((h) => h.id).join(',')}`);
      // the stock sheet's own value must not reach :root; another value comes from a sheet the story added itself
      else if (r.p100 && r.p100 === r.stockP100) problems.push(`hostless: the stock --p100 still reaches :root (${r.p100})`);
      else if (r.p100) pins.push(`--p100 set by the story's own CSS: ${r.p100}`);
    } else if (p.stock !== 'off' && !p.host) {
      if (r.hosts.length) problems.push(`unexpected host sheet ${r.hosts.map((h) => h.id).join(',')}`);
      if (o && o.disabled && o.media !== 'not all') pins.push('stock sheet disabled by the story');
      else if (!ownerApplies) problems.push('storybook: the stock sheet owner does not apply');
      else if (!r.p100) problems.push('storybook: the stock token --p100 does not reach :root');
    } else if (r.errorDisplay) {
      // the story threw before the preview's decorator ran, so the Host theme global could not be applied: that is the
      // story error (reported by the tool as a failure indicator), not a setup that failed
      pins.push(`host theme not applied: the story errored before the preview decorator ran`);
    } else {
      const h = r.hosts.find((x) => x.id === p.host);
      if (!h || h.rules <= 0 || !h.applies) problems.push(`host sheet ${p.host} not applied (hostTheme global not honoured)`);
      if (r.hosts.length !== 1) problems.push(`host sheets present: ${r.hosts.map((x) => x.id).join(',') || 'none'}`);
      if (!o || o.media !== 'not all') {
        // switched off by the preview and then on again by someone else (a story's own host-theme runner restoring a
        // value it saved before the preview ran): the story's doing, recorded; never switched off: the setup failed
        const switchedOff = (r.pxv.ownerMedia ?? []).some((m) => m.now === 'not all');
        if (switchedOff) pins.push(`stock sheet switched back on by the story (media ${o?.media === null ? 'removed' : JSON.stringify(o?.media)})`);
        else problems.push(`${p.host}: the stock sheet owner was not switched off by the preview`);
      }
    }
    // look and scheme: as the setup asks, or pinned by the story (a foreign write was seen)
    const wantLook = LOOK_ATTR[p.look ?? 'classic'];
    if (r.pxv.lookApplied === null) problems.push('look not applied (no <body> seen)');
    if (r.look !== wantLook) {
      if (r.pxv.foreignLook.length) pins.push(`look set by the story: ${r.look === null ? 'classic' : JSON.stringify(r.look)}`);
      else problems.push(`look: body[data-design-language] is ${r.look === null ? 'absent' : JSON.stringify(r.look)}, expected ${wantLook === null ? 'absent' : JSON.stringify(wantLook)}, and nothing but the probe wrote it`);
    }
    const wantScheme = p.scheme ?? 'light';
    if (r.scheme !== wantScheme) {
      if (r.pxv.foreignScheme.length) pins.push(`scheme set by the story: ${r.scheme}`);
      else problems.push(`scheme: html[data-color-scheme] is ${r.scheme}, expected ${wantScheme}`);
    }
  }
  if (r.crashed && !(capture.tags ?? []).includes('expects-error')) problems.push('Vanguard ErrorBoundary fallback shown ("Error info:"); tag expects-error if that is the subject');
  // An empty canvas is recorded, not failed: many stories render nothing on purpose (condition false, empty list, not
  // loading, inactive panel, a drawer closed by its play function). It is part of the identity both sides must share,
  // so a candidate that renders nothing where the control rendered content fails (pixels and identity), and the control's
  // empty stories are listed for review (BL/baseline/pixels-*.json). A render that failed shows as an error instead.
  const empty = !r.content;
  const shim = r.pxv?.shim ?? null;
  return {
    problems,
    identity: {
      shim: shim && { moved: shim.moved, sourceRules: shim.sourceRules, consumed: shim.consumed },
      owner: r.ownerState, hosts: r.hosts, p100: r.p100, look: r.look, scheme: r.scheme, pins, empty,
    },
    // not compared across sides (timings), kept in pass.json for inspection
    diagnostics: r.pxv && { bundle: shim?.bundle ?? null, shimVia: r.pxv.shimVia, shimAt: r.pxv.shimAt, previewAt: r.pxv.previewAt, firstContentAt: r.pxv.firstContentAt, foreignLook: r.pxv.foreignLook.length, foreignScheme: r.pxv.foreignScheme.length },
  };
}

export default { setup, context, assert };
