// Vanguard probe for pixel-sweep.mjs (BL 02 §4): applies the five Vanguard setups in a static Storybook build and
// asserts, per capture, that the setup really holds. Capture lists come from vanguard-captures.mjs.
//
// Setup fields it reads from capture.probe: { stock: 'on'|'off', host: null|'direct-channel', look: 'classic'|
// 'designLanguage'|'default', scheme: 'light'|'dark', pins: [...] }.
//
// Why the tool applies the setups itself instead of Storybook globals: in a static build the preview's stylesheets
// are bundled, so the toolbar's switch-off of .storybook/theming.css (which looks for a Vite dev <style
// data-vite-dev-id>) finds nothing; and there is no global for hostless or for the look. The probe therefore
//   - stock 'off': removes the rules of .storybook/theming.css from the built stylesheet, matched rule by rule
//     against the source parsed by the same browser (selectors, @font-face family/weight/style, @media condition),
//     before the story renders; refuses (problem) when less than 90 % of the source rules are found in order;
//   - host 'direct-channel': appends <style data-rc-host-theme="direct-channel"> with
//     .storybook/rc-themes/direct-channel.css, as applyHostTheme does in the dev server;
//   - look: sets body[data-design-language] (absent = classic, "" = designLanguage, "default" = default) once, when
//     <body> appears; stories that set it themselves win and are listed as pins;
//   - scheme: html[data-color-scheme] and inline color-scheme, as the preview decorator does.
//
// Options (--probe-opt key=value): vanguardRoot (default: cwd) → <root>/.storybook/theming.css and
// <root>/.storybook/rc-themes/direct-channel.css; themingCss=<file>, directChannelCss=<file> override them.
// Point them at the files of the commit the static build was made from.
import fs from 'node:fs';
import path from 'node:path';

export async function setup({ options }) {
  const root = path.resolve(options.vanguardRoot ?? process.cwd());
  const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null);
  const themingFile = path.resolve(options.themingCss ?? path.join(root, '.storybook/theming.css'));
  const dcFile = path.resolve(options.directChannelCss ?? path.join(root, '.storybook/rc-themes/direct-channel.css'));
  return { themingFile, themingCss: read(themingFile), dcFile, directChannelCss: read(dcFile) };
}

function vanguardInit(cfg) {
  const W = window;
  const st = (W.__pxv = { removed: null, removeNote: null, removedAt: null, firstContentAt: null, hostAt: null, lookApplied: null });
  const html = () => document.documentElement;
  let schemeApplied = false;
  const applyScheme = () => { if (schemeApplied || !html()) return; html().setAttribute('data-color-scheme', cfg.scheme); html().style.colorScheme = cfg.scheme; schemeApplied = true; };
  applyScheme();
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
  const WINDOW = 40;
  const tryRemove = () => {
    if (cfg.stock !== 'off' || st.removed || !cfg.themingCss) return;
    if (!T) parse();
    for (const sheet of Array.from(document.styleSheets)) {
      let rules; try { rules = sheet.cssRules; } catch { continue; }
      let ti = 0, start = -1; const del = [];
      for (let i = 0; i < rules.length; i++) {
        let maxj = -1, ok = true;
        for (const k of keys(rules[i])) {
          const js = index.get(k); const j = js && js.find((x) => x >= ti - 2 && x < ti + WINDOW);
          if (j === undefined) { ok = false; break; } maxj = Math.max(maxj, j);
        }
        if (start < 0) { if (ok && maxj < WINDOW) { start = i; del.push(i); ti = maxj + 1; } continue; }
        if (!ok) break;
        del.push(i); ti = Math.max(ti, maxj + 1);
      }
      if (start >= 0 && ti >= 0.9 * T.length) {
        for (let k = del.length - 1; k >= 0; k--) sheet.deleteRule(del[k]);
        st.removed = { deleted: del.length, sourceRules: T.length, consumed: ti, sheet: sheet.href ? new URL(sheet.href).pathname : (sheet.ownerNode?.tagName ?? 'inline') };
        st.removedAt = performance.now();
        return;
      }
      if (start >= 0) st.removeNote = `partial match in ${sheet.href ?? 'inline'}: ${ti} of ${T.length} source rules`;
    }
  };
  const addHost = () => {
    if (!cfg.host || st.hostAt || !document.head) return;
    const s = document.createElement('style'); s.setAttribute('data-rc-host-theme', cfg.host); s.textContent = cfg.hostCss ?? '';
    document.head.append(s); st.hostAt = performance.now();
  };
  const applyLook = () => {
    if (st.lookApplied !== null || !document.body) return;
    if (cfg.look === 'classic') document.body.removeAttribute('data-design-language');
    else document.body.setAttribute('data-design-language', cfg.look === 'default' ? 'default' : '');
    st.lookApplied = performance.now();
  };
  const watchRoot = () => {
    const root = document.getElementById('storybook-root');
    if (root && st.firstContentAt === null && root.childElementCount > 0) st.firstContentAt = performance.now();
  };
  const tick = () => { applyScheme(); tryRemove(); addHost(); applyLook(); watchRoot(); };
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
    themingCss: p.stock === 'off' ? state.themingCss : null,
    hostCss: p.host === 'direct-channel' ? state.directChannelCss : null,
  });
}

