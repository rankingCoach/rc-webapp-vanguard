import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { color, serializeRGB } from '@csstools/css-color-parser';
import {
  type ComponentValue,
  isFunctionNode,
  isSimpleBlockNode,
  isTokenNode,
  parseListOfComponentValues,
} from '@csstools/css-parser-algorithms';
import { tokenize } from '@csstools/css-tokenizer';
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
type Knob = {
  id: string;
  kind: string;
  var?: string;
  classic: unknown;
  designLanguage: unknown;
  source?: { classicFallback?: string; omitDefault?: boolean };
  dark?: string;
  channels?: boolean;
  darkFixed?: string;
  hostReaders?: string;
  /** shadcn-like preset value (registry `overlays`), its dark pair, or why it paints the same in both schemes. */
  default?: string;
  defaultDark?: string;
  defaultDarkFixed?: string;
};
type Registry = {
  switch: { attribute: string };
  scheme: { element: string; attribute: string; dark: string; system: string };
  darkFixedSass?: Record<string, string>;
  overlays?: Record<string, string>;
  knobs: Knob[];
};
const registry = readRegistry(repoRoot) as Registry;
/** Registry darkFixedSass without its `$comment`. */
const sassMarkers = Object.fromEntries(
  Object.entries(registry.darkFixedSass ?? {}).filter(([row]) => !row.startsWith('$')),
);
const tokens = registry.knobs.filter((k) => k.kind === 'token');
const paired = tokens.filter((k) => k.dark !== undefined);
/** Channel pairs: raw `r, g, b` lists (read as `rgba(var(--x), a)`), dark set by scheme-scoped rules, not light-dark(). */
const channelPairs = paired.filter((k) => k.channels);
const colourPairs = paired.filter((k) => !k.channels);
const BUNDLES = [
  'src/vanguard-config/vanguard-tokens.generated.css',
  'src/vanguard-config/vanguard-tokens.wordpress.generated.css',
];

type Look = 'classic' | 'designLanguage' | 'default';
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
 * The host's scheme state: `html[data-color-scheme]` (light | dark | system, or absent) and the OS preference. Host and
 * the Storybook toolbar write the attribute and the computed color-scheme together, so `light-dark()` follows `scheme`.
 */
type Host = { attr: 'light' | 'dark' | 'system' | null; prefersDark: boolean };
const hostFor = (scheme: Scheme): Host => ({ attr: scheme, prefersDark: scheme === 'dark' });

/**
 * The custom properties a generated token sheet sets on the switch element for one look, scheme and host state, in
 * cascade order. Presence mode: a rule under `[<switch>]` applies to the default look only. A rule under
 * `[data-color-scheme=x]` applies when the host attribute is x; one inside `@media (prefers-color-scheme: dark)` when
 * the OS prefers dark.
 */
