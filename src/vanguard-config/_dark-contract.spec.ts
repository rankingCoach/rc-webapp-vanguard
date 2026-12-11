import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';
import { describe, expect, test } from 'vitest';
import { knobValue, readRegistry, renderAll } from '../../scripts/generate-vanguard-config.mjs';
import { compileScssFileWithMap, repoRoot, stripCssComments } from './_spec-scss';
import debt from './dark-fixed-colour-debt.json';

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
      tokens
        .filter((k) => JSON.stringify(k.default) !== JSON.stringify(k.classic) || k.dark !== undefined)
        .map((k) => [k.var, k.default]),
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

/** A fixed colour: hex, rgb()/hsl() with literal channels, white/black, or a bare channel list (`1, 4, 11`). */
const COLOUR =
  /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(\s*[\d.]|\b(?:white|black)\b|(?:^|,)\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:\)|$)/i;
/**
 * The value with every `var(…)` call (name and fallback) replaced; with `only`, just the matching reads (`--vgk-…`
 * knob reads), keeping other calls and looking inside their fallbacks.
 */
const dropVarCalls = (value: string, only?: RegExp): string => {
  let out = '';
  for (let i = 0; i < value.length; ) {
    const at = value.slice(i).search(/var\(/i);
    if (at < 0) return out + value.slice(i);
    const open = i + at + 3;
    const { args, end } = callArgs(value, open);
    const keep = only && !only.test(args[0]);
    out += value.slice(i, i + at);
    out += keep ? `var(${[args[0], ...args.slice(1).map((a) => dropVarCalls(a, only))].join(', ')})` : ' var ';
    i = end;
  }
  return out;
};
/** url() data and strings paint no colour of their own (an inline SVG mask's `stroke='black'`). */
const withoutUrlsAndStrings = (value: string): string =>
  value.replace(/url\((?:"[^"]*"|'[^']*'|[^)]*)\)/gi, 'url()').replace(/"[^"]*"|'[^']*'/g, '""');
/** `fixed`: a colour literal paints as is; `fallback`: only a var() fallback carries it; null: no fixed colour. */
const colourForm = (raw: string): 'fixed' | 'fallback' | null => {
  const value = withoutUrlsAndStrings(raw);
  return COLOUR.test(dropVarCalls(value)) ? 'fixed' : COLOUR.test(value) ? 'fallback' : null;
};

/** A knob name built at run time: the strict-namespace gate allows only registered --vgk-* names in source text. */
const FAKE = `--${'vgk'}-x`;

describe('dark debt: fixed colours in the default look only shrink (dark-fixed-colour-debt.json)', () => {
  test('fixture: colour forms', () => {
    expect(colourForm('rgba(255, 255, 255, 0.72)')).toBe('fixed');
    expect(colourForm('#263349')).toBe('fixed');
    expect(colourForm('123, 79, 214')).toBe('fixed');
    expect(colourForm('color-mix(in srgb, var(--fn-skeleton-base), white 24%)')).toBe('fixed');
    expect(colourForm('var(--p500, #006a85)')).toBe('fallback');
    expect(colourForm('rgba(var(--w500-rgb, 219, 125, 10), 0.14)')).toBe('fallback');
    expect(colourForm('var(--shell-selected-bar, transparent)')).toBeNull();
    expect(colourForm('light-dark(rgba(255, 255, 255, 0.72), rgba(24, 33, 47, 0.72))')).toBe('fixed');
    expect(dropVarCalls(`a var(${FAKE}, #fff) var(--p, #000)`, /^--vgk-/)).toBe('a  var  var(--p, #000)');
    expect(colourForm(dropVarCalls(`var(--fn-fg, var(${FAKE}, #263349))`, /^--vgk-/))).toBeNull();
    expect(colourForm(`url("data:image/svg+xml,%3Csvg stroke='black'%3E")`)).toBeNull();
  });

  test('fixture: a paired knob emits under the switch even when its default equals classic', () => {
    const css = renderAll({
      ...registry,
      knobs: [{ id: 'x.c', kind: 'token', var: `${FAKE}-c`, classic: '#263349', default: '#263349', dark: '#f6f9fc' }],
    })['src/vanguard-config/vanguard-tokens.generated.css'] as string;
    expect(resolvedTokens(css, 'default', 'dark')).toEqual({ [`${FAKE}-c`]: '#f6f9fc' });
    expect(resolvedTokens(css, 'default', 'light')).toEqual({ [`${FAKE}-c`]: '#263349' });
    expect(resolvedTokens(css, 'classic', 'dark')).toEqual({});
  });
});

/** The knob rows: unpaired token knobs whose default (the value the default look paints) holds a fixed colour. */
const knobDebt = (): string[] =>
  tokens
    .filter((k) => k.dark === undefined && typeof k.default === 'string' && colourForm(k.default))
    .map((k) => k.id)
    .sort();

const SWITCH_ON = `[${registry.switch.attribute}]`;
/**
 * The Sass rows (a multiset): declarations of switch-scoped rules (the default look) whose value holds a fixed colour outside a
 * knob read (`var(--vgk-…)` belongs to its knob row). Keyed by the SCSS file that wrote it (source map), not the entry.
 */
const sassDebt = (): string[] => {
  const entries = fs
    .readdirSync(path.join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.scss') && !path.basename(f).startsWith('_'))
    .map((f) => path.join('src', f));
  const lines = new Map<string, Set<string>>();
  for (const entry of entries) {
    const { css, map } = compileScssFileWithMap(entry);
    const ast = postcss.parse(css, { from: path.join(repoRoot, entry), map: { prev: map, inline: false } });
    ast.walkDecls((decl) => {
      const rule = decl.parent?.type === 'rule' ? (decl.parent as postcss.Rule) : null;
      if (!rule || !rule.selector.includes(SWITCH_ON) || rule.selector.includes(`:not(${SWITCH_ON})`)) return;
      if (!colourForm(dropVarCalls(decl.value, /^--vgk-/))) return;
      const origin = decl.source?.start
        ? decl.source.input.origin(decl.source.start.line, decl.source.start.column)
        : false;
      const file = origin && origin.url ? path.relative(repoRoot, fileURLToPath(origin.url)) : entry;
      const key = `${file} :: ${decl.prop}: ${decl.value.replace(/\s+/g, ' ')}`;
      lines.set(key, (lines.get(key) ?? new Set()).add(String(origin ? origin.line : decl.source?.start?.line)));
    });
  }
  // one row per source line: two equal declarations in one file are two rows, so fixing one shrinks the list
  return [...lines].flatMap(([key, at]) => [...at].map(() => key)).sort();
};

/** a minus b, as multisets. */
const minus = (a: string[], b: string[]): string[] => {
  const left = [...b];
  return a.filter((x) => {
    const i = left.indexOf(x);
    if (i < 0) return true;
    left.splice(i, 1);
    return false;
  });
};

describe('dark debt gate (c): the default look gains no fixed colour; the debt list only shrinks', () => {
  test('knob rows: an unpaired token knob default with a fixed colour is listed; pairing one (dark) removes it', () => {
    const hits = knobDebt();
    expect(minus(hits, debt.knobs), 'new fixed colour: pair the knob (registry `dark`)').toEqual([]);
    expect(minus(debt.knobs, hits), 'fixed: delete its line from dark-fixed-colour-debt.json').toEqual([]);
  });

  test('Sass rows: a switch-scoped declaration with a fixed colour outside a knob read is listed', () => {
    const hits = sassDebt();
    expect(minus(hits, debt.sass), 'new fixed colour in the default look: read a paired role').toEqual([]);
    expect(minus(debt.sass, hits), 'fixed: delete its line from dark-fixed-colour-debt.json').toEqual([]);
  }, 120_000);
});
