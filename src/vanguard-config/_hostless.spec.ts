import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';
import ts from 'typescript5';
import { describe, expect, test } from 'vitest';
import { readRegistry, renderAll } from '../../scripts/generate-vanguard-config.mjs';
import { compileScssFile, repoRoot, stripCssComments } from './_spec-scss';
import debt from './hostless-debt.json';

/**
 * Hostless completeness (5.0, watchdog unit "hostless"): preset `default` must stand alone, with no host theme sheet
 * (`--fn-*`, `--p*`, `--n*`, `--button-*` … defined by nobody). Static: for every shipped stylesheet, every var() a real
 * property reads in a rule that applies in the default look resolves, through its fallback chain, to a literal or to a
 * custom property Vanguard itself defines in that look (generated tokens, component sheets, @property, runtime style
 * props in product TS). A link that ends in an undefined name with no fallback is a debt row `<file> :: <--name>`.
 * The debt list (hostless-debt.json) only shrinks. Light and dark share one row set: the scheme twins declare the same
 * names. Scope: a definition on a root/body selector reaches every read; one on any other selector reaches only reads in
 * the same compiled sheet. Limits [single]: same-sheet scope is approximate (element match is not modelled), a defined
 * custom property counts as valid when any of its declarations resolves, and properties a sheet never sets (MUI's own
 * colours) are out of reach of a var() scan.
 */
type Registry = { switch: { element: string; attribute: string }; overlays?: Record<string, unknown> };
const registry = readRegistry(repoRoot) as Registry;
const ATTR = registry.switch.attribute;
const OVERLAY_VALUES = Object.entries(registry.overlays ?? {})
  .filter(([key]) => !key.startsWith('$'))
  .map(([key, entry]) => (typeof entry === 'object' && entry && 'value' in entry ? String(entry.value) : key));
/** The attribute value that selects preset `default`. */
const DEFAULT_VALUE = 'shadcn';

type VarCall = { name: string; fallback: string | null };
/** Top-level var() calls of a value (inside other functions too), each with its raw fallback (null = none). */
const varCalls = (value: string): VarCall[] => {
  const out: VarCall[] = [];
  let i = 0;
  while (i < value.length) {
    const at = value.slice(i).search(/\bvar\(/i);
    if (at < 0) break;
    const open = i + at + 3;
    let depth = 0;
    let comma = -1;
    let end = -1;
    for (let j = open; j < value.length; j += 1) {
      const ch = value[j];
      if (ch === '(') depth += 1;
      else if (ch === ')' && --depth === 0) {
        end = j;
        break;
      } else if (ch === ',' && depth === 1 && comma < 0) comma = j;
    }
    if (end < 0) break;
    const name = value.slice(open + 1, comma < 0 ? end : comma).trim();
    out.push({ name, fallback: comma < 0 ? null : value.slice(comma + 1, end) });
    i = end + 1;
  }
  return out;
};

/** Split at top-level separators (outside (), [] and quotes). */
const splitTop = (text: string, sep = ','): string[] => {
  const out: string[] = [];
  let depth = 0;
  let quote = '';
  let from = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(' || ch === '[') depth += 1;
    else if (ch === ')' || ch === ']') depth -= 1;
    else if (ch === sep && depth === 0) {
      out.push(text.slice(from, i));
      from = i + 1;
    }
  }
  out.push(text.slice(from));
  return out.map((part) => part.trim()).filter(Boolean);
};

/** Does one complex selector apply in the default look (attribute present, value = the default value if given)? */
const selectorInDefault = (one: string): boolean => {
  if (one.includes(`:not([${ATTR}])`)) return false;
  for (const m of one.matchAll(new RegExp(`\\[${ATTR}=['"]?([\\w-]*)['"]?\\]`, 'g'))) {
    if (m[1] !== DEFAULT_VALUE) return false;
  }
  return true;
};
/** Does a selector list apply in the default look? One applicable selector suffices. */
const appliesInDefault = (selector: string): boolean => splitTop(selector).some(selectorInDefault);

type Sheet = { file: string; css: string };
/** A selector every element inherits from (document root, body, universal), so its custom properties reach all reads. */
const GLOBAL_SCOPE = /^(?::root|html|body|\*)(?:\[[^\]]*\]|:not\(\[[^\]]*\]\)|:where\([^)]*\))*$/;
const isGlobal = (selector: string) =>
  selector.split(',').some((one) => {
    const parts = one.trim().split(/\s+/);
    return parts.every((part) => GLOBAL_SCOPE.test(part));
  });