const resolvedTokens = (
  css: string,
  look: Look,
  scheme: Scheme,
  host: Host = hostFor(scheme),
): Record<string, string> => {
  const on = `[${registry.switch.attribute}]`;
  const valued = new RegExp(`\\[${registry.switch.attribute}=['"]?([\\w-]+)['"]?\\]`);
  const out: Record<string, string> = {};
  postcss.parse(stripCssComments(css)).walkRules((rule) => {
    const selector = rule.selector;
    // an overlay rule (`[<switch>='<preset>']`) applies to that preset only, on top of the presence rule
    const value = selector.match(valued)?.[1];
    if (value !== undefined && value !== look) return;
    const needsSwitch = value !== undefined || (selector.includes(on) && !selector.includes(`:not(${on})`));
    if (needsSwitch && look === 'classic') return;
    if (selector.includes(`:not(${on})`) && look !== 'classic') return;
    const attr = selector.match(/\[data-color-scheme=['"]?(\w+)['"]?\]/)?.[1];
    if (attr !== undefined && attr !== host.attr) return;
    for (let at = rule.parent; at && at.type !== 'root'; at = at.parent) {
      if (at.type === 'atrule' && (at as postcss.AtRule).name === 'media') {
        const params = (at as postcss.AtRule).params;
        if (/prefers-color-scheme:\s*dark/.test(params) && !host.prefersDark) return;
        if (/prefers-color-scheme:\s*light/.test(params) && host.prefersDark) return;
      }
    }
    rule.walkDecls((decl) => {
      if (decl.prop.startsWith('--')) out[decl.prop] = inScheme(decl.value.trim(), scheme);
    });
  });
  return out;
};

describe('dark-ready contract: four combos (classic/default x light/dark)', () => {
  test('fixture: a paired knob emits light-dark(default, dark); a single-value knob emits its default unchanged', () => {
    expect(knobValue({ designLanguage: 'rgba(255, 255, 255, 0.72)', dark: 'rgba(24, 33, 47, 0.72)' })).toBe(
      'light-dark(rgba(255, 255, 255, 0.72), rgba(24, 33, 47, 0.72))',
    );
    expect(knobValue({ designLanguage: 'var(--p500, #006a85)' })).toBe('var(--p500, #006a85)');
  });

  test('fixture: the resolver applies the switch and picks the scheme', () => {
    const css =
      '@layer x {\n  body[data-design-language] {\n    --a: light-dark(white, black);\n    --b: red;\n  }\n}\n';
    expect(resolvedTokens(css, 'designLanguage', 'light')).toEqual({ '--a': 'white', '--b': 'red' });
    expect(resolvedTokens(css, 'designLanguage', 'dark')).toEqual({ '--a': 'black', '--b': 'red' });
    expect(resolvedTokens(css, 'classic', 'dark')).toEqual({});
  });

  test.each(BUNDLES)('%s (a): classic is the same in both schemes and sets no token (as today)', (rel) => {
    const css = renderAll(registry)[rel] as string;
    expect(resolvedTokens(css, 'classic', 'light')).toEqual({});
    expect(resolvedTokens(css, 'classic', 'dark')).toEqual({});
  });

  test.each(BUNDLES)('%s: default light emits every pair and every changed value without a verified fallback', (rel) => {
    const light = resolvedTokens(renderAll(registry)[rel] as string, 'designLanguage', 'light');
    const expected = Object.fromEntries(
      tokens
        .filter((k) => k.dark !== undefined || (
          k.designLanguage !== k.classic && !(k.source?.omitDefault && k.designLanguage === k.source.classicFallback)
        ))
        .map((k) => [k.var, k.designLanguage]),
    );
    expect(light).toEqual(expected);
  });

  test.each(BUNDLES)('%s (b): every paired role resolves differently in dark; nothing else moves', (rel) => {
    const css = renderAll(registry)[rel] as string;
    const light = resolvedTokens(css, 'designLanguage', 'light');
    const dark = resolvedTokens(css, 'designLanguage', 'dark');
    const moved = Object.keys(light).filter((name) => light[name] !== dark[name]);
    expect(moved.sort()).toEqual(paired.map((k) => k.var).sort());
    // paint, not spelling: #fff and white, rgba(…, 0.72) and rgb(… / 72%) are one colour (R1-22 F7)
    const unchanged = paired.filter((k) => samePaint(light[k.var!], dark[k.var!])).map((k) => k.id);
    expect(minus(unchanged, debt.samePaintPairs), 'pair paints the same in both schemes').toEqual([]);
    expect(minus(debt.samePaintPairs, unchanged), 'fixed: delete it from samePaintPairs').toEqual([]);
    for (const k of paired) expect(dark[k.var!], k.id).toBe(k.dark);
  });

  test('paired knobs: dark is plain CSS colour with no theme variable (co-brand: reseller var stays outermost)', () => {
    for (const k of colourPairs) {
      expect(k.kind, k.id).toBe('token');
      expect(typeof k.designLanguage, k.id).toBe('string');
      expect(k.dark, k.id).not.toMatch(/var\(|#\{|\$|light-dark/i);
      expect(k.dark, k.id).not.toBe(k.designLanguage);
    }
  });

  test('unit 2 proof rows: the glass reads the theme surface, its hostless dark comes from the paired role.surface', () => {
    expect(paired.map((k) => k.id)).toEqual(expect.arrayContaining(['role.surface']));
    const byId = new Map(registry.knobs.map((k) => [k.id, k]));
    for (const id of ['role.glass', 'role.glassHov']) expect(byId.get(id)?.designLanguage, id).toMatch(/var\(--fn-bg-surface, var\(--vgk-role-surface\)\)/);
  });

  test('the generated sheets on disk are the rendered ones', () => {
    for (const rel of BUNDLES) expect(fs.readFileSync(path.join(repoRoot, rel), 'utf8')).toBe(renderAll(registry)[rel]);
  });
});

/**
 * Colour literals are found with a real CSS colour parser (@csstools/css-color-parser, via jsdom's cssstyle): hex,
 * rgb()/hsl()/hwb(), lab()/lch()/oklab()/oklch(), color(), named colours (R1-22 F8). A literal with alpha 0
 * (`transparent`) paints nothing; system colours (CanvasText) and currentColor adapt, so the parser rejects them.
 */
const parseValue = (value: string): ComponentValue[] => parseListOfComponentValues(tokenize({ css: value }));
/** The value's colour literals, inside functions and var() fallbacks too, each as canonical rgb()/rgba(). */
const colourLiterals = (value: string): string[] => {
  const out: string[] = [];
  const visit = (nodes: ComponentValue[]) => {
    for (const node of nodes) {
      const parsed = isFunctionNode(node) || isTokenNode(node) ? color(node) : false;
      if (parsed) {
        if (parsed.alpha !== 0) out.push(serializeRGB(parsed).toString());
      } else if (isFunctionNode(node) || isSimpleBlockNode(node)) visit(node.value);
    }
  };
  visit(parseValue(value));
  return out;
};
/** A raw channel list (`1, 4, 11`), read as `rgba(var(--x), a)`: no colour function, so the parser cannot see it. */
const CHANNELS = /(?:^|,)\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:\)|$)/;
/** The value with parsed colour literals blanked out (so `rgba(0, 0, 0, 0)` is not read as a channel list). */
const withoutColourLiterals = (value: string): string => {
  const render = (nodes: ComponentValue[]): string =>
    nodes
      .map((node) => {
        if ((isFunctionNode(node) || isTokenNode(node)) && color(node)) return ' ';
        return isFunctionNode(node) ? `${node.getName()}(${render(node.value)})` : node.toString();
      })
      .join('');
  return render(parseValue(value));
};
const hasFixedColour = (value: string): boolean =>
  colourLiterals(value).length > 0 || CHANNELS.test(withoutColourLiterals(value));
/** The value with each colour literal canonical and channel lists unspaced: equal strings paint the same (R1-22 F7). */
const canonicalPaint = (value: string): string => {
  const render = (nodes: ComponentValue[]): string =>
    nodes
      .map((node) => {
        const parsed = isFunctionNode(node) || isTokenNode(node) ? color(node) : false;
        if (parsed) return serializeRGB(parsed).toString();
        if (isFunctionNode(node)) return `${node.getName().toLowerCase()}(${render(node.value)})`;
        return node.toString();
      })
      .join('');
  return render(parseValue(value))
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ',')
    .trim();
};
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
  return hasFixedColour(dropVarCalls(value)) ? 'fixed' : hasFixedColour(value) ? 'fallback' : null;
};

/** A knob name built at run time: the strict-namespace gate allows only registered --vgk-* names in source text. */
const FAKE = `--${'vgk'}-x`;
/** Same for role fixture names (the role read gate allows only registered or component-scoped names). */
const DL = `--${'vgk'}-role-`;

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
      knobs: [{ id: 'x.c', kind: 'token', var: `${FAKE}-c`, classic: '#263349', designLanguage: '#263349', dark: '#f6f9fc' }],
    })['src/vanguard-config/vanguard-tokens.generated.css'] as string;
    expect(resolvedTokens(css, 'designLanguage', 'dark')).toEqual({ [`${FAKE}-c`]: '#f6f9fc' });
    expect(resolvedTokens(css, 'designLanguage', 'light')).toEqual({ [`${FAKE}-c`]: '#263349' });
    expect(resolvedTokens(css, 'classic', 'dark')).toEqual({});
  });
});

