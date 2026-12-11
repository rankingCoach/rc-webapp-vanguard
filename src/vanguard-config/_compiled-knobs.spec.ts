import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { compileScssFile, repoRoot, stripCssComments } from './_spec-scss';
import focusDebt from './focus-outline-debt.json';
import registry from './knobs.registry.json';

/** Knob reach on the compiled CSS: a registered knob covers every variant of the value it names (R1-10 F8). */
describe('Button focus-ring knobs reach every focus outline', () => {
  const css = compileScssFile('src/core/Button/Button.module.scss');
  const outlines = [...css.matchAll(/outline:\s*([^;}]+)/g)].map((m) => m[1].trim()).filter((v) => v !== 'none');
  const offsets = [...css.matchAll(/outline-offset:\s*([^;}]+)/g)].map((m) => m[1].trim());

  test('every outline width reads --vgk-button-focus-ring-width', () => {
    expect(outlines.length).toBeGreaterThan(2);
    expect(outlines.filter((v) => !v.startsWith('var(--vgk-button-focus-ring-width, 2px)'))).toEqual([]);
  });

  test('every outline offset reads --vgk-button-focus-ring-offset', () => {
    expect(offsets.length).toBeGreaterThan(2);
    expect(offsets.filter((v) => v !== 'var(--vgk-button-focus-ring-offset, 2px)')).toEqual([]);
  });
});

/**
 * R1-13 F4: a behaviour knob can turn a default-look control on in classic, where the --dl-* tokens are unset. Every
 * focus rule of such a component that suppresses the outline must leave a visible ring with no --dl-* set: its
 * box-shadow / outline resolves to a value through fallbacks alone, and stays visible under forced colors (a transparent
 * outline instead of `outline: none`, or a forced-colors outline) (R1-15 F2).
 */