/** A definition: value + the file it is scoped to (null = global: root/body selector or @property). */
/** The colour scheme a definition holds in: both, one of them, or neither unconditionally (other @media/@supports). */
type Scheme = 'both' | 'light' | 'dark' | 'conditional';
const SCHEME_IN_SELECTOR = /\[data-color-scheme=['"]?(light|dark)['"]?\]/;
const schemeOf = (decl: postcss.Declaration, selector: string | null): Scheme => {
  let scheme: Scheme = 'both';
  const fromSelector = selector ? SCHEME_IN_SELECTOR.exec(selector)?.[1] : undefined;
  if (fromSelector) scheme = fromSelector as Scheme;
  for (let node = decl.parent?.parent; node && node.type !== 'root'; node = node.parent as postcss.Container) {
    if (node.type !== 'atrule' || (node as postcss.AtRule).name === 'layer') continue;
    const m = /^\(\s*prefers-color-scheme\s*:\s*(light|dark)\s*\)$/.exec((node as postcss.AtRule).params.trim());
    if (!m) return 'conditional';
    if (scheme !== 'both' && scheme !== m[1]) return 'conditional';
    scheme = m[1] as Scheme;
  }
  return scheme;
};

/** A definition: value, the file it is scoped to (null = global: root/body selector or @property), its scheme. */
/**
 * `chain`: when an element-scoped rule's selector is a descendant chain of single classes (leading global scope aside,
 * no `>`/`+`/`~`), those classes outermost first; the last is the element that holds the definition.
 */
type Def = { value: string; file: string | null; scheme: Scheme; chain?: string[] };
const camel = (name: string) => name.replace(/-([a-z0-9])/g, (_m, c: string) => c.toUpperCase());
const classChain = (selector: string): string[] | undefined => {
  if (/[>+~]/.test(selector)) return undefined;
  const parts = compoundsOf(selector);
  if (parts.length && GLOBAL_SCOPE.test(parts[0].replace(/^:where\((.*)\)$/, '$1'))) parts.shift();
  return parts.length && parts.every((c) => /^\.[\w-]+$/.test(c)) ? parts.map((c) => c.slice(1)) : undefined;
};
/** Custom property definitions in the default look. Element-scoped ones count only for reads in the same sheet. */
const definitionsOf = (sheets: Sheet[]): Map<string, Def[]> => {
  const defs = new Map<string, Def[]>();
  for (const { file, css } of sheets) {
    const add = (name: string, def: Def) => defs.set(name, [...(defs.get(name) ?? []), def]);
    const ast = postcss.parse(stripCssComments(css));
    ast.walkAtRules('property', (rule) => {
      rule.walkDecls('initial-value', (decl) =>
        add(rule.params.trim(), { value: decl.value, file: null, scheme: 'both' }),
      );
    });
    ast.walkDecls((decl) => {
      if (!decl.prop.startsWith('--')) return;
      const rule = decl.parent?.type === 'rule' ? (decl.parent as postcss.Rule) : null;
      if (rule && !appliesInDefault(rule.selector)) return;
      const scheme = schemeOf(decl, rule?.selector ?? null);
      if (scheme === 'conditional') return;
      const global = !rule || isGlobal(rule.selector);
      const chain = rule && !global && !rule.selector.includes(',') ? classChain(rule.selector) : undefined;
      add(decl.prop, { value: decl.value, file: global ? null : file, scheme, ...(chain ? { chain } : {}) });
    });
  }
  return defs;
};

/** CSS-wide keywords that leave an unregistered custom property guaranteed-invalid or unknown (from the parent). */
const NON_VALUE = /^\s*(?:initial|inherit|unset|revert|revert-layer)\s*$/i;

/**
 * Undefined names a value ends in (empty = it resolves in BOTH schemes). A definition holds in its scheme only; a
 * CSS-wide keyword never resolves. `runtime`: names set inline by product code.
 */
/**
 * Inherited across sheets: `reader`'s elements always render inside elements `definer` styles, so the listed names an
 * element-scoped rule of `definer` sets reach `reader`'s reads. Each entry names a render spec that proves the nesting
 * (checked: the spec exists and names both sheets).
 */
type Inherits = { reader: string; definer: string; names: string[]; proof: string }[];
const INHERITS: Inherits = [
  {
    reader: 'src/core/Modal/Modal.scss',
    definer: 'src/core/Modal/ModalRoot/ModalRoot.scss',
    names: ['--modal-stack-top', '--modal-stack-side', '--modal-stack-bottom', '--modal-stack-radius'],
    proof: 'src/core/Modal/ModalRoot/_ModalStackVars.spec.tsx',
  },
];

/** Module classes an inline-styled element carries itself or through a JSX ancestor: `<sheet> -> camelCase names`. */
type ClassScope = { sheet: string; classes: string[] }[];
/** The chain's classes sit, in order, on distinct elements of the scope (outermost first): the reader is inside. */
const inChain = (chain: string[], sheet: string, scope: ClassScope) => {
  let i = 0;
  for (const el of scope) if (i < chain.length && el.sheet === sheet && el.classes.includes(camel(chain[i]))) i += 1;
  return i === chain.length;
};
const unresolved = (
  defs: Map<string, Def[]>,
  runtime: Set<string>,
  inherits: Inherits = INHERITS,
  scopeOf: (reader: string) => ClassScope = () => [],
) => {
  const inherited = (name: string, reader: string, definer: string) =>
    inherits.some((e) => e.reader === reader && e.definer === definer && e.names.includes(name));
  const memo = new Map<string, boolean>();
  const visible = (name: string, reader: string, scheme: 'light' | 'dark') => {
    // reader = file, or file + U+0001 + scope key for a class-scoped inline read
    const file = reader.split('\u0001')[0];
    return (defs.get(name) ?? [])
      .filter(
        (d) =>
          (d.file === null ||
            d.file === file ||
            inherited(name, file, d.file) ||
            (!!d.chain && inChain(d.chain, d.file, scopeOf(reader)))) &&
          (d.scheme === 'both' || d.scheme === scheme),
      )
      .map((d) => d.value)
      .filter((v) => !NON_VALUE.test(v));
  };
  const defined = (name: string, file: string, scheme: 'light' | 'dark', stack: Set<string>): boolean => {
    if (runtime.has(name)) return true;
    const key = `${scheme}\u0000${file}\u0000${name}`;
    if (memo.has(key)) return memo.get(key) as boolean;
    if (stack.has(name)) return false;
    const next = new Set([...stack, name]);
    const ok = visible(name, file, scheme).some((v) => missingIn(v, file, scheme, next).length === 0);
    if (!stack.size) memo.set(key, ok);
    return ok;
  };
  const missingIn = (value: string, file: string, scheme: 'light' | 'dark', stack: Set<string>): string[] =>
    varCalls(value).flatMap(({ name, fallback }) => {
      if (defined(name, file, scheme, stack)) return [];
      if (fallback !== null) return missingIn(fallback, file, scheme, stack);
      // Defined only by values that end in host names: report those host names (the actionable root).
      const values = stack.has(name) ? [] : visible(name, file, scheme);
      const roots = values.flatMap((v) => missingIn(v, file, scheme, new Set([...stack, name])));
      return roots.length ? roots : [name];
    });
  return (value: string, file: string): string[] => [
    ...new Set([...missingIn(value, file, 'light', new Set()), ...missingIn(value, file, 'dark', new Set())]),
  ];
};

/** Specificity [ids, classes|attrs|pseudo-classes, types|pseudo-elements]. */
type Spec = [number, number, number];
const addSpec = (a: Spec, b: Spec): Spec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cmpSpec = (a: Spec, b: Spec) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const LEGACY_PSEUDO_ELEMENTS = new Set(['before', 'after', 'first-line', 'first-letter']);

/**
 * One compound: its matching tokens (alternatives when it holds :is()/:where()), pseudo-element and specificity.
 * `local`: a CSS-module sheet, whose own classes are hashed per sheet (tokens `.<sheet>|name`); `:global()` unwraps.
 */
type Compound = { alternatives: string[][]; pseudoEl: string; spec: Spec };
const parseCompound = (text: string, local = ''): Compound => {
  let alternatives: string[][] = [[]];
  let pseudoEl = '';
  let spec: Spec = [0, 0, 0];
  const push = (token: string) => {
    alternatives = alternatives.map((alt) => [...alt, token]);
  };
  let i = 0;
  const readIdent = () => {
    const m = /^[\w-]+/.exec(text.slice(i)) ?? [''];
    i += m[0].length;
    return m[0];
  };
  const readParens = () => {
    let depth = 0;
    const from = i;
    for (; i < text.length; i += 1) {
      if (text[i] === '(') depth += 1;
      else if (text[i] === ')' && --depth === 0) {
        i += 1;
        break;
      }
    }
    return text.slice(from + 1, i - 1);
  };
  while (i < text.length) {
    const ch = text[i];
    if (ch === '.' || ch === '#') {
      i += 1;
      const name = readIdent();
      push(ch === '.' && local ? `.${local}|${name}` : ch + name);
      spec = addSpec(spec, ch === '#' ? [1, 0, 0] : [0, 1, 0]);
    } else if (ch === '[') {
      const end = text.indexOf(']', i);
      push(text.slice(i, end + 1).replace(/["'\s]/g, ''));
      spec = addSpec(spec, [0, 1, 0]);
      i = end + 1;
    } else if (ch === ':') {
      const element = text[i + 1] === ':';
      i += element ? 2 : 1;
      const name = readIdent().toLowerCase();
      const args = text[i] === '(' ? readParens() : null;
      if (element || LEGACY_PSEUDO_ELEMENTS.has(name)) {
        pseudoEl = `::${name}${args === null ? '' : `(${args})`}`;
        spec = addSpec(spec, [0, 0, 1]);
      } else if (args !== null && name === 'global') {
        const inner = parseCompound(args);
        spec = addSpec(spec, inner.spec);
        alternatives = alternatives.flatMap((alt) => inner.alternatives.map((opt) => [...alt, ...opt]));
        pseudoEl ||= inner.pseudoEl;
      } else if (args !== null && ['not', 'is', 'has', 'where'].includes(name)) {
        const parts = splitTop(args).map((part) => parseSelector(part, local));
        if (name !== 'where') {
          spec = addSpec(
            spec,
            parts.map((p) => p.spec).reduce((a, b) => (cmpSpec(a, b) >= 0 ? a : b), [0, 0, 0]),
          );
        }
        // :not() excludes (dropped: an override that skips some variants still covers the rest); :has() is a
        // requirement the read's element must meet too (kept as a token); :is()/:where() hold alternatives.
        if (name === 'has') push(`:has(${args.replace(/\s+/g, '')})`);
        if (name === 'is' || name === 'where') {
          const options = parts.flatMap((p) => p.alternatives.map((alt) => alt.subject));
          alternatives = alternatives.flatMap((alt) => options.map((opt) => [...alt, ...opt]));
        }
      } else {
        push(`:${name}${args === null ? '' : `(${args})`}`);
        spec = addSpec(spec, [0, 1, 0]);
      }
    } else if (ch === '*') {
      i += 1;
    } else if (/[\w-]/.test(ch)) {
      push(readIdent().toLowerCase());
      spec = addSpec(spec, [0, 0, 1]);
    } else i += 1;
  }
  return { alternatives, pseudoEl, spec };
};

/** Compounds of a complex selector (combinators dropped). */
const compoundsOf = (selector: string): string[] => {
  const out: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of selector) {
    if (ch === '(' || ch === '[') depth += 1;
    if (ch === ')' || ch === ']') depth -= 1;
    if (depth === 0 && /[\s>+~]/.test(ch)) {
      if (current) out.push(current);
      current = '';
    } else current += ch;
  }
  if (current) out.push(current);
  return out;
};

/** A complex selector as the gate matches it: subject tokens, ancestor tokens (root/body scope dropped), specificity. */
/** `structural`: tokens of MUI-owned wrapper ancestors, dropped from `ancestors` (see `overrides` for when they count). */
type Parsed = {
  alternatives: { subject: string[]; ancestors: string[]; structural: string[] }[];
  pseudoEl: string;
  spec: Spec;
};
/**
 * One element, two names: a component that renders MUI's class names AND its own data-slot attributes on the same node.
 * Each entry names the source that proves it (checked by a test); tokens are canonicalised to the MUI names.
 */
const SAME_ELEMENT: { evidence: { file: string; contains: string[] }; when: string; map: Record<string, string> }[] = [
  {
    evidence: {
      file: 'src/core/Pagination/Pagination.tsx',
      contains: [
        "'MuiPaginationItem-root',",
        "item.selected && 'Mui-selected'",
        "data-slot={'pagination-item'}",
        "data-selected={item.selected ? '' : undefined}",
      ],
    },
    when: '[data-slot=pagination-item]',
    map: { '[data-slot=pagination-item]': '.MuiPaginationItem-root', '[data-selected]': '.Mui-selected' },
  },
  {
    // The own-core picker field root always carries both MUI X names (outlined is the only variant it renders).
    evidence: {
      file: 'src/core/DatePicker/DateField.tsx',
      contains: [
        "const pickersInput = 'MuiPickersInputBase-';",
        "pickersInput + 'root',",
        "'MuiPickersOutlinedInput-root',",
      ],
    },
    when: '.MuiPickersInputBase-root',
    map: { '.MuiPickersInputBase-root': '.MuiPickersOutlinedInput-root' },
  },
  {
    // …and its outline is a <fieldset> element.
    evidence: {
      file: 'src/core/DatePicker/DateField.tsx',
      contains: ['<fieldset aria-hidden="true" className="MuiPickersOutlinedInput-notchedOutline"'],
    },
    when: '.MuiPickersOutlinedInput-notchedOutline',
    map: { fieldset: '.MuiPickersOutlinedInput-notchedOutline' },
  },
  {
    // The own-core Slider root carries both its slot and MUI's root class.
    evidence: { file: 'src/core/Slider/Slider.tsx', contains: ["data-slot={'slider'}", "'MuiSlider-root',"] },
    when: '[data-slot=slider]',
    map: { '[data-slot=slider]': '.MuiSlider-root' },
  },
  // Every own-core MuiInputBase-root is outlined: the three text-field frames emit both names (checked below).
  ...['InputTextField', 'TextFieldFrame', 'SelectTextField'].map((name) => ({
    evidence: {
      file: `src/primitives/react/TextField/${name}.tsx`,
      contains: ["'MuiInputBase-root',", "'MuiOutlinedInput-root',"],
    },
    when: '.MuiInputBase-root',
    map: { '.MuiInputBase-root': '.MuiOutlinedInput-root' },
  })),
];
const canonical = (tokens: string[]): string[] =>
  SAME_ELEMENT.reduce(
    (acc, { when, map }) => (acc.includes(when) ? [...new Set(acc.map((t) => map[t] ?? t))] : acc),
    tokens,
  );

const parseSelector = (selector: string, local = ''): Parsed => {
  // CSS modules: a bare `:global` / `:local` compound switches the mode for the rest of the selector.
  let mode = local;
  const compounds = compoundsOf(selector).flatMap((text) => {
    if (text === ':global' || text === ':local') {
      mode = text === ':global' ? '' : local;
      return [];
    }
    return [{ text, parsed: parseCompound(text, mode) }];
  });
  const spec = compounds.reduce<Spec>((acc, c) => addSpec(acc, c.parsed.spec), [0, 0, 0]);
  const last = compounds.at(-1);
  if (!last) return { alternatives: [], pseudoEl: '', spec };
  const scoped = compounds.slice(0, -1).filter((c) => !GLOBAL_SCOPE.test(c.text));
  // Root/body scope does not narrow the match. MUI-owned wrappers are the component's own structural DOM: kept apart
  // as `structural`, because they narrow nothing only for reads of the same component (`overrides`). An ancestor
  // :is()/:where() holds alternatives: each combination is its own chain.
  type Chain = { ancestors: string[]; structural: string[] };
  const chains = scoped.reduce<Chain[]>(
    (acc, c) =>
      acc.flatMap((chain) =>
        c.parsed.alternatives.map((option) => {
          const tokens = canonical(option);
          return tokens.some((t) => t.startsWith('.Mui'))
            ? { ancestors: chain.ancestors, structural: [...chain.structural, ...tokens] }
            : { ancestors: [...chain.ancestors, ...tokens], structural: chain.structural };
        }),
      ),
    [{ ancestors: [], structural: [] }],
  );
  return {
    alternatives: last.parsed.alternatives.flatMap((subject) =>
      chains.map((chain) => ({ subject: canonical(subject), ...chain })),
    ),
    pseudoEl: last.parsed.pseudoEl,
    spec,
  };
};

/** Shorthand -> longhands an override may set instead (both directions count as the same property). */
const LONGHANDS: Record<string, string[]> = {
  background: ['background-color', 'background-image'],
  border: ['border-color'],
  outline: ['outline-color'],
  'border-top': ['border-top-color'],
  'border-right': ['border-right-color'],
  'border-bottom': ['border-bottom-color'],
  'border-left': ['border-left-color'],
};
const sameProperty = (a: string, b: string) =>
  a === b || (LONGHANDS[a]?.includes(b) ?? false) || (LONGHANDS[b]?.includes(a) ?? false);

/** One declaration under one default-look selector. */
type Entry = {
  file: string;
  order: number;
  prop: string;
  value: string;
  selector: string;
  parsed: Parsed;
  conditional: boolean;
};
const entriesOf = (sheets: Sheet[]): Entry[] => {
  const out: Entry[] = [];
  let order = 0;
  for (const { file, css } of sheets) {
    postcss.parse(stripCssComments(css)).walkDecls((decl) => {
      order += 1;
      if (decl.prop.startsWith('--')) return;
      const rule = decl.parent?.type === 'rule' ? (decl.parent as postcss.Rule) : null;
      if (!rule) return;
      let conditional = false;
      for (let node = rule.parent; node && node.type !== 'root'; node = node.parent as postcss.Container) {
        if (node.type === 'atrule' && (node as postcss.AtRule).name !== 'layer') conditional = true;
      }
      for (const one of splitTop(rule.selector)) {
        if (!selectorInDefault(one)) continue;
        const selector = one.replace(/\s+/g, ' ');
        out.push({
          file,
          order,
          prop: decl.prop.toLowerCase(),
          value: decl.value,
          selector,
          parsed: parseSelector(selector, file.endsWith('.module.scss') ? file : ''),
          conditional: conditional || selector.includes('data-color-scheme'),
        });
      }
    });
  }
  return out;
};

const subset = (small: string[], big: string[]) => small.every((token) => big.includes(token));
/**
 * A read's element that always renders inside a MUI wrapper (proven by source): an override scoped under that wrapper
 * covers it. `token` is the class as written in `file` (module classes are matched as that sheet's own).
 */
type AlwaysInside = {
  file: string;
  token: string;
  wrappers: string[];
  evidence: { file: string; contains: string[] }[];
};
const ALWAYS_INSIDE: AlwaysInside[] = [
  {
    // Drawer renders its `.drawer` div as the only child of the primitive's MuiDrawer-paper.
    file: 'src/core/Drawer/Drawer.module.scss',
    token: '.drawer',
    wrappers: ['.MuiDrawer-paper', ':has(>.drawer)'],
    evidence: [
      { file: 'src/core/Drawer/Drawer.tsx', contains: ['<div className={classNames(styles.drawer,'] },
      { file: 'src/primitives/react/Drawer/Drawer.tsx', contains: ["'MuiDrawer-paper',", '{children}'] },
    ],
  },
];
const insideOf = (b: Entry, chain: string[], table: AlwaysInside[]) =>
  table.flatMap(({ file, token, wrappers }) => {
    if (file !== b.file) return [];
    const local = file.endsWith('.module.scss') && token.startsWith('.') ? `.${file}|${token.slice(1)}` : token;
    return chain.includes(local) || chain.includes(token) ? wrappers : [];
  });
/** Does override `o` win over read `b` for every element `b` matches (cascade approximation)? */
const overrides = (o: Entry, b: Entry, alwaysInside: AlwaysInside[] = ALWAYS_INSIDE): boolean => {
  if (o.conditional || !sameProperty(o.prop, b.prop) || o.parsed.pseudoEl !== b.parsed.pseudoEl) return false;
  const sameSheet = o.file === b.file;
  const bySpec = cmpSpec(o.parsed.spec, b.parsed.spec);
  if (bySpec < 0 || (bySpec === 0 && !(sameSheet && o.order > b.order))) return false;
  return b.parsed.alternatives.every((bAlt) => {
    const chain = [...bAlt.subject, ...bAlt.ancestors, ...bAlt.structural];
    const reach = [...bAlt.ancestors, ...bAlt.structural, ...insideOf(b, chain, alwaysInside)];
    return o.parsed.alternatives.some(
      (oAlt) =>
        oAlt.subject.length > 0 &&
        subset(oAlt.subject, bAlt.subject) &&
        subset(oAlt.ancestors, bAlt.ancestors) &&
        // An override's MUI wrapper ancestor narrows it (R1-26 F4, C4 TagList): the read's own chain must carry that
        // wrapper, or its element must always sit inside it (ALWAYS_INSIDE).
        subset(oAlt.structural, reach),
    );
  });
};

/**
 * Debt rows `<file> :: <selector> :: <property> :: <--name>` with counts: a real property, under a selector that applies
 * in the default look, whose var() chain ends in an undefined name, and that no unconditional default-look override for
 * the same subject + property (higher specificity, or same specificity later in the same sheet) resolves.
 */
/** A var() read in a product TSX inline style (inline style wins over every sheet rule: no override clears it). */
type InlineRead = { file: string; prop: string; value: string; scope?: ClassScope };
const debtOf = (
  sheets: Sheet[],
  defs: Map<string, Def[]>,
  runtime: Set<string>,
  inline: InlineRead[] = [],
  inherits: Inherits = INHERITS,
  alwaysInside: AlwaysInside[] = ALWAYS_INSIDE,
): Map<string, number> => {
  // An inline read is resolved as its own reader (file + element classes), so scoped definitions stay per element.
  const readerOf = (read: InlineRead) =>
    read.scope?.length ? `${read.file}\u0001${JSON.stringify(read.scope)}` : read.file;
  const scopes = new Map(inline.map((read) => [readerOf(read), read.scope ?? []]));
  const missing = unresolved(defs, runtime, inherits, (reader) => scopes.get(reader) ?? []);
  const entries = entriesOf(sheets);
  const resolving = new Map<string, Entry[]>();
  const reads: { entry: Entry; names: string[] }[] = [];
  for (const entry of entries) {
    const names = [...new Set(missing(entry.value, entry.file))];
    if (names.length) reads.push({ entry, names });
    else resolving.set(entry.prop, [...(resolving.get(entry.prop) ?? []), entry]);
  }
  const shorthandOf = (prop: string) => Object.keys(LONGHANDS).filter((s) => LONGHANDS[s].includes(prop));
  const rows = new Map<string, number>();
  for (const { entry, names } of reads) {
    const candidates = [entry.prop, ...(LONGHANDS[entry.prop] ?? []), ...shorthandOf(entry.prop)].flatMap(
      (p) => resolving.get(p) ?? [],
    );
    if (candidates.some((o) => overrides(o, entry, alwaysInside))) continue;
    for (const name of names) {
      const key = `${entry.file} :: ${entry.selector} :: ${entry.prop} :: ${name}`;
      rows.set(key, (rows.get(key) ?? 0) + 1);
    }
  }
  for (const read of inline) {
    for (const name of missing(read.value, readerOf(read))) {
      if (name.includes('\u0000')) continue; // a name built at run time: unknown statically
      const key = `${read.file} :: style :: ${read.prop} :: ${name}`;
      rows.set(key, (rows.get(key) ?? 0) + 1);
    }
  }
  return rows;
};

/** Fake Vanguard names for fixtures, built by interpolation so the registry's source scanners never see them as reads. */
const DL = `--${'dl'}-`;
const VGK = `--${'vgk'}-`;

describe('hostless fixtures', () => {
  test('var() calls: nested functions, fallbacks, empty fallback', () => {
    expect(varCalls('calc(var(--a) + var(--b, 2px)) var(--c,)')).toEqual([
      { name: '--a', fallback: null },
      { name: '--b', fallback: ' 2px' },
      { name: '--c', fallback: '' },
    ]);
    expect(varCalls('var(--a, var(--b, rgb(0 0 0)))')).toEqual([{ name: '--a', fallback: ' var(--b, rgb(0 0 0))' }]);
  });

  test('scope: classic-only and other-overlay rules do not apply in the default look', () => {
    expect(appliesInDefault('.x')).toBe(true);
    expect(appliesInDefault(`body[${ATTR}] .x`)).toBe(true);
    expect(appliesInDefault(`body[${ATTR}='shadcn'] .x`)).toBe(true);
    expect(appliesInDefault(`body:not([${ATTR}]) .x`)).toBe(false);
    expect(appliesInDefault(`body[${ATTR}='other'] .x, body:not([${ATTR}]) .y`)).toBe(false);
    expect(appliesInDefault(`body[${ATTR}='other'] .x, .y`)).toBe(true);
  });

  test('global scope: root, body and body[attr] selectors; class selectors are local', () => {
    expect(isGlobal(':root')).toBe(true);
    expect(isGlobal(`body[${ATTR}='shadcn']`)).toBe(true);
    expect(isGlobal(`:root[data-color-scheme='dark'] body[${ATTR}]`)).toBe(true);
    expect(isGlobal('.x')).toBe(false);
    expect(isGlobal(`body[${ATTR}] .x`)).toBe(false);
  });

  test('host theme names never count as runtime definitions', () => {
    expect(
      ['--fn-bg', '--button-primary-text-color', '--Paper-overlay', '--p500', '--a2-500', '--n200-rgb'].every((n) =>
        HOST_NAME.test(n),
      ),
    ).toBe(true);
    expect([`${VGK}x`, `${DL}hi-fill`, '--modal-width', '--card-motion-y'].some((n) => HOST_NAME.test(n))).toBe(false);
  });

  test('TSX (R1-24 F6): inline style reads are scanned; only writes that reach an element define a name', () => {
    const source = `
      const NAME = '--set-ink';
      const demo = { '--unused-ink': '#fff' };
      const cast = { '--cast-ink': 'red' } as React.CSSProperties;
      const used = { '--used-ink': 'red' };
      const cfg = { shellStyle: { '--shell-ink': 'red' } };
      const statusMap = { '--fn-bg': 'neutral' };
      export const A = ({ c }: { c: string }) => (
        <div style={used} ref={(el) => el?.style.setProperty(NAME, '1')}>
          <span style={{ color: 'var(--missing-brand-ink)', '--inline-ink': 'red', background: \`var(--fb-ink, \${c})\` }} />
          <i style={{ borderColor: 'var(--set-ink)', outlineColor: 'var(--unused-ink)' }} />
        </div>
      );`;
    const layout = `export const layoutCss = { '--layout-gap': '8px' };
      export const Icon = ({ w, tone }: { w?: number; tone: string }) => {
        const vars: Record<string, string> = {};
        if (w) vars['--icon-size'] = \`\${w}px\`;
        return <svg style={{ ...(vars as CSSProperties), fill: \`var(--\${tone})\` }} />;
      };`;
    const panel = `import { layoutCss } from './layout';
      export const P = () => <div style={{ ...layoutCss }} />;`;
    const tsx = scanTsx([
      { file: 'src/f.tsx', text: source },
      { file: 'src/layout.tsx', text: layout },
      { file: 'src/panel.tsx', text: panel },
    ]);
    expect([...tsx.runtime].sort()).toEqual([
      '--cast-ink',
      '--icon-size',
      '--inline-ink',
      '--layout-gap',
      '--set-ink',
      '--shell-ink',
      '--used-ink',
    ]);
    const sheets = [{ file: 'src/s.scss', css: '.x { color: var(--demo-ink); }' }];
    const rows = debtOf(sheets, definitionsOf(sheets), tsx.runtime, tsx.reads);
    expect([...rows.keys()].sort()).toEqual([
      'src/f.tsx :: style :: color :: --missing-brand-ink',
      'src/f.tsx :: style :: outlineColor :: --unused-ink',
      'src/s.scss :: .x :: color :: --demo-ink',
    ]);
  });

  test("TSX (R1-26 F3): a <Text color> prop is an inline color read, with the default look's muted/foreground fallbacks", () => {
    const source = `
      export const S = ({ c }: { c: string }) => (
        <div>
          <Text color={'var(--fn-fg-on-dark)'}>a</Text>
          <Text color="--brand-ink">b</Text>
          <Text color={'--fn-fg-light'}>c</Text>
          <Text color={'--fn-fg'}>d</Text>
          <Text color={c}>e</Text>
          <Text color="#fff">f</Text>
          <Other color="--other-ink" />
        </div>
      );`;
    const tsx = scanTsx([{ file: 'src/s.tsx', text: source }]);
    const sheets = [
      { file: 'src/t.scss', css: `body[${ATTR}] { --vanguard-text-muted: grey; --vanguard-text-foreground: black; }` },
    ];
    expect([...debtOf(sheets, definitionsOf(sheets), tsx.runtime, tsx.reads).keys()].sort()).toEqual([
      'src/s.tsx :: style :: color :: --brand-ink',
      'src/s.tsx :: style :: color :: --fn-fg-on-dark',
    ]);
  });

  test("TSX: a <Text color> read sees what Text's own sheet defines on .rc-text (same element); other elements do not", () => {
    const source = `
      export const S = () => (
        <div>
          <Text color={'--fn-fg-light'}>a</Text>
          <Text color={'--fn-fg'}>b</Text>
          <span style={{ color: 'var(--vanguard-text-muted)' }} />
        </div>
      );`;
    const tsx = scanTsx([{ file: 'src/s.tsx', text: source }]);
    const sheets = [
      {
        file: 'src/core/Text/Text.scss',
        css: `:where(body[${ATTR}]) .rc-text { --vanguard-text-muted: var(--t-muted, grey); --vanguard-text-foreground: black; }`,
      },
    ];
    expect([...debtOf(sheets, definitionsOf(sheets), tsx.runtime, tsx.reads).keys()].sort()).toEqual([
      'src/s.tsx :: style :: color :: --vanguard-text-muted',
    ]);
  });

  test("TSX: a descendant-chain definition applies when the classes sit on the reader's ancestors in order; a proven slot prop places its JSX inside the chain", () => {
    const sheet = 'src/c/C.module.scss';
    const slots: Slot[] = [
      {
        component: 'Box',
        prop: 'description',
        scope: [
          { sheet, classes: ['frame'] },
          { sheet, classes: ['body'] },
          { sheet, classes: ['description'] },
        ],
        evidence: [],
      },
    ];
    const ink = `color="var(--c-ink, var(--n700))"`;
    const imp = `import styles from './C.module.scss';`;
    const tsx = scanTsx(
      [
        { file: 'src/c/A.tsx', text: `export const A = () => <Box description={<div><Text ${ink}>a</Text></div>} />;` },
        { file: 'src/c/B.tsx', text: `export const B = () => <Box title={<Text ${ink}>b</Text>} />;` },
        { file: 'src/c/D.tsx', text: `export const D = () => <Other description={<Text ${ink}>d</Text>} />;` },
        {
          file: 'src/c/E.tsx',
          text: `${imp} export const E = () => <div className={styles.description}><div className={styles.body}><b className={styles.frame}><Text ${ink}>e</Text></b></div></div>;`,
        },
        {
          file: 'src/c/F.tsx',
          text: `${imp} export const F = () => <div className={styles.frame}><div className={styles.body}><p className={styles.description}><Text ${ink}>f</Text></p></div></div>;`,
        },
      ],
      slots,
    );
    const sheets = [{ file: sheet, css: `body[${ATTR}] .frame .body .description { --c-ink: var(--host-ink, red); }` }];
    expect([...debtOf(sheets, definitionsOf(sheets), tsx.runtime, tsx.reads).keys()].sort()).toEqual([
      'src/c/B.tsx :: style :: color :: --n700',
      'src/c/D.tsx :: style :: color :: --n700',
      'src/c/E.tsx :: style :: color :: --n700',
    ]);
  });

  test('SLOTS: each slot prop renders inside its declared elements (source proof)', () => {
    for (const { evidence } of SLOTS) {
      for (const { file, contains } of evidence) {
        const text = fs.readFileSync(path.join(repoRoot, file), 'utf8');
        for (const needle of contains) expect(text, file).toContain(needle);
      }
    }
  });

  test('TEXT_ROOT: Text puts rc-text and its inline style on one element in every render branch (source proof)', () => {
    const text = fs.readFileSync(path.join(repoRoot, TEXT_ROOT.file), 'utf8');
    for (const needle of TEXT_ROOT.contains) expect(text).toContain(needle);
    // as many styled roots as classed roots
    expect(text.match(/style=\{getStyles\(\)\}/g)?.length).toBe(text.match(/getClasses\(\)\)?\}/g)?.length);
  });

  test('TSX: a <Text color> or style value named by an identifier is read through its const string, both arms of ?: and a same-file function return', () => {
    const source = `
      const ink = 'var(--id-ink)';
      const tail = \`var(--id-tail)\`;
      const fixed = 'var(--id-ok, red)';
      const pick = (on: boolean) => (on ? 'var(--id-on)' : ink);
      const classicInk = useHasDesignLanguageAttribute() ? 'var(--id-ok, red)' : 'var(--id-classic)';
      export const S = ({ on }: { on: boolean }) => {
        const local = 'var(--id-local)' as const;
        const designLanguage = useHasDesignLanguageAttribute();
        return (
          <div style={{ color: ink, background: on ? local : 'var(--id-else)', borderColor: fixed }}>
            <Text color={ink}>a</Text>
            <Text color={tail}>b</Text>
            <Text color={on ? '--id-cond' : fixed}>c</Text>
            <Text color={pick(on)}>d</Text>
            <Text color={classicInk}>e</Text>
            <Text color={designLanguage ? undefined : '--id-classic2'}>f</Text>
            <Text color={!designLanguage ? '--id-classic3' : '--id-dl'}>g</Text>
          </div>
        );
      };`;
    const tsx = scanTsx([{ file: 'src/s.tsx', text: source }]);
    expect([...debtOf([], definitionsOf([]), tsx.runtime, tsx.reads).keys()].sort()).toEqual([
      'src/s.tsx :: style :: background :: --id-else',
      'src/s.tsx :: style :: background :: --id-local',
      'src/s.tsx :: style :: color :: --id-cond',
      // the default look has the design-language attribute: only the flag's true arm runs
      'src/s.tsx :: style :: color :: --id-dl',
      'src/s.tsx :: style :: color :: --id-ink',
      'src/s.tsx :: style :: color :: --id-on',
      'src/s.tsx :: style :: color :: --id-tail',
    ]);
  });

  test('TSX: the <Text color> scan mirrors Text.tsx (proof)', () => {
    const text = fs.readFileSync(path.join(repoRoot, 'src/core/Text/Text.tsx'), 'utf8');
    for (const needle of [
      'const parsedColor = parseCssVariable(color);',
      "styles.color = 'var(--fn-fg, var(--vanguard-text-foreground))';",
      "parsedColor === 'var(--fn-fg-light)' || parsedColor === 'var(--fn-fg-lightest)'",
      "styles.color = parsedColor.replace(')', ', var(--vanguard-text-muted))');",
    ]) {
      expect(text).toContain(needle);
    }
  });

  test('CLASS_ON_ROOT components put className and style on the same root element (source proof)', () => {
    for (const { file, contains } of CLASS_ON_ROOT) {
      const text = fs.readFileSync(path.join(repoRoot, file), 'utf8');
      for (const needle of contains) expect(text, file).toContain(needle);
    }
  });

  test('TSX: the default-look hook excludes inline values used only by the two older looks', () => {
    const source = `
      import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
      export const S = ({ unknown }) => {
        return <div style={{
          backgroundColor: useIsDefaultVanguardLook() ? 'var(--default-fill)' : 'var(--legacy-fill)',
          color: !useIsDefaultVanguardLook() ? 'var(--legacy-ink)' : 'var(--default-ink)',
          borderColor: unknown ? 'var(--maybe-first)' : 'var(--maybe-second)',
        }} />;
      };`;
    const shadowsHook = `${source}
      export const T = (useIsDefaultVanguardLook: () => boolean) =>
        <div style={{ color: useIsDefaultVanguardLook() ? 'var(--shadow-first)' : 'var(--shadow-second)' }} />;`;
    expect(scanTsx([{ file: 'src/s.tsx', text: source }]).reads.map((read) => read.value)).toEqual([
      'var(--default-fill)',
      'var(--default-ink)',
      'var(--maybe-first)',
      'var(--maybe-second)',
    ]);
    const shadowReads = scanTsx([{ file: 'src/s.tsx', text: shadowsHook }]).reads.map((read) => read.value);
    expect(shadowReads).toContain('var(--shadow-first)');
    expect(shadowReads).toContain('var(--shadow-second)');
  });

  test("TSX: an inline read sees its own module sheet's definition when the element or a JSX ancestor carries that class", () => {
    const source = `
      import styles from './K.module.scss';
      export const K = () => (
        <div className={cx(styles.box, 'x')} style={{ background: 'var(--k-base)' }}>
          <span style={{ color: 'var(--k-base)' }} />
        </div>
      );
      export const L = () => <i style={{ outlineColor: 'var(--k-base)' }} />;
      export const M = () => <b className={styles.other} style={{ borderColor: 'var(--k-base)' }} />;
      export const N = () => <u className={styles.lineBox} style={{ caretColor: 'var(--k-narrow)' }} />;
      export const O = ({ on }) => (
        <p className={cx(on && styles.box, on ? styles.box : '', { [styles.box]: on })}>
          <q style={{ columnRuleColor: 'var(--k-base)' }} />
        </p>
      );`;
    const tsx = scanTsx([{ file: 'src/k/K.tsx', text: source }]);
    const sheets = [
      {
        file: 'src/k/K.module.scss',
        css: `.box { --k-base: var(--host-x, red); }
              body[${ATTR}] .line-box.narrow { --k-narrow: red; }
              .other { --k-o: red; }`,
      },
    ];
    expect([...debtOf(sheets, definitionsOf(sheets), tsx.runtime, tsx.reads).keys()].sort()).toEqual([
      'src/k/K.tsx :: style :: borderColor :: --k-base',
      'src/k/K.tsx :: style :: caretColor :: --k-narrow',
      // a class applied only on a condition never scopes
      'src/k/K.tsx :: style :: columnRuleColor :: --k-base',
      'src/k/K.tsx :: style :: outlineColor :: --k-base',
    ]);
  });

  test('INHERITS: a reader sheet sees the listed names a proven ancestor sheet defines on its own elements', () => {
    const sheets = [
      { file: 'src/root.scss', css: '.root-stacked { --stack-top: 8px; --other: 1px; }' },
      { file: 'src/panel.scss', css: '.panel { top: var(--stack-top); left: var(--other); }' },
    ];
    const rowsWith = (inherits: Inherits) =>
      [...debtOf(sheets, definitionsOf(sheets), new Set(), [], inherits).keys()].sort();
    expect(rowsWith([])).toEqual([
      'src/panel.scss :: .panel :: left :: --other',
      'src/panel.scss :: .panel :: top :: --stack-top',
    ]);
    expect(
      rowsWith([{ reader: 'src/panel.scss', definer: 'src/root.scss', names: ['--stack-top'], proof: 'x' }]),
    ).toEqual(['src/panel.scss :: .panel :: left :: --other']);
  });

  test('INHERITS entries name a render proof that exists and names both sheets', () => {
    for (const { reader, definer, proof } of INHERITS) {
      const text = fs.readFileSync(path.join(repoRoot, proof), 'utf8');
      expect(text, proof).toContain(path.basename(reader));
      expect(text, proof).toContain(path.basename(definer));
    }
  });

  test('schemes and keywords (R1-24 F5): a dark-only or `initial` definition does not resolve a light read', () => {
    const sheets = [
      {
        file: 'src/s.scss',
        css: `:root[data-color-scheme="dark"] { --dark-ink: red; }
              @media (prefers-color-scheme: dark) { :root { --media-ink: red; } }
              @media (width < 768px) { :root { --narrow-ink: red; } }
              :root { --init-ink: initial; --pair-ink: black; }
              :root[data-color-scheme='dark'] { --pair-ink: white; --light-gap: white; }
              .x { color: var(--dark-ink); background-color: var(--media-ink); border-color: var(--narrow-ink);
                   outline-color: var(--init-ink); caret-color: var(--pair-ink); fill: var(--light-gap); }`,
      },
    ];
    expect([...debtOf(sheets, definitionsOf(sheets), new Set()).keys()].sort()).toEqual(
      [
        'src/s.scss :: .x :: color :: --dark-ink',
        'src/s.scss :: .x :: background-color :: --media-ink',
        'src/s.scss :: .x :: border-color :: --narrow-ink',
        'src/s.scss :: .x :: outline-color :: --init-ink',
        'src/s.scss :: .x :: fill :: --light-gap',
      ].sort(),
    );
  });

  describe('cascade: a default-look override for the same subject + property clears a base read', () => {
    const tokens = { file: 'tokens.css', css: `body[${ATTR}] { ${DL}ok: red; }` };
    const rowsOf = (css: string) => {
      const sheets = [tokens, { file: 'src/m.scss', css }];
      return [...debtOf(sheets, definitionsOf(sheets), new Set()).keys()].sort();
    };

    test('(a) base read + shadcn override with host-first fallback: cleared', () => {
      expect(
        rowsOf(`.panel { background-color: var(--host-bg); }
                body[${ATTR}='shadcn'] .panel { background-color: var(--host-bg, var(${DL}ok)); }`),
      ).toEqual([]);
    });

    test('(b) override on a different property: not cleared', () => {
      expect(
        rowsOf(`.card { background-color: var(--host-bg); }
                body[${ATTR}='shadcn'] .card { color: var(--host-fg, var(${DL}ok)); }`),
      ).toEqual(['src/m.scss :: .card :: background-color :: --host-bg']);
    });

    test('(c) override only under the dark scheme: still debt (light)', () => {
      expect(
        rowsOf(`.thumb { background-color: var(--host-bg); }
                :root[data-color-scheme='dark'] body[${ATTR}='shadcn'] .thumb { background-color: var(${DL}ok); }
                @media (prefers-color-scheme: dark) { body[${ATTR}='shadcn'] .thumb { background-color: var(${DL}ok); } }`),
      ).toEqual(['src/m.scss :: .thumb :: background-color :: --host-bg']);
    });

    test('lower specificity, other subject, other pseudo-element, unresolved override: not cleared', () => {
      expect(
        rowsOf(`.list .row { color: var(--host-a); }
                .row { color: var(${DL}ok); }
                .x { color: var(--host-b); }
                body[${ATTR}] .y { color: var(${DL}ok); }
                .sw::before { color: var(--host-c); }
                body[${ATTR}] .sw { color: var(${DL}ok); }
                .z { color: var(--host-d); }
                body[${ATTR}] .z { color: var(--host-e); }`),
      ).toEqual(
        [
          'src/m.scss :: .list .row :: color :: --host-a',
          'src/m.scss :: .sw::before :: color :: --host-c',
          'src/m.scss :: .x :: color :: --host-b',
          'src/m.scss :: .z :: color :: --host-d',
          'src/m.scss :: body[data-design-language] .z :: color :: --host-e',
        ].sort(),
      );
    });

    test('override reaching the subject through a narrower ancestor chain or :is() alternative, shorthand read: cleared', () => {
      expect(
        rowsOf(`.rc-modal .modal-content { background: var(--host-bg); }
                .rc-modal:not(.full) { }
                body[${ATTR}='shadcn'] .rc-modal:not(.full) > .modal-content:not(:has(.split)) { background-color: var(${DL}ok); }
                .field .MuiOutlinedInput-input { color: var(--host-fg); }
                body[${ATTR}='shadcn'] .field:not(.grey) :is(.MuiOutlinedInput-input, .sections) { color: var(${DL}ok); }`),
      ).toEqual([]);
    });

    test('CSS modules: :global() unwraps, local classes never match another sheet, MUI wrapper ancestors are structural', () => {
      const sheets = [
        tokens,
        { file: 'src/g.scss', css: `.MuiDrawer-paper { background-color: var(--host-bg); }` },
        {
          file: 'src/d.module.scss',
          css: `.drawer { background-color: var(--host-bg); }
                body[${ATTR}='shadcn'] :global(.MuiDrawer-paper):has(> .drawer) > .drawer { background-color: var(${DL}ok); }
                body[${ATTR}='shadcn'] :global(.MuiDrawer-paper):has(> .drawer) { background-color: var(${DL}ok); }`,
        },
        { file: 'src/e.module.scss', css: `.drawer { color: var(--host-fg); }` },
        { file: 'src/f.module.scss', css: `body[${ATTR}] .drawer { color: var(${DL}ok); }` },
      ];
      const drawerInside = [
        { file: 'src/d.module.scss', token: '.drawer', wrappers: ['.MuiDrawer-paper', ':has(>.drawer)'], evidence: [] },
      ];
      expect([...debtOf(sheets, definitionsOf(sheets), new Set(), [], INHERITS, drawerInside).keys()].sort()).toEqual([
        // :has(> .drawer) narrows the override: a bare MUI drawer paper stays debt.
        'src/e.module.scss :: .drawer :: color :: --host-fg',
        'src/g.scss :: .MuiDrawer-paper :: background-color :: --host-bg',
      ]);
    });

    test('a MUI wrapper ancestor narrows the override: a read without it keeps its row, in another component or its own', () => {
      const sheets = [
        tokens,
        {
          file: 'src/core/TagList/Tag/Tag.scss',
          css: `.Tag-container .chip-filled span.rc-text { color: var(--host-fg); }`,
        },
        {
          file: 'src/core/Popover/Popover.scss',
          css: `body[${ATTR}='shadcn'] .MuiPopover-paper span.rc-text { color: var(${DL}ok); }`,
        },
        { file: 'src/core/Drawer/Drawer.scss', css: `.drawer-body span.rc-text { color: var(--host-fg); }` },
        {
          file: 'src/core/Drawer/parts/DrawerShadcn.scss',
          css: `body[${ATTR}='shadcn'] .MuiDrawer-paper span.rc-text { color: var(${DL}ok); }`,
        },
      ];
      expect([...debtOf(sheets, definitionsOf(sheets), new Set()).keys()].sort()).toEqual([
        // R1-26 F4: the own component's read also renders outside the paper unless ALWAYS_INSIDE proves otherwise
        'src/core/Drawer/Drawer.scss :: .drawer-body span.rc-text :: color :: --host-fg',
        'src/core/TagList/Tag/Tag.scss :: .Tag-container .chip-filled span.rc-text :: color :: --host-fg',
      ]);
    });

    test('R1-26 F4: a MUI wrapper in a same-component override does not cover a read that also renders outside it', () => {
      const sheets = [
        tokens,
        {
          file: 'src/core/Panel/Panel.scss',
          css: `.panel .label { color: var(--host-ink); }
                body[${ATTR}='shadcn'] .panel .MuiPopover-paper .label { color: var(${DL}ok); }`,
        },
      ];
      expect([...debtOf(sheets, definitionsOf(sheets), new Set()).keys()]).toEqual([
        'src/core/Panel/Panel.scss :: .panel .label :: color :: --host-ink',
      ]);
    });

    test('ALWAYS_INSIDE: a read whose element always sits in the wrapper is covered by the wrapper-scoped override', () => {
      const sheets = [
        tokens,
        {
          file: 'src/core/Panel/Panel.scss',
          css: `.panel .label { color: var(--host-ink); }
                body[${ATTR}='shadcn'] .MuiPopover-paper .panel .label { color: var(${DL}ok); }`,
        },
      ];
      const inside = [
        { file: 'src/core/Panel/Panel.scss', token: '.panel', wrappers: ['.MuiPopover-paper'], evidence: [] },
      ];
      expect([...debtOf(sheets, definitionsOf(sheets), new Set(), [], INHERITS, inside).keys()]).toEqual([]);
    });

    test('ALWAYS_INSIDE entries are proven by their source', () => {
      for (const { evidence } of ALWAYS_INSIDE) {
        for (const { file, contains } of evidence) {
          const text = fs.readFileSync(path.join(repoRoot, file), 'utf8');
          for (const needle of contains) expect(text, `${file}: ${needle}`).toContain(needle);
        }
      }
    });

    test('SAME_ELEMENT: the text-field frames are the only own-core emitters of MuiInputBase-root', () => {
      const emitters = fs
        .readdirSync(path.join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' })
        .filter((f) => /\.tsx?$/.test(f) && !/(^|\/)_|\.stories\.|\.spec\.|\.test\./.test(f))
        .filter((f) => fs.readFileSync(path.join(repoRoot, 'src', f), 'utf8').includes("'MuiInputBase-root'"))
        .sort();
      expect(emitters).toEqual([
        'primitives/react/TextField/InputTextField.tsx',
        'primitives/react/TextField/SelectTextField.tsx',
        'primitives/react/TextField/TextFieldFrame.tsx',
      ]);
    });

    test('SAME_ELEMENT entries are proven by their source', () => {
      for (const { evidence } of SAME_ELEMENT) {
        const text = fs.readFileSync(path.join(repoRoot, evidence.file), 'utf8');
        for (const needle of evidence.contains) expect(text, `${evidence.file}: ${needle}`).toContain(needle);
      }
    });

    test('same element under two names (SAME_ELEMENT): data-slot override clears the MUI-class read', () => {
      expect(
        rowsOf(`.pagination .MuiPaginationItem-root.Mui-selected { background: var(--host-bg); }
                .pagination .MuiPaginationItem-root { color: var(--host-fg); }
                body[${ATTR}] .pagination [data-slot="pagination-item"][data-selected] { background: var(--host-bg, var(${DL}ok)); }`),
      ).toEqual(['src/m.scss :: .pagination .MuiPaginationItem-root :: color :: --host-fg']);
    });

    test('same element under two names (SAME_ELEMENT): own-core picker field root and its fieldset outline', () => {
      expect(
        rowsOf(`.c .vanguard-input .MuiPickersOutlinedInput-root { background: var(--host-bg); }
                .c .vanguard-input .MuiPickersOutlinedInput-root .MuiPickersOutlinedInput-notchedOutline { border-color: var(--host-brd); }
                .c .MuiPickersOutlinedInput-root .other { color: var(--host-fg); }
                body[${ATTR}='shadcn'] .vanguard-input :is(.MuiInputBase-root.MuiOutlinedInput-root, .MuiPickersInputBase-root.MuiPickersOutlinedInput-root) { background: var(${DL}ok); }
                body[${ATTR}='shadcn'] .vanguard-input :is(.MuiInputBase-root.MuiOutlinedInput-root, .MuiPickersInputBase-root.MuiPickersOutlinedInput-root) fieldset:is(.MuiOutlinedInput-notchedOutline, .MuiPickersOutlinedInput-notchedOutline) { border: 1px solid var(${DL}ok); }`),
      ).toEqual(['src/m.scss :: .c .MuiPickersOutlinedInput-root .other :: color :: --host-fg']);
    });

    test('CSS modules: a bare :global switches the rest of the selector to global names', () => {
      const sheets = [
        tokens,
        {
          file: 'src/p.module.scss',
          css: `.container :global .vanguard-input .field { background: var(--host-bg); }
                                          .container :global .vanguard-input :local .own { color: var(--host-fg); }`,
        },
        {
          file: 'src/i.scss',
          css: `body[${ATTR}='shadcn'] .vanguard-input .field { background: var(${DL}ok); }
                                    body[${ATTR}='shadcn'] .vanguard-input .own { color: var(${DL}ok); }`,
        },
      ];
      expect([...debtOf(sheets, definitionsOf(sheets), new Set()).keys()]).toEqual([
        // :local switches back: .own is the module's own class, which another sheet never matches
        'src/p.module.scss :: .container :global .vanguard-input :local .own :: color :: --host-fg',
      ]);
    });

    test('an ancestor :is() holds alternatives: any one of them can reach the read', () => {
      expect(
        rowsOf(`.c .MuiPickersOutlinedInput-root .MuiPickersOutlinedInput-notchedOutline { border-color: var(--host-brd); }
                .c .x-root .x-outline { border-color: var(--host-x); }
                body[${ATTR}='shadcn'] .c :is(.MuiInputBase-root.MuiOutlinedInput-root, .MuiPickersInputBase-root.MuiPickersOutlinedInput-root) fieldset:is(.MuiOutlinedInput-notchedOutline, .MuiPickersOutlinedInput-notchedOutline) { border: 1px solid var(${DL}ok); }
                body[${ATTR}='shadcn'] .c :is(.y-root, .z-root) .x-outline { border-color: var(${DL}ok); }`),
      ).toEqual(['src/m.scss :: .c .x-root .x-outline :: border-color :: --host-x']);
    });

    test('same specificity: later rule in the same sheet wins, earlier does not', () => {
      expect(rowsOf(`.p { color: var(--host-a); } .p { color: var(${DL}ok); }`)).toEqual([]);
      expect(rowsOf(`.p { color: var(${DL}ok); } .p { color: var(--host-a); }`)).toEqual([
        'src/m.scss :: .p :: color :: --host-a',
      ]);
    });

    test('a selector list keeps one row per default-look selector', () => {
      expect(rowsOf(`.a, body:not([${ATTR}]) .b, .c { color: var(--host-a); }`)).toEqual([
        'src/m.scss :: .a :: color :: --host-a',
        'src/m.scss :: .c :: color :: --host-a',
      ]);
    });
  });

  test('chains: literal fallback, own definition, host-only name, invalid definition, runtime name', () => {
    const tokens = {
      file: 'tokens.css',
      css: `body[${ATTR}] { ${DL}ok: red; ${DL}bad: var(--host-only); ${DL}alias: var(${DL}ok); }
            body:not([${ATTR}]) { --classic-only: red; }`,
    };
    const component = {
      file: 'src/a.scss',
      css: `.a { color: var(--host-a); background: var(--host-b, #fff); border-color: var(${DL}alias);
                 outline-color: var(${DL}bad); fill: var(--classic-only); width: var(--runtime-w);
                 stroke: var(--host-c, var(--host-d)); }
            body:not([${ATTR}]) .a { color: var(--host-e); }
            .a .inner { --local: red; caret-color: var(--local); }`,
    };
    const other = { file: 'src/b.scss', css: '.b { color: var(--local); }' };
    const sheets = [tokens, component, other];
    const rows = debtOf(sheets, definitionsOf(sheets), new Set(['--runtime-w']));
    expect([...rows.keys()].sort()).toEqual(
      [
        'src/a.scss :: .a :: color :: --host-a',
        'src/a.scss :: .a :: fill :: --classic-only',
        'src/a.scss :: .a :: outline-color :: --host-only',
        'src/a.scss :: .a :: stroke :: --host-d',
        'src/b.scss :: .b :: color :: --local',
      ].sort(),
    );
  });
});

/** Shipped stylesheets: every non-partial SCSS under src except stories and test utilities. */
const shippedSheets = (): Sheet[] =>
  fs
    .readdirSync(path.join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.scss') && !path.basename(f).startsWith('_'))
    .filter((f) => !/(^|\/)(stories|test-utils|_showcase)\//.test(f) && !/\.stories\./.test(f))
    .map((f) => path.join('src', f))
    .map((file) => ({ file, css: compileScssFile(file) }));

/**
 * Components that put both `className` and `style` on their one root element, so a module class passed to them scopes
 * that element like an intrinsic tag. Others may split them across nodes: their className never scopes a read.
 */
const CLASS_ON_ROOT: { name: string; file: string; contains: string[] }[] = [
  {
    name: 'ComponentContainer',
    file: 'src/core/ComponentContainer/ComponentContainer.tsx',
    contains: ['style={style}', 'className={className}'],
  },
];
/**
 * Slot props: JSX passed as `prop` to `component` renders inside these elements (outermost first), proven from source.
 */
type Slot = { component: string; prop: string; scope: ClassScope; evidence: { file: string; contains: string[] }[] };
const INFO_BOX = 'src/core/InfoBox/InfoBox.module.scss';
const SLOTS: Slot[] = [
  {
    component: 'InfoBox',
    prop: 'description',
    scope: [
      { sheet: INFO_BOX, classes: ['InfoBoxComponent'] },
      { sheet: INFO_BOX, classes: ['body'] },
      { sheet: INFO_BOX, classes: ['description'] },
    ],
    evidence: [
      {
        file: 'src/core/InfoBox/InfoBox.tsx',
        contains: [
          'className={styles.InfoBoxComponent}',
          "data-slot={'info-box-body'} className={styles.body}>",
          '<div className={classNames(styles.description, !!title ? mt1 : undefined)}>',
          '<InfoBoxBody description={description} replacements={replacements} links={links} />',
        ],
      },
      { file: 'src/core/InfoBox/InfoBoxBody/InfoBoxBody.tsx', contains: [') : (\n        description\n      )}'] },
    ],
  },
];
/** Text's root element: `rc-text` class and the inline style together, in every render branch (proof test). */
const TEXT_ROOT = {
  sheet: 'src/core/Text/Text.scss',
  file: 'src/core/Text/Text.tsx',
  contains: [
    'let classes = `rc-text ${type}`;',
    'className={getClasses()}',
    "className={classNames('paragraph', getClasses())}",
  ],
};
/** Host theme namespaces: product TS names them as colour keys and token props, never as definitions it owns. */
const HOST_NAME = /^--(?:fn-|button-|Paper-|[a-z]{1,2}\d|a2-\d)/;
/**
 * Product TS/TSX (R1-24 F6), by AST: custom properties written where they reach an element, and var() reads in inline
 * styles. A style object = an object literal under a JSX `style` attribute, cast/typed as CSSProperties (as, satisfies,
 * variable or return type), a `…style`/`…Style` property, or a variable the file passes to `style`. Writes: its `--x`
 * keys and `setProperty('--x' | CONST)`. Reads: string values with var() in a style object. Host names never count as
 * writes. Limits [single]: data flow across files and through calls other than a returned typed object is not traced.
 */
const scanTsx = (files: { file: string; text: string }[], slots: Slot[] = SLOTS) => {
  const runtime = new Set<string>();
  const reads: InlineRead[] = [];
  const visitAll = (node: ts.Node, fn: (n: ts.Node) => void) => {
    fn(node);
    node.forEachChild((child) => visitAll(child, fn));
  };
  const sources = files.map(({ file, text }) => ({
    file,
    source: ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX),
  }));
  // identifiers any file passes to a JSX `style` (an exported style object reaches elements in another file)
  const styleIdents = new Set<string>();
  for (const { source } of sources) {
    visitAll(source, (node) => {
      if (ts.isJsxAttribute(node) && node.name.getText(source) === 'style' && node.initializer) {
        visitAll(node.initializer, (n) => {
          if (ts.isIdentifier(n)) styleIdents.add(n.text);
        });
      }
    });
  }
  for (const { file, source } of sources) {
    const consts = new Map<string, string>();
    visitAll(source, (node) => {
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
        if (ts.isStringLiteralLike(node.initializer)) consts.set(node.name.text, node.initializer.text);
      }
    });
    // `import x from './X.module.scss'` → x ↦ normalized sheet path
    const modules = new Map<string, string>();
    for (const stmt of source.statements) {
      if (
        ts.isImportDeclaration(stmt) &&
        ts.isStringLiteral(stmt.moduleSpecifier) &&
        /^\.{1,2}\/.*\.module\.scss$/.test(stmt.moduleSpecifier.text) &&
        stmt.importClause?.name
      ) {
        modules.set(
          stmt.importClause.name.text,
          path.normalize(path.join(path.dirname(file), stmt.moduleSpecifier.text)),
        );
      }
    }
    // module classes an opening element carries in its className (`styles.box`, also inside cx()/classNames() calls)
    const classesOf = (open: ts.JsxOpeningLikeElement): ClassScope => {
      const tag = open.tagName.getText(source);
      if (!/^[a-z]/.test(tag) && !tag.startsWith('animated.') && !CLASS_ON_ROOT.some((c) => c.name === tag)) return [];
      const attr = open.attributes.properties.find(
        (a): a is ts.JsxAttribute => ts.isJsxAttribute(a) && a.name.getText(source) === 'className',
      );
      const found = new Map<string, string[]>();
      // always applied: reached from the attribute only through call arguments (cx/classNames), arrays, templates and
      // parentheses; `&&`, `?:`, object keys and anything else make it conditional
      const always = (n: ts.Node): boolean => {
        for (let up: ts.Node = n.parent; up !== attr?.initializer; up = up.parent) {
          if (
            !ts.isCallExpression(up) &&
            !ts.isArrayLiteralExpression(up) &&
            !ts.isTemplateSpan(up) &&
            !ts.isTemplateExpression(up) &&
            !ts.isParenthesizedExpression(up) &&
            !ts.isJsxExpression(up)
          )
            return false;
          if (ts.isCallExpression(up) && !up.arguments.some((a) => a.pos <= n.pos && n.end <= a.end)) return false;
        }
        return true;
      };
      if (attr?.initializer) {
        visitAll(attr.initializer, (n) => {
          if (
            ts.isPropertyAccessExpression(n) &&
            ts.isIdentifier(n.expression) &&
            modules.has(n.expression.text) &&
            always(n)
          ) {
            const sheet = modules.get(n.expression.text) as string;
            found.set(sheet, [...(found.get(sheet) ?? []), n.name.text]);
          }
        });
      }
      return [...found].map(([sheet, classes]) => ({ sheet, classes }));
    };
    // the element and its JSX ancestors (a custom property inherits)
    // outermost first. JSX passed as a prop is placed only by a proven slot (its scope, then the owner's ancestors);
    // under any other prop its place is unknown and the walk stops.
    const scopeAt = (open: ts.JsxOpeningLikeElement): ClassScope => {
      const inner: ClassScope[] = [classesOf(open)];
      const self: ts.Node = ts.isJsxOpeningElement(open) ? open.parent : open;
      for (let n: ts.Node | undefined = self.parent; n && !ts.isSourceFile(n); n = n.parent) {
        if (ts.isJsxElement(n)) inner.push(classesOf(n.openingElement));
        if (ts.isJsxAttribute(n)) {
          const owner = n.parent.parent;
          const prop = n.name.getText(source);
          const slot = slots.find((sl) => sl.component === owner.tagName.getText(source) && sl.prop === prop);
          if (!slot) break;
          inner.push(...slot.scope.map((el) => [el]).reverse());
          n = ts.isJsxOpeningElement(owner) ? owner.parent : owner;
        }
      }
      return inner.reverse().flat();
    };
    // a style object's elements: the JSX attribute it sits in, or every `style={…ident…}` naming its variable
    const elementsOf = (obj: ts.Node): ts.JsxOpeningLikeElement[] => {
      for (let n: ts.Node | undefined = obj.parent; n && !ts.isSourceFile(n); n = n.parent) {
        if (ts.isJsxAttribute(n)) return n.name.getText(source) === 'style' ? [n.parent.parent] : [];
        if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name)) {
          const name = n.name.text;
          const uses: ts.JsxOpeningLikeElement[] = [];
          visitAll(source, (a) => {
            if (ts.isJsxAttribute(a) && a.name.getText(source) === 'style' && a.initializer) {
              let named = false;
              visitAll(a.initializer, (i) => {
                if (ts.isIdentifier(i) && i.text === name) named = true;
              });
              if (named) uses.push(a.parent.parent);
            }
          });
          return uses;
        }
        if (ts.isFunctionLike(n)) return [];
      }
      return [];
    };
    // scope every use shares (one unscoped use leaves the read unscoped)
    const sharedScope = (opens: ts.JsxOpeningLikeElement[]): ClassScope => {
      const all = opens.map(scopeAt);
      return all.length && all.every((sc) => JSON.stringify(sc) === JSON.stringify(all[0])) ? all[0] : [];
    };
    const typedCss = (type: ts.TypeNode | undefined) => !!type && /CSSProperties/.test(type.getText(source));
    const isStyleObject = (obj: ts.Node): boolean => {
      for (let node: ts.Node | undefined = obj.parent; node && !ts.isSourceFile(node); node = node.parent) {
        if (ts.isJsxAttribute(node)) return node.name.getText(source) === 'style';
        if ((ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) && typedCss(node.type)) return true;
        if (ts.isPropertyAssignment(node) && /style$/i.test(node.name.getText(source).replace(/['"]/g, '')))
          return true;
        if (ts.isVariableDeclaration(node)) {
          return typedCss(node.type) || (ts.isIdentifier(node.name) && styleIdents.has(node.name.text));
        }
        if (ts.isFunctionLike(node)) return typedCss(node.type);
      }
      return false;
    };
    const stringOf = (expr: ts.Expression): string | null => {
      if (ts.isStringLiteralLike(expr)) return expr.text;
      if (ts.isTemplateExpression(expr)) {
        // a substitution is a run-time value: it stands in as a literal
        // (inside a var() name it makes the name dynamic: such reads are skipped)
        return expr.head.text + expr.templateSpans.map((span) => `\u0000${span.literal.text}`).join('');
      }
      return null;
    };
    // same-file declarations by name: variables (their initializer) and functions (their returned expressions)
    const declsOf = new Map<string, ts.Node[]>();
    visitAll(source, (node) => {
      if (
        (ts.isVariableDeclaration(node) || ts.isFunctionDeclaration(node)) &&
        node.name &&
        ts.isIdentifier(node.name)
      ) {
        declsOf.set(node.name.text, [...(declsOf.get(node.name.text) ?? []), node]);
      }
    });
    const returnsOf = (fn: ts.SignatureDeclaration): ts.Expression[] => {
      if (ts.isArrowFunction(fn) && !ts.isBlock(fn.body)) return [fn.body];
      const out: ts.Expression[] = [];
      const walk = (n: ts.Node) => {
        if (ts.isReturnStatement(n) && n.expression) out.push(n.expression);
        if (!ts.isFunctionLike(n)) n.forEachChild(walk);
      };
      (fn as ts.FunctionLikeDeclaration).body?.forEachChild(walk);
      return out;
    };
    // Only the imported hook proves a direct default-look condition. Keep both arms if it might be shadowed.
    const defaultLookHook = 'useIsDefaultVanguardLook';
    const importsDefaultLookHook = source.statements.some((stmt) => {
      if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) return false;
      const bindings = stmt.importClause?.namedBindings;
      return stmt.moduleSpecifier.text === '@helpers/is-design-language' && !!bindings &&
        ts.isNamedImports(bindings) && bindings.elements.some((el) => !el.propertyName && el.name.text === defaultLookHook);
    });
    let shadowsDefaultLookHook = false;
    visitAll(source, (node) => {
      if (
        (ts.isVariableDeclaration(node) || ts.isParameter(node) || ts.isBindingElement(node) ||
          ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isClassDeclaration(node) ||
          ts.isClassExpression(node)) &&
        node.name?.getText(source) === defaultLookHook
      )
        shadowsDefaultLookHook = true;
    });
    const isDefaultLookCall = (expr: ts.Expression | undefined) =>
      importsDefaultLookHook && !shadowsDefaultLookHook && !!expr && ts.isCallExpression(expr) &&
      ts.isIdentifier(expr.expression) && expr.expression.text === defaultLookHook;
    // useHasDesignLanguageAttribute() is true in the default look (is-design-language.ts: every look but classic):
    // the flag's value there, or null when the condition is anything else. A name counts only if its every same-file
    // declaration is that call.
    const dlFlag = (cond: ts.Expression): boolean | null => {
      if (ts.isParenthesizedExpression(cond)) return dlFlag(cond.expression);
      if (ts.isPrefixUnaryExpression(cond) && cond.operator === ts.SyntaxKind.ExclamationToken) {
        const inner = dlFlag(cond.operand);
        return inner === null ? null : !inner;
      }
      const isHook = (e: ts.Expression | undefined) =>
        !!e && ts.isCallExpression(e) && e.expression.getText(source) === 'useHasDesignLanguageAttribute';
      if (isHook(cond) || isDefaultLookCall(cond)) return true;
      if (ts.isIdentifier(cond)) {
        const decls = declsOf.get(cond.text) ?? [];
        return decls.length > 0 && decls.every((d) => ts.isVariableDeclaration(d) && isHook(d.initializer))
          ? true
          : null;
      }
      return null;
    };
    // every string an expression can evaluate to: literals, both arms of ?: / ?? / ||, a same-file const's initializer
    // and a same-file function's returns (a name is followed once). Anything else yields nothing [single: reading].
    const valuesOf = (expr: ts.Expression, seen = new Set<ts.Node>()): string[] => {
      if (seen.has(expr)) return [];
      seen.add(expr);
      if (ts.isParenthesizedExpression(expr) || ts.isAsExpression(expr) || ts.isSatisfiesExpression(expr))
        return valuesOf(expr.expression, seen);
      if (ts.isNonNullExpression(expr)) return valuesOf(expr.expression, seen);
      const literal = stringOf(expr);
      if (literal !== null) return [literal];
      if (ts.isConditionalExpression(expr)) {
        const flag = dlFlag(expr.condition);
        if (flag !== null) return valuesOf(flag ? expr.whenTrue : expr.whenFalse, seen);
        return [...valuesOf(expr.whenTrue, seen), ...valuesOf(expr.whenFalse, seen)];
      }
      if (ts.isBinaryExpression(expr)) {
        const op = expr.operatorToken.kind;
        if (op === ts.SyntaxKind.QuestionQuestionToken || op === ts.SyntaxKind.BarBarToken)
          return [...valuesOf(expr.left, seen), ...valuesOf(expr.right, seen)];
        if (op === ts.SyntaxKind.AmpersandAmpersandToken) return valuesOf(expr.right, seen);
        return [];
      }
      const named = (name: string, call: boolean) =>
        (declsOf.get(name) ?? []).flatMap((decl) => {
          if (seen.has(decl)) return [];
          seen.add(decl);
          if (ts.isFunctionDeclaration(decl)) return call ? returnsOf(decl).flatMap((e) => valuesOf(e, seen)) : [];
          const init = (decl as ts.VariableDeclaration).initializer;
          if (!init) return [];
          if (ts.isArrowFunction(init) || ts.isFunctionExpression(init))
            return call ? returnsOf(init).flatMap((e) => valuesOf(e, seen)) : [];
          return call ? [] : valuesOf(init, seen);
        });
      if (ts.isIdentifier(expr)) return named(expr.text, false);
      if (ts.isCallExpression(expr) && ts.isIdentifier(expr.expression)) return named(expr.expression.text, true);
      return [];
    };
    visitAll(source, (node) => {
      if (ts.isPropertyAssignment(node) && ts.isObjectLiteralExpression(node.parent) && isStyleObject(node.parent)) {
        const key = node.name.getText(source).replace(/^['"`]|['"`]$/g, '');
        if (key.startsWith('--')) {
          if (!HOST_NAME.test(key)) runtime.add(key);
        }
        for (const value of new Set(valuesOf(node.initializer))) {
          if (value.includes('var('))
            reads.push({ file, prop: key, value, scope: sharedScope(elementsOf(node.parent)) });
        }
      }
      // <Text color="…">: Text writes the prop as its inline color (Text.tsx getStyles, parseCssVariable), adding the
      // default look's foreground/muted fallbacks for --fn-fg / --fn-fg-light / --fn-fg-lightest.
      if (
        ts.isJsxAttribute(node) &&
        node.name.getText(source) === 'color' &&
        ts.isJsxAttributes(node.parent) &&
        node.parent.parent.tagName.getText(source) === 'Text' &&
        node.initializer
      ) {
        const init = node.initializer;
        const expr = ts.isJsxExpression(init) ? init.expression : init;
        for (const raw of new Set(expr ? valuesOf(expr) : [])) {
          const parsed = raw.startsWith('--') ? `var(${raw})` : raw;
          const value =
            parsed === 'var(--fn-fg)'
              ? 'var(--fn-fg, var(--vanguard-text-foreground))'
              : parsed === 'var(--fn-fg-light)' || parsed === 'var(--fn-fg-lightest)'
                ? parsed.replace(')', ', var(--vanguard-text-muted))')
                : parsed;
          if (value.includes('var(')) {
            // Text renders `rc-text …` and this colour on one element (TEXT_ROOT proof): Text.scss's .rc-text rules apply
            const scope = [...scopeAt(node.parent.parent), { sheet: TEXT_ROOT.sheet, classes: [camel('rc-text')] }];
            reads.push({ file, prop: 'color', value, scope });
          }
        }
      }
      // vars['--x'] = … on an object that reaches a style
      if (
        ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        ts.isElementAccessExpression(node.left) &&
        ts.isIdentifier(node.left.expression) &&
        styleIdents.has(node.left.expression.text) &&
        ts.isStringLiteralLike(node.left.argumentExpression) &&
        node.left.argumentExpression.text.startsWith('--') &&
        !HOST_NAME.test(node.left.argumentExpression.text)
      ) {
        runtime.add(node.left.argumentExpression.text);
      }
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'setProperty' &&
        node.arguments[0]
      ) {
        const arg = node.arguments[0];
        const name = ts.isStringLiteralLike(arg) ? arg.text : ts.isIdentifier(arg) ? consts.get(arg.text) : undefined;
        if (name?.startsWith('--') && !HOST_NAME.test(name)) runtime.add(name);
      }
    });
  }
  return { runtime, reads };
};

/** Product TS/TSX files (stories, specs, underscore files and generated code excluded). */
const productTsx = () =>
  fs
    .readdirSync(path.join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f) && !/(^|\/)_|\.stories\.|\.story\.|\.spec\.|\.test\.|generated|\.d\.ts$/.test(f))
    .filter((f) => !/(^|\/)(stories|test-utils)\//.test(f))
    .map((f) => ({ file: path.join('src', f), text: fs.readFileSync(path.join(repoRoot, 'src', f), 'utf8') }));

let scan: { rows: Map<string, number>; sheets: number } | null = null;
const realScan = () => {
  if (scan) return scan;
  const tokens: Sheet = {
    file: 'src/vanguard-config/vanguard-tokens.generated.css',
    css: renderAll(readRegistry(repoRoot))['src/vanguard-config/vanguard-tokens.generated.css'] as string,
  };
  const sheets = [tokens, ...shippedSheets()];
  const tsx = scanTsx(productTsx());
  scan = { rows: debtOf(sheets, definitionsOf(sheets), tsx.runtime, tsx.reads), sheets: sheets.length };
  return scan;
};

describe('hostless gate: preset default stands alone (hostless-debt.json only shrinks)', () => {
  test('overlay values known to the gate', () => {
    expect(OVERLAY_VALUES).toContain(DEFAULT_VALUE);
  });

  test('every read in the default look resolves without a host theme, or is listed debt', () => {
    const rows = [...realScan().rows.keys()].sort();
    const listed = new Set(debt.rows);
    expect(
      rows.filter((r) => !listed.has(r)),
      'new host-only read: add a fallback or a Vanguard definition',
    ).toEqual([]);
    expect(
      debt.rows.filter((r) => !rows.includes(r)),
      'resolved now: delete it from hostless-debt.json',
    ).toEqual([]);
  }, 300_000);

  test('report (HOSTLESS_REPORT=<path.md> writes the debt grouped by component)', () => {
    const out = process.env.HOSTLESS_REPORT;
    if (!out) return;
    const { rows, sheets } = realScan();
    if (process.env.HOSTLESS_SEED) {
      const json = { $comment: debt.$comment, rows: [...rows.keys()].sort() };
      fs.writeFileSync(
        path.join(repoRoot, 'src/vanguard-config/hostless-debt.json'),
        `${JSON.stringify(json, null, 2)}\n`,
      );
    }
    const byComponent = new Map<string, { reads: number; names: Map<string, number> }>();
    for (const [key, count] of rows) {
      const parts = key.split(' :: ');
      const file = parts[0];
      const name = parts.at(-1) as string;
      const component = file
        .replace(/^src\//, '')
        .split('/')
        .slice(0, 2)
        .join('/');
      const entry = byComponent.get(component) ?? { reads: 0, names: new Map() };
      entry.reads += count;
      entry.names.set(name, (entry.names.get(name) ?? 0) + count);
      byComponent.set(component, entry);
    }
    const sorted = [...byComponent].sort((a, b) => b[1].reads - a[1].reads);
    const allNames = new Map<string, number>();
    for (const [, e] of sorted) for (const [n, c] of e.names) allNames.set(n, (allNames.get(n) ?? 0) + c);
    const lines = [
      '# Hostless debt: preset `default` without a host theme (generated)',
      '',
      `Generated by \`HOSTLESS_REPORT=<this file> npx vitest run --project spec src/vanguard-config/_hostless.spec.ts\`.`,
      `Static scan of ${sheets} stylesheets (generated tokens + every shipped SCSS under src). A row =`,
      '`<sheet> :: <selector> :: <property> :: <--name>`: a real property, under a selector that applies in the default',
      'look, whose var() chain ends in a name nothing in Vanguard defines, with no fallback, and that no unconditional',
      'default-look rule for the same subject + property (higher specificity, or same specificity later in the same sheet)',
      'overrides with a resolving value. An override only under a colour scheme or @media does not clear a row. Gate:',
      'src/vanguard-config/_hostless.spec.ts, debt list src/vanguard-config/hostless-debt.json (shrink-only).',
      '',
      `Totals: ${rows.size} (sheet, selector, property, variable) rows, ${[...rows.values()].reduce((a, b) => a + b, 0)} reads, ${sorted.length} components, ${allNames.size} distinct variables.`,
      '',
      '## By component (reads, worst first)',
      '',
      '| # | component | reads | rows | variables (reads) |',
      '| --- | --- | --- | --- | --- |',
      ...sorted.map(
        ([c, e], i) =>
          `| ${i + 1} | ${c} | ${e.reads} | ${e.names.size} | ${[...e.names]
            .sort((a, b) => b[1] - a[1])
            .map(([n, k]) => `\`${n}\` ${k}`)
            .join(', ')} |`,
      ),
      '',
      '## Most-read missing variables',
      '',
      '| # | variable | reads |',
      '| --- | --- | --- |',
      ...[...allNames]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 40)
        .map(([n, k], i) => `| ${i + 1} | \`${n}\` | ${k} |`),
      '',
    ];
    fs.writeFileSync(out, lines.join('\n'));
  }, 300_000);
});