/** Token knobs whose default (the value the default look paints) holds a fixed colour and that have no dark pair. */
const fixedKnobs = (list: Knob[]): Knob[] =>
  list.filter(
    (k) => k.kind === 'token' && k.dark === undefined && typeof k.designLanguage === 'string' && colourForm(k.designLanguage),
  );
/** The knob rows: fixed knobs not marked fixed by design (registry `darkFixed: "<reason>"`). */
const knobDebtOf = (list: Knob[]): string[] =>
  fixedKnobs(list)
    .filter((k) => k.darkFixed === undefined)
    .map((k) => k.id)
    .sort();
const knobDebt = (): string[] => knobDebtOf(tokens);
/** A fixed-by-design reason: a sentence, not a tick (it is printed in dark-scheme.generated.md). */
const REASON = /^\S.{19,}$/;
/** Markers that mark nothing fixed: a darkFixed knob that is paired or paints no fixed colour, or an empty reason. */
const staleKnobMarkers = (list: Knob[]): string[] => {
  const fixed = new Set(fixedKnobs(list).map((k) => k.id));
  return list
    .filter((k) => k.darkFixed !== undefined && (!fixed.has(k.id) || !REASON.test(k.darkFixed)))
    .map((k) => k.id);
};
/** The Sass rows minus those marked fixed by design (registry `darkFixedSass`: row → reason). */
const sassDebtOf = (hits: string[], marked: Record<string, string>): string[] => hits.filter((row) => !(row in marked));
/** Sass markers that match no current row, or carry no reason. */
const staleSassMarkers = (hits: string[], marked: Record<string, string>): string[] =>
  Object.entries(marked)
    .filter(([row, reason]) => !hits.includes(row) || !REASON.test(reason))
    .map(([row]) => row);

const SWITCH_ON = `[${registry.switch.attribute}]`;
/** Two values paint the same once colour spellings and channel spacing are normalised (R1-22 F7). */
const samePaint = (a: string, b: string): boolean => canonicalPaint(a) === canonicalPaint(b);

/**
 * The debt keys of one declaration text in one source file (R1-22 F8): the text alone when the file writes it once;
 * otherwise `<text> #n`, n counting its source lines in order, so a waiver names exactly one declaration and a second
 * equal declaration gets a key of its own (an unsuffixed waiver then matches nothing and is red).
 */
const sassRowKeys = (key: string, lines: number[]): string[] =>
  lines.length === 1 ? [key] : [...lines].sort((a, b) => a - b).map((_, i) => `${key} #${i + 1}`);