export async function assert({ page, capture, state }) {
  const p = capture.probe ?? {}; const pins = new Set(p.pins ?? []); const problems = [];
  if (p.stock === 'off' && !state.themingCss) problems.push(`setup unavailable: no theming.css at ${state.themingFile}`);
  if (p.host === 'direct-channel' && !state.directChannelCss) problems.push(`setup unavailable: no direct-channel.css at ${state.dcFile}`);
  const r = await page.evaluate(() => {
    const W = window; const root = document.getElementById('storybook-root');
    // Same rules as rc-webapp's .storybook/story-render-check.ts: content is text, a replaced or role element, a sized
    // leaf element, or an open dialog/drawer anywhere in the document; the ErrorBoundary fallback is a crash.
    const content = !!root && ((root.textContent ?? '').trim().length > 0 ||
      !!root.querySelector('img, svg, canvas, input, textarea, select, button, iframe, video, [role]') ||
      [...root.querySelectorAll('*')].some((el) => { if (el.childElementCount > 0) return false; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; }));
    const portal = !!document.querySelector("[role='dialog'], [role='presentation'], .MuiDrawer-root, .MuiModal-root");
    const crashed = [...document.querySelectorAll("[data-testid='question'], p, span, div")].some((el) => el.childElementCount === 0 && el.textContent?.trim() === 'Error info:');
    const hosts = Array.from(document.querySelectorAll('style[data-rc-host-theme]')).map((s) => ({ id: s.getAttribute('data-rc-host-theme'), rules: s.sheet ? s.sheet.cssRules.length : -1 }));
    return {
      pxv: W.__pxv ?? null, hosts, content: content || portal, crashed,
      p100: getComputedStyle(document.documentElement).getPropertyValue('--p100').trim(),
      look: document.body.getAttribute('data-design-language'), scheme: document.documentElement.getAttribute('data-color-scheme'),
    };
  });
  if (!r.pxv) problems.push('probe init script did not run');
  else {
    if (p.stock === 'off') {
      if (!r.pxv.removed) problems.push(`stock sheet (.storybook/theming.css) not identified in the built stylesheets${r.pxv.removeNote ? ` (${r.pxv.removeNote})` : ''}`);
      else if (r.pxv.firstContentAt !== null && r.pxv.removedAt > r.pxv.firstContentAt) problems.push('stock sheet removed only after the story started rendering');
      if (!p.host && r.p100 && !pins.has('stock-sheet')) problems.push(`hostless: --p100 still reaches :root (${r.p100})`);
    } else if (!r.p100 && !pins.has('stock-sheet')) problems.push('storybook: the stock token --p100 does not reach :root');
    if (p.host) {
      const h = r.hosts.find((x) => x.id === p.host);
      if (!h || h.rules <= 0) problems.push(`host sheet ${p.host} not applied`);
      if (r.pxv.firstContentAt !== null && r.pxv.hostAt > r.pxv.firstContentAt) problems.push('host sheet applied only after the story started rendering');
    } else if (r.hosts.length && !pins.has('stock-sheet')) problems.push(`unexpected host sheet ${r.hosts.map((h) => h.id).join(',')}`);
  }
  if (r.crashed && !(capture.tags ?? []).includes('expects-error')) problems.push('Vanguard ErrorBoundary fallback shown ("Error info:"); tag expects-error if that is the subject');
  if (!r.content && !(capture.tags ?? []).includes('renders-nothing')) problems.push('story renders nothing visible (tag renders-nothing if that is the subject)');
  return {
    problems,
    identity: { stock: p.stock === 'off' ? (r.pxv?.removed ?? null) : 'on', hosts: r.hosts, p100: r.p100, look: r.look, scheme: r.scheme },
  };
}

export default { setup, context, assert };
