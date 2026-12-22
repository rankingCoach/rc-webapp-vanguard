#!/usr/bin/env node
/**
 * The layered stylesheet (plan 05 §3 step 4; fast track F1b): reads dist/vanguard.css and writes
 * dist/vanguard.layered.css (exported as `./style.layered.css`), for a host whose own CSS is layered (Tailwind 4).
 * dist/vanguard.css is only read, never written: rankingCoach and WordPress keep its bytes.
 *
 * - The first statement is the layer order (after `@charset`, which by CSS Syntax §3.4 must be the first bytes and is
 *   not a rule): `@layer vanguard.theme, vanguard.defaults, vanguard.preset, vanguard.config, vanguard.components;`
 *   A host places all of them at once by naming `vanguard` in its own order, e.g.
 *   `@layer properties, theme, base, vanguard, components, utilities;`.
 * - Rules already in a `vanguard.*` layer keep it. Every other top-level node goes, in the same order and with its
 *   enclosing `@media` / `@supports` / `@container`, into `@layer vanguard.components`.
 * - `@keyframes` and `@font-face` go into the layer too: CSS Cascade 5 §6.4.3 resolves name collisions of
 *   name-defining at-rules by layer order, so a host's unlayered `@keyframes animate` or `mui-auto-fill` keeps
 *   winning over Vanguard's (which `vanguard.css` loaded later would override). `@property` stays unlayered, in place:
 *   CSS Properties and Values API 1 §3 resolves duplicate registrations by document order and says nothing of
 *   layers, so a layered registration would rely on browser behaviour the spec does not define; its name
 *   (`--ai-bg-angle`) is Vanguard's own.
 * - Rules that reach the host's own markup are not carried over (see `hostReach`): a subject `html`, `body` or `:root`
 *   that sets anything but custom properties (F10: the font on `html`), and a selector with no class, id or attribute
 *   at all (F12: `h3 { margin: 0 }`). Where a Vanguard component relied on such a rule, REANCHORED gives the same
 *   declarations under the component's own anchor, with the same specificity, at the same place; only this sheet
 *   has them.
 *
 * Usage: node scripts/layer-css.mjs [root] [--report <file.json>]   prints the counts; --report writes the lists.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// PostCSS as Vite installs it (a dependency of vite, not of this package).
const postcss = createRequire(createRequire(import.meta.url).resolve('vite'))('postcss');

export const LAYER_STATEMENT =
  '@layer vanguard.theme, vanguard.defaults, vanguard.preset, vanguard.config, vanguard.components;';
export const COMPONENTS_LAYER = 'vanguard.components';

/**
 * Left-out rules that Vanguard itself relied on, with the evidence. Key: the selector in vanguard.css. A key that no
 * longer occurs there fails the build, so this table cannot go stale silently.
 */
export const REANCHORED = {
  // src/core/Drawer/Drawer.module.scss:68 (a global element rule inside a CSS module). Vanguard h3 elements that set
  // no margin of their own: the rich text editor's headings (LexicalTheme `.h3` sets only margin-bottom), the
  // `<h3>` of ModalHeader children (ImplementDetailsModal, opened by ContentPlaceholder), and h3 in Text markup
  // (sanitize-html keeps h3 inside `.rc-text`). `:where(…) h3` keeps the rule's specificity (0,0,1).
  h3: ':where([data-slot=rich-text-editor],[data-slot=modal-header],.rc-text) h3',
  // src/core/VideoPlayer/VideoPlayer.styles.scss:1416 (video.js): the caption offset of the player's own video.
  'video::-webkit-media-text-track-display': ':where(.video-js) video::-webkit-media-text-track-display',
};