describe('controls a behaviour knob can show in classic keep a visible focus style (R1-13 F4)', () => {
  const SWITCH = 'body[data-design-language]';
  const behaviourDirs = (registry.knobs as { kind: string; source: { file: string } }[])
    .filter((k) => k.kind === 'behaviour')
    .map((k) => path.dirname(k.source.file))
    .filter((dir) => !dir.endsWith('/Button'));
  const resolvesWithoutTokens = (value: string): boolean => {
    let v = value;
    for (;;) {
      const next = v
        .replace(/var\(\s*--[\w-]+\s*\)/g, '')
        .replace(/var\(\s*--[\w-]+\s*,\s*([^()]*(?:\([^()]*\))?[^()]*)\)/g, '$1');
      if (next === v) break;
      v = next;
    }
    return v.trim() !== '' && v.trim() !== 'none' && !/var\(/.test(v);
  };

  test.each(behaviourDirs.map((d) => [d]))('%s', (dir) => {
    const files = fs
      .readdirSync(path.join(repoRoot, dir), { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.scss') && !path.basename(f).startsWith('_'))
      .map((f) => path.join(dir, f));
    const problems: string[] = [];
    for (const file of files) {
      const css = compileScssFile(file);
      for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        if (!/:focus(-visible)?\b/.test(selector) || selector.trim().startsWith(SWITCH)) continue;
        const removed = /outline:\s*(none|0)\b/.test(body);
        const transparent = /outline:\s*[\d.]+(px|rem|em)\s+solid\s+transparent\b/.test(body);
        if (!removed && !transparent) continue;
        const ring = /box-shadow:\s*([^;]+);/.exec(body)?.[1];
        if (!ring || !resolvesWithoutTokens(ring)) problems.push(`${file}: ${selector.trim()} → ${ring ?? 'no ring'}`);
        // forced colors drop box-shadow (R1-15 F2): a transparent outline shows there; `outline: none` needs a twin
        const forced = [...css.matchAll(/@media \(forced-colors: active\)\s*\{([\s\S]*?)\n\}/g)].some(
          (m) => m[1].includes(selector.trim()) && /outline:\s*[\d.]+(px|rem|em)\s+solid/.test(m[1]),
        );
        if (removed && !forced)
          problems.push(`${file}: ${selector.trim()} drops the outline with no forced-colors outline`);
      }
    }
    expect(problems).toEqual([]);
  });
});

/**
 * R1-17 F2: every focus rule in src that removes the outline, in both looks (under the switch too), stays visible
 * under forced colors: forced colors drop box-shadow, so the rule uses a transparent outline instead of
 * `outline: none`, or the same selector gets an outline in `@media (forced-colors: active)`. Rules from before this
 * gate are frozen in `focus-outline-debt.json`; that list only shrinks (a fixed rule must leave it).
 */
/** `outline: none|0` as the whole value: `0.125rem` is a width, not a removal (R1-18 F1a). */
const OUTLINE_REMOVAL = /outline:\s*(none|0)\s*(!important\s*)?(;|$)/;
/** A selector part that matches mouse focus only: the keyboard ring stays (R1-18 F1c). */
const MOUSE_ONLY_FOCUS = /:focus:not\(:focus-visible\)|:not\(\.focus-visible\)/;
/** Splits a selector list on its top-level commas (commas inside `:not(…)`/`:is(…)` stay). */
const selectorParts = (selector: string): string[] => {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < selector.length; i++) {
    const ch = selector[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (ch === ',' && depth === 0) {
      parts.push(selector.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(selector.slice(start));
  return parts.map((p) => p.trim()).filter(Boolean);
};
/** The keyboard-focus rules of one stylesheet's CSS that remove the outline with no forced-colors outline. */
const focusRemovals = (css: string, file: string): string[] => {
  const forcedBlocks = [...css.matchAll(/@media \(forced-colors: active\)\s*\{([\s\S]*?)\n\}/g)].map((m) => m[1]);
  const found: string[] = [];
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/:focus/.test(selector) || !OUTLINE_REMOVAL.test(body.trim())) continue;
    if (selectorParts(selector).every((part) => MOUSE_ONLY_FOCUS.test(part))) continue;
    const sel = selector.trim();
    if (forcedBlocks.some((b) => b.includes(sel) && /outline:\s*[\d.]+(px|rem|em)\s+solid/.test(b))) continue;
    found.push(`${file} :: ${sel.replace(/\s+/g, ' ')}`);
  }
  return found;
};
/** Every stylesheet of src the gate reads: SCSS entries (compiled) and hand-written plain CSS (R1-18 F1b). */
const focusGateFiles = fs
  .readdirSync(path.join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' })
  .filter((f) =>
    f.endsWith('.scss') ? !path.basename(f).startsWith('_') : f.endsWith('.css') && !f.endsWith('.generated.css'),
  )
  .map((f) => path.join('src', f));
const focusGateCss = (file: string): string =>
  file.endsWith('.scss') ? compileScssFile(file) : stripCssComments(fs.readFileSync(path.join(repoRoot, file), 'utf8'));

describe('focus rules that remove the outline stay forced-colors safe, both looks (R1-17 F2)', () => {
  test('fixture: an outline width starting with 0 (0.125rem) is not a removal (R1-18 F1a)', () => {
    expect(focusRemovals('.a:focus-visible { outline: 0.125rem solid red; }', 'x')).toEqual([]);
    expect(focusRemovals('.b:focus-visible { outline: 0; }', 'x')).toEqual(['x :: .b:focus-visible']);
    expect(focusRemovals('.c:focus { outline: none }', 'x')).toEqual(['x :: .c:focus']);
  });

  test('fixture: plain .css files in src are read too (R1-18 F1b)', () => {
    expect(focusGateFiles.filter((f) => f.endsWith('.css')).length).toBeGreaterThan(0);
  });

  test('fixture: a mouse-only focus rule (:focus:not(:focus-visible)) is not keyboard debt (R1-18 F1c)', () => {
    const css =
      '.a:focus:not(:focus-visible) { outline: none; } .b:focus:not(.focus-visible) { outline: 0; }' +
      '.c:focus:not(:focus-visible), .c:focus-visible { outline: none; }';
    expect(focusRemovals(css, 'x')).toEqual(['x :: .c:focus:not(:focus-visible), .c:focus-visible']);
  });

  test('every stylesheet: no new outline removal without a forced-colors outline; the debt list only shrinks', () => {
    const hits = focusGateFiles.flatMap((file) => focusRemovals(focusGateCss(file), file));
    const debt = new Set(focusDebt.rules);
    expect(hits.filter((h) => !debt.has(h))).toEqual([]);
    expect([...debt].filter((d) => !hits.includes(d))).toEqual([]);
  });
});
