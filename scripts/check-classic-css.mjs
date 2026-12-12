#!/usr/bin/env node
/**
 * Classic = before, for the built stylesheet (.vanguard config engine, 5.0). Takes a built vanguard.css from before the
 * knobs and one from after, removes the generated token layer (the `@layer vanguard.*` statement and blocks) from the
 * new one, and replaces every `var(--vgk-…, <fallback>)` by its fallback: what the browser computes when no knob is
 * set (classic). Rules that only match under the switch (every selector starts with `body[data-design-language]`, the
 * default look's unlayered rules: ported MUI CSS is unlayered and would beat a layer) are dropped from both sides, with
 * the @media they leave empty: the classic look never matches them. The result must be byte-identical to the old one.
 *
 * Usage: node scripts/check-classic-css.mjs <before/vanguard.css> <after/vanguard.css>
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Index of the parenthesis closing the one opened just before `from`. */
const closing = (css, from) => {
  let depth = 1;
  for (let i = from; i < css.length; i += 1) {
    if (css[i] === '(') depth += 1;
    else if (css[i] === ')' && --depth === 0) return i;
  }
  throw new Error(`unbalanced var( at ${from}`);
};

/** `var(--vgk-x,<fallback>)` → `<fallback>`, innermost-safe, repeated until none is left. */
export const unwrapKnobs = (css) => {
  let out = css;
  for (;;) {
    const at = out.search(/var\(\s*--vgk-[a-z0-9-]+\s*,/);
    if (at < 0) return out;
    const open = at + 'var('.length;
    const end = closing(out, open);
    const comma = out.indexOf(',', open);
    const fallback = out.slice(comma + 1, end).replace(/^\s+/, '');
    out = out.slice(0, at) + fallback + out.slice(end + 1);
  }
};

/** Removes `@layer vanguard.…;` statements and `@layer vanguard.… { … }` blocks. */
export const stripTokenLayers = (css) => {
  let out = css.replace(/@layer\s+vanguard\.[a-z]+(\s*,\s*vanguard\.[a-z]+)*\s*;/g, '');
  for (;;) {
    const at = out.search(/@layer\s+vanguard\.[a-z]+\s*\{/);
    if (at < 0) return out;
    let depth = 0;
    let i = out.indexOf('{', at);
    for (; i < out.length; i += 1) {
      if (out[i] === '{') depth += 1;
      else if (out[i] === '}' && --depth === 0) break;
    }
    out = out.slice(0, at) + out.slice(i + 1);
  }
};

const registry = JSON.parse(
  fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/vanguard-config/knobs.registry.json'), 'utf8'),
);
/** The switch selector of presence mode: the default look's rules start with it. */
export const SWITCH_SELECTOR = `${registry.switch.element}[${registry.switch.attribute}]`;
// an overlay entry names its attribute value (`value`); a bare note string means the column name
const overlayValues = Object.entries(registry.overlays ?? {})
  .filter(([key]) => !key.startsWith('$'))
  .map(([key, entry]) => (typeof entry === 'object' && entry?.value) || key);
const overlaySelectors = overlayValues.flatMap((key) =>
  [`'${key}'`, `"${key}"`, key].map((value) => `${registry.switch.element}[${registry.switch.attribute}=${value}]`),
);

/** Splits a selector list at top-level commas (not inside :is()/:has()). */
const selectors = (prelude) => {
  const parts = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < prelude.length; i += 1) {
    if (prelude[i] === '(') depth += 1;
    else if (prelude[i] === ')') depth -= 1;
    else if (prelude[i] === ',' && depth === 0) {
      parts.push(prelude.slice(from, i));
      from = i + 1;
    }
  }
  parts.push(prelude.slice(from));
  return parts.map((p) => p.trim());
};

/** Drops switched rules, including registered overlay values, and any @media blocks left empty. */
export const stripDefaultOnlyRules = (css, switchSelector = SWITCH_SELECTOR) => {
  const switched = switchSelector === SWITCH_SELECTOR ? [switchSelector, ...overlaySelectors] : [switchSelector];
  let out = '';
  let i = 0;
  let start = 0;
  while (i < css.length) {
    const ch = css[i];
    if (ch === '{') {
      const prelude = css.slice(start, i);
      const isRule = !prelude.trim().startsWith('@');
      if (isRule && selectors(prelude).every((selector) => switched.some((prefix) => selector.startsWith(prefix)))) {
        let depth = 0;
        let j = i;
        for (; j < css.length; j += 1) {
          if (css[j] === '{') depth += 1;
          else if (css[j] === '}' && --depth === 0) break;
        }
        i = j + 1;
        start = i;
        continue;
      }
      out += css.slice(start, i + 1);
      start = i + 1;
    } else if (ch === '}' || ch === ';') {
      out += css.slice(start, i + 1);
      start = i + 1;
    } else if (css.startsWith('/*', i)) {
      const end = css.indexOf('*/', i + 2);
      i = end < 0 ? css.length : end + 1;
    } else if (ch === '"' || ch === "'") {
      const end = css.indexOf(ch, i + 1);
      i = end < 0 ? css.length : end;
    }
    i += 1;
  }
  out += css.slice(start);
  for (;;) {
    const next = out.replace(/@media[^{};]*\{\s*\}/g, '');
    if (next === out) return out;
    out = next;
  }
};

export const classicView = (css) => stripDefaultOnlyRules(unwrapKnobs(stripTokenLayers(css)));

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [before, after] = process.argv.slice(2);
  if (!before || !after) {
    console.error('usage: check-classic-css.mjs <before.css> <after.css>');
    process.exit(2);
  }
  // the base may already carry knobs (a release with the engine): its classic view too
  const old = classicView(fs.readFileSync(before, 'utf8'));
  const now = fs.readFileSync(after, 'utf8');
  const view = classicView(now);
  const knobs = (now.match(/var\(\s*--vgk-/g) ?? []).length;
  if (view === old) {
    console.log(`classic view identical: ${old.length} bytes, ${knobs} knob read(s) unwrapped`);
  } else {
    let i = 0;
    while (i < old.length && old[i] === view[i]) i += 1;
    console.error(`DIFFERS at byte ${i} (${knobs} knob reads unwrapped)`);
    console.error(`before: …${old.slice(Math.max(0, i - 120), i + 120)}…`);
    console.error(`after : …${view.slice(Math.max(0, i - 120), i + 120)}…`);
    process.exit(1);
  }
}