/** The selector split into compounds at top-level combinators (descendant, `>`, `+`, `~`). */
export const compounds = (selector) => {
  const out = [];
  let current = '';
  let depth = 0;
  let quote = null;
  for (const c of selector) {
    if (quote) {
      current += c;
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    if (depth === 0 && !quote && /[\s>+~]/.test(c)) {
      if (current.trim()) out.push(current.trim());
      current = '';
      continue;
    }
    current += c;
  }
  if (current.trim()) out.push(current.trim());
  return out;
};

/**
 * Why a selector of a rule with these declarations reaches the host's markup, or null:
 *   'host-root'  its subject (last compound) is `html`, `body` or `:root` (also as an alternative of a leading
 *                `:where()`/`:is()`), and the rule sets anything but custom properties;
 *   'bare'       it has no class, id or attribute anywhere (`h3`, `video::…`, `*`).
 * The same two cases as scripts/agent-surface.mjs `hostReachingRules` (bare elements, `html`), read per subject and
 * per selector instead of from a list of element names, so `body.x`, `:root` and `video::…` are found too.
 */
export const hostReach = (selector, props) => {
  if (rootReach(compounds(selector).at(-1) ?? '') !== 'none') return props.some((p) => !p.startsWith('--')) ? 'host-root' : null;
  if (!/[.#[]/.test(selector)) return 'bare';
  return null;
};

/** The alternatives of a compound's leading `:where(…)` / `:is(…)`, split at its top-level commas; null without one. */
const leadingAlternatives = (compound) => {
  const open = /^:(?:where|is)\(/.exec(compound);
  if (!open) return null;
  const out = [];
  let current = '';
  let depth = 0;
  let quote = null;
  for (let i = open[0].length; i < compound.length; i++) {
    const c = compound[i];
    if (quote) {
      current += c;
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') {
      if (depth === 0) break;
      depth--;
    } else if (c === ',' && depth === 0) {
      out.push(current.trim());
      current = '';
      continue;
    }
    current += c;
  }
  out.push(current.trim());
  return out.filter(Boolean);
};

/**
 * How much of a compound is the host's root: 'all' (`html`, `body`, `:root`, or every alternative of a leading
 * `:where()` / `:is()`), 'some' (one alternative of several, as in `:is(.widget,body)`) or 'none'.
 */
export const rootReach = (compound) => {
  const alternatives = leadingAlternatives(compound);
  if (!alternatives) return /^(?:html|body|:root)(?![\w-])/.test(compound) ? 'all' : 'none';
  const each = alternatives.map((a) => rootReach(compounds(a).at(-1) ?? ''));
  if (each.length && each.every((r) => r === 'all')) return 'all';
  return each.some((r) => r !== 'none') ? 'some' : 'none';
};

const inKeyframes = (node) => {
  for (let p = node.parent; p && p.type !== 'root'; p = p.parent) if (p.type === 'atrule' && /keyframes$/i.test(p.name)) return true;
  return false;
};
const layerOf = (node) => {
  for (let p = node.parent; p && p.type !== 'root'; p = p.parent) if (p.type === 'atrule' && p.name === 'layer') return p.params.trim();
  return null;
};
/** Enclosing at-rules, outermost first, without layers: `@media (…) > @supports (…)`. */
const contextOf = (node) => {
  const chain = [];
  for (let p = node.parent; p && p.type !== 'root'; p = p.parent) {
    if (p.type === 'atrule' && p.name !== 'layer') chain.unshift(`@${p.name} ${p.params.replace(/\s+/g, ' ').trim()}`);
  }
  return chain.join(' > ');
};
const declsOf = (rule) =>
  rule.nodes.filter((n) => n.type === 'decl').map((d) => `${d.prop}:${d.value.replace(/\s+/g, ' ').trim()}${d.important ? '!important' : ''}`);

/**
 * Normalised style rules of a sheet, in order: `{ layer, context, selector, decls }`, one entry per selector of a
 * selector list, keyframe steps excluded. Used to compare the two sheets by rules, not bytes.
 */
export const ruleList = (css) => {
  const rules = [];
  postcss.parse(css).walkRules((rule) => {
    if (inKeyframes(rule)) return;
    for (const selector of rule.selectors) {
      rules.push({ layer: layerOf(rule), context: contextOf(rule), selector: selector.trim(), decls: declsOf(rule).join(';') });
    }
  });
  return rules;
};

/** Vanguard's own anchors: a hashed module class (`name_XX`), an `rc-`/`vg-`/`vanguard-` class, `data-slot`, `data-vg-*`. */
const HASHED = /^[A-Za-z][\w-]*_[\w-]{2}$/;
const PREFIXED = /^(?:rc|vg|vanguard)-/;
const classesOf = (selector) => [...selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]);
export const hasVanguardAnchor = (selector) =>
  /\[data-(?:slot|vg-[\w-]+)\b/.test(selector) || classesOf(selector).some((c) => HASHED.test(c) || PREFIXED.test(c));
/** Third-party prefixes of ported or wrapped libraries (MUI, video.js): not Vanguard's, not everyday words either. */
const THIRD_PARTY = /^(?:Mui|vjs-|video-js$)/;
/**
 * A selector whose only anchor is an everyday class name: it has classes, none of them hashed, Vanguard-prefixed or
 * third-party-prefixed, and no id, `data-slot` or `data-vg-*` (the page switch `data-design-language` and
 * `data-color-scheme` on the host's body/root do not anchor a rule to Vanguard markup).
 */
export const everydayOnly = (selector) => {
  const classes = classesOf(selector);
  if (!classes.length || /#/.test(selector) || hasVanguardAnchor(selector)) return false;
  return classes.every((c) => !THIRD_PARTY.test(c));
};

/** Builds the layered sheet from vanguard.css's text: `{ css, report }`. */
export const layerCss = (source) => {
  const root = postcss.parse(source);
  const report = { moved: 0, alreadyLayered: 0, leftOut: [], reanchored: [], importantInLayers: 0, importantUnanchored: [], everydayOnly: 0 };
  const used = new Set();
  root.walkRules((rule) => {
    if (inKeyframes(rule)) return;
    const props = rule.nodes.filter((n) => n.type === 'decl').map((d) => d.prop);
    const keep = [];
    for (const selector of rule.selectors) {
      const reason = hostReach(selector.trim(), props);
      if (!reason) {
        keep.push(selector);
        continue;
      }
      const anchor = REANCHORED[selector.trim()];
      // A rule is left out whole: one on the host's root that also declares custom properties would take them along
      // (a re-anchored rule keeps every declaration under its anchor).
      if (reason === 'host-root' && !anchor && props.some((p) => p.startsWith('--')))
        throw new Error(`layer-css: ${selector.trim()} sets custom properties and other declarations in one rule; split it, or the layered sheet loses the custom properties`);
      // A selector is left out whole as well: one that is the host's root in only some of its alternatives would
      // take the others along.
      if (reason === 'host-root' && !anchor && rootReach(compounds(selector.trim()).at(-1) ?? '') === 'some')
        throw new Error(`layer-css: ${selector.trim()} names the host's root as one alternative among others; split it, or the layered sheet loses the other alternatives`);
      const context = [layerOf(rule) && `@layer ${layerOf(rule)}`, contextOf(rule)].filter(Boolean).join(' > ');
      report.leftOut.push({ selector: selector.trim(), reason, context, decls: declsOf(rule) });
      if (anchor) {
        used.add(selector.trim());
        const clone = rule.clone({ selector: anchor });
        rule.before(clone);
        report.reanchored.push({ from: selector.trim(), to: anchor, decls: declsOf(rule) });
      }
    }
    if (keep.length === rule.selectors.length) return;
    if (keep.length) {
      rule.selectors = keep;
      return;
    }
    // drop the rule, and every enclosing block it leaves empty (`@layer vanguard.defaults{}`, an empty `@media`)
    let parent = rule.parent;
    rule.remove();
    while (parent && parent.type === 'atrule' && !parent.nodes.length) {
      const next = parent.parent;
      parent.remove();
      parent = next;
    }
  });
  const stale = Object.keys(REANCHORED).filter((s) => !used.has(s));
  if (stale.length) throw new Error(`layer-css: REANCHORED selectors no longer in vanguard.css: ${stale.join(', ')}`);

  let charset = '';
  const parts = [];
  let group = [];
  const flush = () => {
    if (group.length) parts.push(`@layer ${COMPONENTS_LAYER}{${group.join('')}}`);
    group = [];
  };
  for (const node of root.nodes) {
    if (node.type === 'comment') continue;
    if (node.type === 'atrule' && node.name === 'charset') {
      charset = `${node.toString()};`;
      continue;
    }
    if (node.type === 'atrule' && node.name === 'layer') {
      if (node.nodes && !/^vanguard\./.test(node.params.trim())) throw new Error(`layer-css: unexpected layer ${node.params}`);
      flush();
      parts.push(node.nodes ? node.toString() : `${node.toString()};`);
      continue;
    }
    if (node.type === 'atrule' && (node.name === 'property' || node.name === 'import' || node.name === 'namespace')) {
      if (node.name !== 'property') throw new Error(`layer-css: @${node.name} cannot be layered after other rules`);
      flush();
      parts.push(node.toString());
      continue;
    }
    group.push(node.type === 'atrule' && !node.nodes ? `${node.toString()};` : node.toString());
  }
  flush();
  const css = `${charset}${LAYER_STATEMENT}${parts.join('')}\n`;

  for (const rule of ruleList(css)) {
    if (rule.layer === COMPONENTS_LAYER) report.moved++;
    else if (rule.layer) report.alreadyLayered++;
    if (everydayOnly(rule.selector)) report.everydayOnly++;
  }
  postcss.parse(css).walkDecls((decl) => {
    if (!decl.important || !layerOf(decl)) return;
    report.importantInLayers++;
    const rule = decl.parent;
    if (!rule.selector || inKeyframes(rule)) return;
    // Each selector of a list on its own: an anchored one does not anchor the others (`.rc-text,.rating`).
    const unanchored = rule.selectors.filter((selector) => !hasVanguardAnchor(selector));
    if (unanchored.length) report.importantUnanchored.push(`${unanchored.join(',')} { ${decl.prop} }`);
  });
  return { css, report };
};

export const writeLayeredCss = (root) => {
  const source = fs.readFileSync(path.join(root, 'dist/vanguard.css'), 'utf8');
  const { css, report } = layerCss(source);
  fs.writeFileSync(path.join(root, 'dist/vanguard.layered.css'), css);
  return report;
};

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log('Usage: node scripts/layer-css.mjs [root] [--report <file.json>]\n' +
      '  reads <root>/dist/vanguard.css, writes <root>/dist/vanguard.layered.css, prints the counts;\n' +
      '  --report writes the lists (left out, re-anchored, !important without a Vanguard anchor).');
    process.exit(0);
  }
  const at = args.indexOf('--report');
  const reportFile = at >= 0 ? args.splice(at, 2)[1] : null;
  const root = path.resolve(args[0] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
  const report = writeLayeredCss(root);
  if (reportFile) fs.writeFileSync(reportFile, `${JSON.stringify(report, null, 2)}\n`);
  console.log(
    `dist/vanguard.layered.css: ${report.moved} rules moved into ${COMPONENTS_LAYER}, ${report.alreadyLayered} already layered, ` +
      `${report.leftOut.length} left out (${report.leftOut.map((r) => r.selector).join(', ')}), ${report.reanchored.length} re-anchored; ` +
      `${report.importantInLayers} !important in layers (${report.importantUnanchored.length} on selectors without a Vanguard anchor); ` +
      `${report.everydayOnly} selectors anchored only by an everyday class name`,
  );
}
