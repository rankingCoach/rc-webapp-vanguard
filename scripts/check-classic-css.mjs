#!/usr/bin/env node
/**
 * Classic = before, for the built stylesheet (.vanguard config engine, 5.0). Takes a built vanguard.css from before the
 * knobs and one from after, removes the generated token layer (the `@layer vanguard.*` statement and blocks) from the
 * new one, and replaces every `var(--vgk-…, <fallback>)` by its fallback: what the browser computes when no knob is
 * set (classic). The result must be byte-identical to the old stylesheet.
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

export const classicView = (css) => unwrapKnobs(stripTokenLayers(css));

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [before, after] = process.argv.slice(2);
  if (!before || !after) {
    console.error('usage: check-classic-css.mjs <before.css> <after.css>');
    process.exit(2);
  }
  const old = fs.readFileSync(before, 'utf8');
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
