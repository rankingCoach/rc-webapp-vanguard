import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { knobValue, readRegistry, renderAll } from '../../scripts/generate-vanguard-config.mjs';
import { repoRoot, stripCssComments } from './_spec-scss';

/**
 * Dark-ready contract (dark-ready-audit unit 1). The default look pairs a role with `light-dark(light, dark)`, driven by
 * the inherited `color-scheme` exactly like the host's --fn-* tokens; the classic look never changes. A registry knob
 * pairs its default with a `dark` field; a single-value knob emits exactly what it did before.
 */
type Knob = { id: string; kind: string; var?: string; classic: unknown; default: unknown; dark?: string };
const registry = readRegistry(repoRoot) as { switch: { attribute: string }; knobs: Knob[] };
const tokens = registry.knobs.filter((k) => k.kind === 'token');
const paired = tokens.filter((k) => k.dark !== undefined);
const BUNDLES = [
  'src/vanguard-config/vanguard-tokens.generated.css',
  'src/vanguard-config/vanguard-tokens.wordpress.generated.css',
];

type Look = 'classic' | 'default';
type Scheme = 'light' | 'dark';

/** The arguments of a CSS function call starting at `open` (index of its `(`), split on top-level commas. */
const callArgs = (text: string, open: number): { args: string[]; end: number } => {
  const args: string[] = [];
  let depth = 0;
  let start = open + 1;
  for (let i = open; i < text.length; i++) {
    const ch = text[i];
    if (ch === '(') depth++;
    else if (ch === ')' && --depth === 0) return { args: [...args, text.slice(start, i).trim()], end: i + 1 };
    else if (ch === ',' && depth === 1) {
      args.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  throw new Error(`unbalanced call in ${text}`);
};

/** A value as the given scheme computes it: every `light-dark(a, b)` replaced by `a` (light) or `b` (dark). */
const inScheme = (value: string, scheme: Scheme): string => {
  const at = value.search(/light-dark\(/i);
  if (at < 0) return value;
  const { args, end } = callArgs(value, at + 'light-dark'.length);
  expect(args, `light-dark() takes two colours: ${value}`).toHaveLength(2);
  return inScheme(value.slice(0, at) + args[scheme === 'light' ? 0 : 1] + value.slice(end), scheme);
};

/**
 * The custom properties a generated token sheet sets on the switch element for one look and scheme. Presence mode: a
 * rule under `[<switch>]` applies to the default look only; any other rule applies to both looks.
 */
const resolvedTokens = (css: string, look: Look, scheme: Scheme): Record<string, string> => {
  const on = `[${registry.switch.attribute}]`;
  const out: Record<string, string> = {};
  for (const [, selector, body] of stripCssComments(css).matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    const needsSwitch = selector.includes(on) && !selector.includes(`:not(${on})`);
    if (needsSwitch && look === 'classic') continue;
    if (selector.includes(`:not(${on})`) && look === 'default') continue;
    for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g))
      out[name] = inScheme(value.trim(), scheme);
  }
  return out;
};

describe('dark-ready contract: four combos (classic/default x light/dark)', () => {
  test('fixture: a paired knob emits light-dark(default, dark); a single-value knob emits its default unchanged', () => {
    expect(knobValue({ default: 'rgba(255, 255, 255, 0.72)', dark: 'rgba(24, 33, 47, 0.72)' })).toBe(
      'light-dark(rgba(255, 255, 255, 0.72), rgba(24, 33, 47, 0.72))',
    );
    expect(knobValue({ default: 'var(--p500, #006a85)' })).toBe('var(--p500, #006a85)');
  });

  test('fixture: the resolver applies the switch and picks the scheme', () => {
    const css =
      '@layer x {\n  body[data-design-language] {\n    --a: light-dark(white, black);\n    --b: red;\n  }\n}\n';
    expect(resolvedTokens(css, 'default', 'light')).toEqual({ '--a': 'white', '--b': 'red' });
    expect(resolvedTokens(css, 'default', 'dark')).toEqual({ '--a': 'black', '--b': 'red' });
    expect(resolvedTokens(css, 'classic', 'dark')).toEqual({});
  });

  test.each(BUNDLES)('%s (a): classic is the same in both schemes and sets no token (as today)', (rel) => {
    const css = renderAll(registry)[rel] as string;
    expect(resolvedTokens(css, 'classic', 'light')).toEqual({});
    expect(resolvedTokens(css, 'classic', 'dark')).toEqual({});
  });

  test.each(BUNDLES)('%s: default light is exactly every knob default (light look unchanged)', (rel) => {
    const light = resolvedTokens(renderAll(registry)[rel] as string, 'default', 'light');
    const expected = Object.fromEntries(
      tokens.filter((k) => JSON.stringify(k.default) !== JSON.stringify(k.classic)).map((k) => [k.var, k.default]),
    );
    expect(light).toEqual(expected);
  });

  test.each(BUNDLES)('%s (b): every paired role resolves differently in dark; nothing else moves', (rel) => {
    const css = renderAll(registry)[rel] as string;
    const light = resolvedTokens(css, 'default', 'light');
    const dark = resolvedTokens(css, 'default', 'dark');
    const moved = Object.keys(light).filter((name) => light[name] !== dark[name]);
    expect(moved.sort()).toEqual(paired.map((k) => k.var).sort());
    for (const k of paired) expect(dark[k.var!], k.id).toBe(k.dark);
  });

  test('paired knobs: dark is plain CSS colour with no theme variable (co-brand: reseller var stays outermost)', () => {
    for (const k of paired) {
      expect(k.kind, k.id).toBe('token');
      expect(typeof k.default, k.id).toBe('string');
      expect(k.dark, k.id).not.toMatch(/var\(|#\{|\$|light-dark/i);
      expect(k.dark, k.id).not.toBe(k.default);
    }
  });

  test('unit 2 proof rows are paired: dl.glass, dl.glassHov', () => {
    expect(paired.map((k) => k.id)).toEqual(expect.arrayContaining(['dl.glass', 'dl.glassHov']));
  });

  test('the generated sheets on disk are the rendered ones', () => {
    for (const rel of BUNDLES) expect(fs.readFileSync(path.join(repoRoot, rel), 'utf8')).toBe(renderAll(registry)[rel]);
  });
});