/** The custom properties a CSS value reads (`var(--x`, any case). */
const varReads = (value: string): string[] =>
  [...stripCssComments(value).matchAll(/[vV][aA][rR]\(\s*(--[\w-]+)/g)].map((m) => m[1]);
/**
 * Paired knobs nothing paints with (R1-22 F7): read neither by a compiled declaration or product code, nor through a
 * generated token alias that is itself read, nor named by a `hostReaders` note (a public variable the host reads).
 */
const unreadPairsOf = (pairs: Knob[], compiledReads: Set<string>, generatedCss: string): string[] => {
  const aliases = new Map<string, string[]>();
  postcss.parse(generatedCss).walkDecls((decl) => {
    if (decl.prop.startsWith('--'))
      aliases.set(decl.prop, [...(aliases.get(decl.prop) ?? []), ...varReads(decl.value)]);
  });
  const used = new Set(compiledReads);
  for (let grew = true; grew; ) {
    grew = false;
    for (const name of [...used])
      for (const read of aliases.get(name) ?? [])
        if (!used.has(read)) {
          used.add(read);
          grew = true;
        }
  }
  return pairs
    .filter((k) => !used.has(k.var!) && !(k.hostReaders && REASON.test(k.hostReaders)))
    .map((k) => k.id)
    .sort();
};

/**
 * One pass over every compiled stylesheet of src. `rows` (switch-scoped rules, the default look; a multiset):
 * declarations whose value holds a fixed colour outside a knob read (`var(--vgk-…)` belongs to its knob row), keyed by
 * the SCSS file that wrote it (source map), one key per declaration (sassRowKeys). `reads`: every custom property a
 * compiled rule or product TypeScript (not stories/specs) reads.
 */
let compiledScan: { rows: string[]; reads: Set<string> } | undefined;
const scanCompiled = (): { rows: string[]; reads: Set<string> } => {
  if (compiledScan) return compiledScan;
  const entries = fs
    .readdirSync(path.join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.scss') && !path.basename(f).startsWith('_'))
    .map((f) => path.join('src', f));
  const lines = new Map<string, Set<number>>();
  const reads = new Set<string>();
  for (const entry of entries) {
    const { css, map } = compileScssFileWithMap(entry);
    const ast = postcss.parse(css, { from: path.join(repoRoot, entry), map: { prev: map, inline: false } });
    ast.walkDecls((decl) => {
      // a token lives on the switch element only, so a read in any rule paints in the default look only
      for (const name of varReads(decl.value)) reads.add(name);
      const rule = decl.parent?.type === 'rule' ? (decl.parent as postcss.Rule) : null;
      if (!rule || !rule.selector.includes(SWITCH_ON) || rule.selector.includes(`:not(${SWITCH_ON})`)) return;
      if (!colourForm(dropVarCalls(decl.value, /^--vgk-/))) return;
      const origin = decl.source?.start
        ? decl.source.input.origin(decl.source.start.line, decl.source.start.column)
        : false;
      const file = origin && origin.url ? path.relative(repoRoot, fileURLToPath(origin.url)) : entry;
      const key = `${file} :: ${decl.prop}: ${decl.value.replace(/\s+/g, ' ')}`;
      lines.set(key, (lines.get(key) ?? new Set()).add(origin ? origin.line : (decl.source?.start?.line ?? 0)));
    });
  }
  // product TypeScript reads too (inline styles, chart colours resolved with getComputedStyle); stories and specs do not
  for (const file of fs.readdirSync(path.join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' })) {
    if (!/\.tsx?$/.test(file) || /(^|\/)_|\.stories\.|\.story\.|\.spec\.|\.test\.|generated/.test(file)) continue;
    const text = fs.readFileSync(path.join(repoRoot, 'src', file), 'utf8');
    for (const m of text.matchAll(/['"`(\s](--(?:dl|vgk)-[\w-]+)/g)) reads.add(m[1]);
  }
  compiledScan = { rows: [...lines].flatMap(([key, at]) => sassRowKeys(key, [...at])).sort(), reads };
  return compiledScan;
};
const sassDebt = (): string[] => scanCompiled().rows;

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
    expect(staleKnobMarkers(tokens), 'darkFixed on a knob that is paired or not fixed, or no reason').toEqual([]);
    const hits = knobDebt();
    expect(minus(hits, debt.knobs), 'new fixed colour: pair the knob (registry `dark`)').toEqual([]);
    expect(minus(debt.knobs, hits), 'fixed: delete its line from dark-fixed-colour-debt.json').toEqual([]);
  });

  test('Sass rows: a switch-scoped declaration with a fixed colour outside a knob read is listed', () => {
    const all = sassDebt();
    expect(staleSassMarkers(all, sassMarkers), 'darkFixedSass row matches nothing: delete it').toEqual([]);
    const hits = sassDebtOf(all, sassMarkers);
    expect(minus(hits, debt.sass), 'new fixed colour in the default look: read a paired role').toEqual([]);
    expect(minus(debt.sass, hits), 'fixed: delete its line from dark-fixed-colour-debt.json').toEqual([]);
  }, 120_000);
});

const fixedKnob = (over: Partial<Knob>): Knob => ({
  id: 'x.fixed',
  kind: 'token',
  var: `${FAKE}-fixed`,
  classic: 'unset',
  designLanguage: 'rgba(255, 255, 255, 0.26)',
  ...over,
});
const WHY = 'white overlay on the always-dark ADO face, both schemes';

describe('fixed by design: registry darkFixed / darkFixedSass, strict both ways', () => {
  test('fixture: a marked fixed knob is not debt; an unmarked one is', () => {
    expect(knobDebtOf([fixedKnob({})])).toEqual(['x.fixed']);
    expect(knobDebtOf([fixedKnob({ darkFixed: WHY })])).toEqual([]);
  });

  test('fixture: a marker on a paired knob, a knob with no fixed colour, or with no reason is stale', () => {
    expect(staleKnobMarkers([fixedKnob({ darkFixed: WHY })])).toEqual([]);
    expect(staleKnobMarkers([fixedKnob({ darkFixed: WHY, dark: 'rgba(0, 0, 0, 0.26)' })])).toEqual(['x.fixed']);
    expect(staleKnobMarkers([fixedKnob({ darkFixed: WHY, designLanguage: 'var(--x, transparent)' })])).toEqual(['x.fixed']);
    expect(staleKnobMarkers([fixedKnob({ darkFixed: 'ok' })])).toEqual(['x.fixed']);
  });

  test('fixture: a Sass marker removes its row; a marker that matches no row, or has no reason, is stale', () => {
    const row = 'src/a.scss :: color: #fff';
    expect(sassDebtOf([row, 'src/b.scss :: color: #000'], { [row]: WHY })).toEqual(['src/b.scss :: color: #000']);
    expect(staleSassMarkers([row], { [row]: WHY })).toEqual([]);
    expect(staleSassMarkers([row], { 'src/gone.scss :: color: #fff': WHY, [row]: '' })).toEqual([
      'src/gone.scss :: color: #fff',
      row,
    ]);
  });

  test('proof row: role.onDarkSecHov is fixed by design', () => {
    expect(registry.knobs.find((k) => k.id === 'role.onDarkSecHov')?.darkFixed).toMatch(REASON);
  });

  test('generated docs list every pair and every fixed-by-design row with its reason', () => {
    const md = renderAll(registry)['src/vanguard-config/dark-scheme.generated.md'] as string;
    expect(fs.readFileSync(path.join(repoRoot, 'src/vanguard-config/dark-scheme.generated.md'), 'utf8')).toBe(md);
    for (const k of paired) expect(md, k.id).toContain(`\`${k.id}\``);
    for (const k of tokens.filter((t) => t.darkFixed)) expect(md, k.id).toContain(`| \`${k.id}\` | ${k.darkFixed} |`);
    for (const [row, why] of Object.entries(sassMarkers)) expect(md).toContain(`| \`${row}\` | ${why} |`);
  });
});

const channelKnob = (over: Partial<Knob>): Knob => ({
  id: 'x.rgb',
  kind: 'token',
  var: `${FAKE}-rgb`,
  classic: 'unset',
  designLanguage: 'var(--p500-rgb, 0, 106, 133)',
  dark: 'var(--p500-rgb, 53, 140, 255)',
  channels: true,
  ...over,
});
/** The channel-list shape: `r, g, b`, or `var(--x, r, g, b)`; the literal triplet replaced by `#`. */
const channelShape = (value: string): string | null => {
  const m = value.match(/^(var\(--[\w-]+,\s*)?(\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})(\))?$/);
  if (!m || Boolean(m[1]) !== Boolean(m[5]) || [m[2], m[3], m[4]].some((c) => Number(c) > 255)) return null;
  return `${m[1] ?? ''}#${m[5] ?? ''}`;
};

describe('channel roles: raw triplets paired by scheme-scoped rules (host html[data-color-scheme], system)', () => {
  const css = renderAll({ ...registry, knobs: [channelKnob({})] })[
    'src/vanguard-config/vanguard-tokens.generated.css'
  ] as string;
  const name = `${FAKE}-rgb`;

  test('fixture: the light value stays the raw list (no light-dark(): it cannot select a triplet)', () => {
    expect(knobValue(channelKnob({}))).toBe('var(--p500-rgb, 0, 106, 133)');
    expect(resolvedTokens(css, 'designLanguage', 'light')).toEqual({ [name]: 'var(--p500-rgb, 0, 106, 133)' });
  });

  test('fixture: dark triplet with html[data-color-scheme=dark], and with system when the OS prefers dark', () => {
    expect(resolvedTokens(css, 'designLanguage', 'dark')).toEqual({ [name]: 'var(--p500-rgb, 53, 140, 255)' });
    expect(resolvedTokens(css, 'designLanguage', 'dark', { attr: 'system', prefersDark: true })[name]).toBe(
      'var(--p500-rgb, 53, 140, 255)',
    );
    expect(resolvedTokens(css, 'designLanguage', 'light', { attr: 'system', prefersDark: false })[name]).toBe(
      'var(--p500-rgb, 0, 106, 133)',
    );
    expect(resolvedTokens(css, 'designLanguage', 'light', { attr: 'light', prefersDark: true })[name]).toBe(
      'var(--p500-rgb, 0, 106, 133)',
    );
    expect(resolvedTokens(css, 'designLanguage', 'light', { attr: null, prefersDark: true })[name]).toBe(
      'var(--p500-rgb, 0, 106, 133)',
    );
  });

  test('fixture: classic sets nothing in any host state; every scoped rule sits in the defaults layer under the switch', () => {
    for (const host of [hostFor('light'), hostFor('dark'), { attr: 'system', prefersDark: true } as Host])
      expect(resolvedTokens(css, 'classic', 'dark', host)).toEqual({});
    postcss.parse(css).walkRules((rule) => {
      expect(rule.selector).toContain(`[${registry.switch.attribute}]`);
      let layer: postcss.Node | undefined = rule.parent;
      while (layer && !(layer.type === 'atrule' && (layer as postcss.AtRule).name === 'layer')) layer = layer.parent;
      expect((layer as postcss.AtRule | undefined)?.params).toBe('vanguard.defaults');
    });
  });

  test('fixture: channel shape keeps the theme variable, only the triplet changes', () => {
    expect(channelShape('var(--p500-rgb, 53, 140, 255)')).toBe('var(--p500-rgb, #)');
    expect(channelShape('123, 79, 214')).toBe('#');
    expect(channelShape('rgba(53, 140, 255, 1)')).toBeNull();
    expect(channelShape('var(--p500-rgb, 53, 140, 999)')).toBeNull();
  });

  test('registry channel pairs: default and dark are channel lists of the same shape (theme var outermost)', () => {
    for (const k of channelPairs) {
      expect(channelShape(String(k.designLanguage)), k.id).not.toBeNull();
      expect(channelShape(k.dark!), k.id).toBe(channelShape(String(k.designLanguage)));
      expect(k.dark, k.id).not.toBe(k.designLanguage);
    }
  });

  test('the scheme switch is the host attribute is-design-language.ts observes', () => {
    expect(registry.scheme).toMatchObject({
      element: 'html',
      attribute: 'data-color-scheme',
      dark: 'dark',
      system: 'system',
    });
    expect(fs.readFileSync(path.join(repoRoot, 'src/helpers/is-design-language.ts'), 'utf8')).toContain(
      `attributeFilter: ['${registry.scheme.attribute}']`,
    );
  });

  test('proof row: role.accentRgb is a channel pair (dark = the #358cff accent fallback, theme var first)', () => {
    const k = registry.knobs.find((x) => x.id === 'role.accentRgb');
    expect(k).toMatchObject({ channels: true, dark: 'var(--p500-rgb, 53, 140, 255)' });
  });
});

describe('R1-22 F7/F8: normalised colours, one declaration per waiver key, every paired knob read', () => {
  test('fixture (F8): modern and named colour syntax is a fixed colour; transparent and system colours are not', () => {
    for (const v of [
      'oklch(50% 0.15 250)',
      'oklab(0.5 0.1 -0.1)',
      'lab(50 20 30)',
      'lch(50 30 200)',
      'color(display-p3 1 0 0)',
      'hwb(0 0% 0%)',
      'rebeccapurple',
      'rgb(255 255 255 / 72%)',
    ])
      expect(colourForm(v), v).toBe('fixed');
    expect(colourForm('var(--x, oklch(50% 0.15 250))')).toBe('fallback');
    for (const v of ['transparent', 'rgba(0, 0, 0, 0)', 'CanvasText', 'currentColor', 'none', 'var(--x)'])
      expect(colourForm(v), v).toBeNull();
  });

  test('fixture (F7): equivalent spellings paint the same; different colours do not', () => {
    expect(samePaint('rgba(255, 255, 255, 0.72)', 'rgb(255 255 255 / 72%)')).toBe(true);
    expect(samePaint('#fff', 'white')).toBe(true);
    expect(samePaint('#ffffff', 'rgb(255, 255, 255)')).toBe(true);
    expect(samePaint('var(--p500-rgb, 0, 106, 133)', 'var(--p500-rgb, 0,106,133)')).toBe(true);
    expect(samePaint('rgba(255, 255, 255, 0.72)', 'rgba(24, 33, 47, 0.72)')).toBe(false);
    expect(samePaint('var(--p500-rgb, 0, 106, 133)', 'var(--p500-rgb, 53, 140, 255)')).toBe(false);
  });

  test('fixture (F8): a waiver key names one declaration; a second equal declaration in the file gets its own key', () => {
    expect(sassRowKeys('src/a.scss :: color: #fff', [12])).toEqual(['src/a.scss :: color: #fff']);
    const keys = sassRowKeys('src/a.scss :: color: #fff', [40, 12]);
    expect(keys).toEqual(['src/a.scss :: color: #fff #1', 'src/a.scss :: color: #fff #2']);
    const WAIVED = 'waived on purpose: always-dark face, both schemes';
    expect(staleSassMarkers(keys, { 'src/a.scss :: color: #fff': WAIVED })).toEqual(['src/a.scss :: color: #fff']);
  });

  test('fixture (F7): a pair is read when compiled CSS or product code reads it, directly or via a read token alias', () => {
    const pairs = [
      fixedKnob({ id: 'x.direct', var: `${DL}x-direct`, dark: '#000' }),
      fixedKnob({ id: 'x.alias', var: `${DL}x-alias`, dark: '#000' }),
      fixedKnob({ id: 'x.deadAlias', var: `${DL}x-dead-alias`, dark: '#000' }),
      fixedKnob({ id: 'x.none', var: `${DL}x-none`, dark: '#000' }),
      fixedKnob({
        id: 'x.host',
        var: `${DL}x-host`,
        dark: '#000',
        hostReaders: 'rc-webapp reads it as rgba(var(<this variable>), a)',
      }),
    ];
    const generated = `@layer vanguard.defaults {\n  body[data-design-language] {\n    ${DL}y: var(${DL}x-alias);\n    ${DL}z: var(${DL}x-dead-alias);\n  }\n}\n`;
    expect(unreadPairsOf(pairs, new Set([`${DL}x-direct`, `${DL}y`]), generated)).toEqual(['x.deadAlias', 'x.none']);
  });
});

describe('R1-22 F7 gate: every dark pair is painted with (dark-fixed-colour-debt.json unreadPairs only shrinks)', () => {
  test('a paired knob is read by compiled CSS or product code, directly or through a read alias, or names its host readers', () => {
    const generated = renderAll(registry)['src/vanguard-config/vanguard-tokens.generated.css'] as string;
    const unread = unreadPairsOf(paired, scanCompiled().reads, generated);
    expect(
      minus(unread, debt.unreadPairs),
      'pair nobody reads: add a reader, `hostReaders: <note>`, or drop it',
    ).toEqual([]);
    expect(minus(debt.unreadPairs, unread), 'read now: delete it from unreadPairs').toEqual([]);
  }, 120_000);

  test('a hostReaders note is a sentence (it is printed in dark-scheme.generated.md)', () => {
    expect(tokens.filter((k) => k.hostReaders !== undefined && !REASON.test(k.hostReaders)).map((k) => k.id)).toEqual(
      [],
    );
  });
});

/**
 * shadcn-like preset (design note v5/design/shadcn-preset.md §1.3): registry `overlays` names extra knob columns. Each
 * emits after the default block, in the defaults layer, under `<switch>[<attribute>='<column>']`: the design-language
 * structure stays on (presence rule), the overlay replaces values. Its dark pair is `<column>Dark` (light-dark(), or
 * scheme-scoped for channel knobs); a fixed colour that paints the same in both schemes names why in `<column>DarkFixed`.
 */
const overlayKnobs = tokens.filter((k) => k.default !== undefined);
/** Problems of the shadcn dark pairs (fixed colours paired and different, channel triplets same shape and different). */
const defaultLookPairProblems = (knobs: Knob[]): string[] => {
  const problems: string[] = [];
  for (const k of knobs) {
    if (k.defaultDarkFixed !== undefined) {
      if (!REASON.test(k.defaultDarkFixed) || k.defaultDark !== undefined) problems.push(`${k.id}: stale marker`);
      continue;
    }
    if (k.defaultDark === undefined) {
      if (hasFixedColour(k.default!)) problems.push(`${k.id}: fixed colour, no defaultDark`);
      continue;
    }
    if (!k.channels && samePaint(k.default!, k.defaultDark)) problems.push(`${k.id}: pair paints the same`);
    if (!k.channels && /light-dark/i.test(`${k.default}${k.defaultDark}`)) problems.push(`${k.id}: nested light-dark`);
    if (k.channels) {
      const triplet = (v: string) => v.replace(/\s+/g, '');
      if (channelShape(k.defaultDark) !== channelShape(k.default!)) problems.push(`${k.id}: channel pair changes shape`);
      else if (triplet(k.defaultDark) === triplet(k.default!)) problems.push(`${k.id}: channel pair is the same triplet`);
    }
  }
  return problems;
};
const overlayRegistry = (knobs: Knob[]) => ({ ...registry, overlays: { default: 'fixture' }, knobs });

describe('overlay preset: default column under [data-design-language=default]', () => {
  test('fixture: the resolver applies an overlay rule to its preset only, over the presence rule', () => {
    const css =
      "@layer x {\n  body[data-design-language] {\n    --a: red;\n    --b: red;\n  }\n  body[data-design-language='default'] {\n    --a: light-dark(white, black);\n  }\n}\n";
    expect(resolvedTokens(css, 'default', 'light')).toEqual({ '--a': 'white', '--b': 'red' });
    expect(resolvedTokens(css, 'default', 'dark')).toEqual({ '--a': 'black', '--b': 'red' });
    expect(resolvedTokens(css, 'designLanguage', 'dark')).toEqual({ '--a': 'red', '--b': 'red' });
    expect(resolvedTokens(css, 'classic', 'light')).toEqual({});
  });

  test('fixture: the generator emits overlay values after the default block, paired and channel-scoped', () => {
    const knobs = [
      fixedKnob({ id: 'x.colour', var: `${DL}x-colour`, designLanguage: '#111', default: '#222', defaultDark: '#333' }),
      fixedKnob({ id: 'x.size', var: `${DL}x-size`, designLanguage: '4px', default: '8px' }),
      fixedKnob({ id: 'x.same', var: `${DL}x-same`, designLanguage: '#111' }),
      channelKnob({ id: 'x.rgb', var: `${DL}x-rgb`, default: '1, 2, 3', defaultDark: '4, 5, 6' }),
    ];
    for (const rel of BUNDLES) {
      const css = renderAll(overlayRegistry(knobs))[rel] as string;
      const light = resolvedTokens(css, 'default', 'light');
      const dark = resolvedTokens(css, 'default', 'dark');
      expect(light[`${DL}x-colour`], rel).toBe('#222');
      expect(dark[`${DL}x-colour`], rel).toBe('#333');
      expect([light[`${DL}x-size`], dark[`${DL}x-size`]], rel).toEqual(['8px', '8px']);
      expect(light[`${DL}x-same`], rel).toBe('#111');
      expect([light[`${DL}x-rgb`], dark[`${DL}x-rgb`]], rel).toEqual(['1, 2, 3', '4, 5, 6']);
      expect(resolvedTokens(css, 'designLanguage', 'light')[`${DL}x-colour`], rel).toBe('#111');
      expect(resolvedTokens(css, 'classic', 'dark'), rel).toEqual({});
    }
  });

  test('registry: the default column exists and is declared in `overlays`', () => {
    expect(Object.keys(registry.overlays ?? {}).filter((k) => !k.startsWith('$'))).toEqual(['default']);
    expect(overlayKnobs.length).toBeGreaterThan(100);
  });

  test.each(BUNDLES)('%s: default light/dark resolve to the column; Design Language and Classic unchanged', (rel) => {
    const css = renderAll(registry)[rel] as string;
    const light = resolvedTokens(css, 'default', 'light');
    const dark = resolvedTokens(css, 'default', 'dark');
    for (const k of overlayKnobs) {
      expect(light[k.var!], k.id).toBe(k.default);
      expect(dark[k.var!], k.id).toBe(k.defaultDark ?? k.default);
    }
  });

  test('fixture (R1-24 F7): a shadcn channel pair must keep the triplet shape and change the triplet', () => {
    expect(
      defaultLookPairProblems([
        channelKnob({ id: 'x.same', default: '23, 23, 23', defaultDark: '23,23,23' }),
        channelKnob({ id: 'x.shape', default: '23, 23, 23', defaultDark: 'var(--p500-rgb, 1, 2, 3)' }),
        channelKnob({ id: 'x.ok', default: '23, 23, 23', defaultDark: '250, 250, 250' }),
      ]),
    ).toEqual(['x.same: channel pair is the same triplet', 'x.shape: channel pair changes shape']);
  });

  test('shadcn dark pairs: every fixed colour is paired and paints differently, or names why it is fixed', () => {
    const problems = defaultLookPairProblems(overlayKnobs);
    expect(tokens.filter((k) => k.default === undefined && (k.defaultDark ?? k.defaultDarkFixed) !== undefined)).toEqual(
      [],
    );
    expect(problems).toEqual([]);
  });
});

describe('one focus-ring source in the shadcn look (review 4.2)', () => {
  const RING_LITERAL = /oklch\(0\.708 0 0 \/ 50%\)|oklch\(0\.556 0 0 \/ 50%\)/;
  test('the ring colour literal lives in the role.ringColor role only; --vgk-role-ring reads the role', () => {
    const holders = tokens.filter((k) => RING_LITERAL.test(`${k.default ?? ''} ${k.defaultDark ?? ''}`)).map((k) => k.id);
    expect(holders).toEqual(['role.ringColor']);
    expect(tokens.find((k) => k.id === 'role.ring')?.default).toContain('var(--vgk-role-ring-color)');
  });

  test('the field focus ring defaults to the role; field.focusRingColor stays an override', () => {
    const scss = fs.readFileSync(path.join(repoRoot, 'src/core/_internal/InputBase/InputBase.scss'), 'utf8');
    expect(scss).toContain('var(--vgk-field-focus-ring-color, var(--vgk-role-ring-color))');
    const knob = tokens.find((k) => k.id === 'field.focusRingColor');
    expect(knob?.default).toBeUndefined();
  });
});

describe('shadcn look re-tints through its roles (review 4.1)', () => {
  /** A token as the shadcn look computes it, with `var(--x[, fb])` chains resolved through the sheet's own tokens. */
  const deep = (tokens: Record<string, string>, value: string, seen = new Set<string>()): string =>
    value.replace(/var\((--[\w-]+)(?:,[^()]*(?:\([^()]*\)[^()]*)*)?\)/g, (call, name: string) =>
      tokens[name] !== undefined && !seen.has(name) ? deep(tokens, tokens[name], new Set([...seen, name])) : call,
    );
  const retinted = (role: string) => {
    const css = renderAll(registry)['src/vanguard-config/vanguard-tokens.generated.css'] as string;
    const tokens = { ...resolvedTokens(css, 'default', 'light'), [role]: 'SENTINEL' };
    const all = registry.knobs.filter((k) => k.kind === 'token');
    return all
      .filter((k) => k.var !== role && deep(tokens, tokens[k.var!] ?? '').includes('SENTINEL'))
      .map((k) => k.id);
  };

  test('changing --vgk-role-accent in the shadcn look re-tints the primary family (button, switch, checkbox, radio, slider, calendar)', () => {
    expect(retinted('--vgk-role-accent')).toEqual(
      expect.arrayContaining([
        'button.primaryFill',
        'button.primaryHoverFill',
        'button.linkInk',
        'switch.checkedFill',
        'checkBox.accent',
        'radioButton.checkedInk',
        'slider.trackFill',
        'dateCalendar.selectedFill',
      ]),
    );
  });

  test('changing --vgk-role-line re-tints every card and overlay border', () => {
    expect(retinted('--vgk-role-line')).toEqual(
      expect.arrayContaining([
        'dashboardCard.borderColor',
        'hoverableCard.borderColor',
        'reviewCard.borderColor',
        'actionBar.borderColor',
        'overlaySurfaces.borderColor',
      ]),
    );
  });

  test('G19 roles: --vgk-role-input, --vgk-role-input-fill, --vgk-role-accent-on, --vgk-role-tint-on re-tint their rows', () => {
    expect(retinted('--vgk-role-input')).toEqual(
      expect.arrayContaining([
        'field.borderColor',
        'checkBox.borderColor',
        'checkBox.disabledBorderColor',
        'radioButton.outlineColor',
        'button.outlineBorderColor',
        'button.outlineHoverBorderColor',
        'modal.footerSecondaryBorderColor',
        'modal.footerSecondaryHoverBorderColor',
      ]),
    );
    expect(retinted('--vgk-role-input-fill')).toEqual(
      expect.arrayContaining(['field.fill', 'field.hoverFill', 'button.outlineFill', 'modal.footerSecondaryFill']),
    );
    expect(retinted('--vgk-role-accent-on')).toEqual(
      expect.arrayContaining([
        'button.primaryInk',
        'button.primaryHoverInk',
        'tagList.primaryInk',
        'dateCalendar.selectedInk',
      ]),
    );
    expect(retinted('--vgk-role-tint-on')).toEqual(
      expect.arrayContaining([
        'button.outlineInk',
        'button.outlineHoverInk',
        'button.mutedInk',
        'button.ghostInk',
        'toggleButtonGroup.selectedInk',
      ]),
    );
  });

  test('changing --vgk-role-tint / --vgk-role-fg re-tints the muted and ink families', () => {
    expect(retinted('--vgk-role-tint')).toEqual(
      expect.arrayContaining(['button.mutedFill', 'button.mutedHoverFill', 'button.ghostHoverFill']),
    );
    expect(retinted('--vgk-role-fg')).toEqual(expect.arrayContaining(['alert.textInk', 'tabs.selectedInk']));
  });
});
