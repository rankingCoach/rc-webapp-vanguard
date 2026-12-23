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
 * R1-13 F4: a behaviour knob can turn a default-look control on in classic, where the role tokens are unset. Every
 * focus rule of such a component that suppresses the outline must leave a visible ring with no role token set: its
 * box-shadow / outline resolves to a value through fallbacks alone, and stays visible under forced colors (a transparent
 * outline instead of `outline: none`, or a forced-colors outline) (R1-15 F2).
 */
describe('controls a behaviour knob can show in classic keep a visible focus style (R1-13 F4)', () => {
  const SWITCH = 'body[data-design-language]';
  const behaviourDirs = (registry.knobs as { kind: string; source: { file: string } }[])
    .filter((k) => k.kind === 'behaviour')
    .map((k) => path.dirname(k.source.file))
    .filter((dir) => !dir.endsWith('/Button'));
  /** Every `var()` replaced by its fallback, at any nesting depth; one without a fallback leaves nothing. */
  const withFallbacksOnly = (value: string): string => {
    const start = value.indexOf('var(');
    if (start < 0) return value;
    let depth = 0;
    let comma = -1;
    let end = start + 3;
    for (; end < value.length; end++) {
      if (value[end] === '(') depth++;
      else if (value[end] === ')' && --depth === 0) break;
      else if (value[end] === ',' && depth === 1 && comma < 0) comma = end;
    }
    const fallback = comma < 0 ? '' : value.slice(comma + 1, end).trim();
    return withFallbacksOnly(value.slice(0, start) + fallback + value.slice(end + 1));
  };
  const resolvesWithoutTokens = (value: string): boolean => {
    const resolved = withFallbacksOnly(value).trim();
    return resolved !== '' && resolved !== 'none';
  };

  test('the resolver reads nested fallbacks and finds a missing one', () => {
    expect(resolvesWithoutTokens('var(--a)')).toBe(false);
    expect(resolvesWithoutTokens('var(--a, var(--b))')).toBe(false);
    expect(resolvesWithoutTokens('var(--a, none)')).toBe(false);
    expect(withFallbacksOnly('var(--a, 0 0 0 2px color-mix(in srgb, var(--b, light-dark(#fff, #000)) 18%, red))')).toBe(
      '0 0 0 2px color-mix(in srgb, light-dark(#fff, #000) 18%, red)',
    );
  });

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
 * `outline: none`, the same selector gets an outline in `@media (forced-colors: active)`, or (for a `:focus` reset)
 * the same selector's later `:focus-visible` rule paints an outline. Rules from before this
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
/** A painted outline: a line style, not `none`/`0` (the width may be a `var()`). */
const VISIBLE_OUTLINE = /outline:\s*(?!none\b|0\s*(!important\s*)?(;|$))[^;]*\b(solid|dashed|dotted|double|auto)\b/;
const normalizeSelector = (sel: string): string => sel.replace(/\s+/g, ' ').trim();
/**
 * The keyboard-focus rules of one stylesheet's CSS that remove the outline and leave keyboard focus unpainted.
 * A selector part is covered when it is mouse-only (R1-18 F1c); when it ends in `:focus` and the same selector with
 * `:focus-visible` paints an outline later in the cascade (equal specificity, R1-19 F4a); or when a forced-colors
 * rule lists that exact selector with a painted outline (R1-19 F4b). The rule is debt if any part is uncovered.
 */
const focusRemovals = (css: string, file: string): string[] => {
  const forcedOutlined = new Set(
    [...css.matchAll(/@media \(forced-colors: active\)\s*\{([\s\S]*?)\n\}/g)].flatMap(([, block]) =>
      [...block.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, , body]) => VISIBLE_OUTLINE.test(body))
        .flatMap(([, sel]) => selectorParts(sel).map(normalizeSelector)),
    ),
  );
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    at: m.index ?? 0,
    parts: selectorParts(m[1]).map(normalizeSelector),
    body: m[2],
    selector: m[1],
  }));
  const restoredLater = (part: string, at: number): boolean =>
    part.endsWith(':focus') &&
    rules.some((r) => r.at > at && r.parts.includes(`${part}-visible`) && VISIBLE_OUTLINE.test(r.body));
  const found: string[] = [];
  for (const { at, parts, body, selector } of rules) {
    if (!/:focus/.test(selector) || !OUTLINE_REMOVAL.test(body.trim())) continue;
    const covered = (part: string) =>
      MOUSE_ONLY_FOCUS.test(part) || restoredLater(part, at) || forcedOutlined.has(part);
    if (parts.every(covered)) continue;
    found.push(`${file} :: ${normalizeSelector(selector)}`);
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

  test('fixture: a :focus reset restored by a later same-selector :focus-visible outline is not debt (R1-19 F4a)', () => {
    const restored = '.a:focus { outline: none; } .a:focus-visible { outline: var(--w, 2px) solid red; }';
    expect(focusRemovals(restored, 'x')).toEqual([]);
    const restoreBefore = '.b:focus-visible { outline: 2px solid red; } .b:focus { outline: none; }';
    expect(focusRemovals(restoreBefore, 'x')).toEqual(['x :: .b:focus']);
    const otherSelector = '.c:focus { outline: none; } .d:focus-visible { outline: 2px solid red; }';
    expect(focusRemovals(otherSelector, 'x')).toEqual(['x :: .c:focus']);
    const restoredToNone = '.e:focus { outline: none; } .e:focus-visible { outline: none; }';
    expect(focusRemovals(restoredToNone, 'x')).toEqual(['x :: .e:focus', 'x :: .e:focus-visible']);
  });

  test('fixture: only a forced-colors outline on the same selector covers a removal (R1-19 F4b)', () => {
    const unrelated =
      '.action:focus-visible { outline: none; }\n@media (forced-colors: active) {\n' +
      '  .action:focus-visible:hover { color: red; }\n  .other { outline: 1px solid CanvasText; }\n}';
    expect(focusRemovals(unrelated, 'x')).toEqual(['x :: .action:focus-visible']);
    const same =
      '.action:focus-visible { outline: none; }\n@media (forced-colors: active) {\n' +
      '  .other, .action:focus-visible { outline: 2px solid CanvasText; }\n}';
    expect(focusRemovals(same, 'x')).toEqual([]);
  });

  test('every stylesheet: no new outline removal without a forced-colors outline; the debt list only shrinks', () => {
    const hits = focusGateFiles.flatMap((file) => focusRemovals(focusGateCss(file), file));
    const debt = new Set(focusDebt.rules);
    expect(hits.filter((h) => !debt.has(h))).toEqual([]);
    expect([...debt].filter((d) => !hits.includes(d))).toEqual([]);
  });
});
