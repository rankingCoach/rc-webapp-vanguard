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
/** The element carrying the switch (registry: html | body); only a negation there excludes the default look. */
const SWITCH_ELEMENT: string = registry.switch.element;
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

/**
 * R34 F6: the default-look scope rules. Unseen = unknown = the selector COUNTS (a false row is acceptable, a false pass
 * is not). Product fact (pinned by a test): only the switch carrier (registry.switch.element: body) carries the
 * attribute, with the default value in the default look.
 * 1. Each compound is evaluated against the carrier element in three values (T / F / U): its type (`body` T, any other
 *    tag F, `*` T; `:root` T only when the carrier is html), `[attr]` T, `[attr=v]` T iff v is the default value, other
 *    simple selectors U. `:not(list)` negates the OR of its arguments; `:is` / `:where` take the OR. A complex argument
 *    (with a combinator) is evaluated by its last compound and is never better than U, under `:not` it is U.
 * 2. A compound MUST be the carrier when it names the carrier's tag (or `:root` for html), carries a positive `[attr…]`
 *    outside any `:not` (only the carrier has the attribute), or is an `:is`/`:where` whose every argument must be.
 * 3. A complex selector is excluded only when a compound that must be the carrier evaluates F. Anything else applies.
 * 4. A list applies when one member applies. Nesting composes by 1.
 * Checked against a jsdom `matches()` oracle over generated combinations (never excludes what the oracle matches).
 */
type Tri = 'T' | 'F' | 'U';
const triAnd = (vs: Tri[]): Tri => (vs.includes('F') ? 'F' : vs.every((v) => v === 'T') ? 'T' : 'U');
const triOr = (vs: Tri[]): Tri => (vs.includes('T') ? 'T' : vs.length > 0 && vs.every((v) => v === 'F') ? 'F' : 'U');
const triNot = (v: Tri): Tri => (v === 'T' ? 'F' : v === 'F' ? 'T' : 'U');
type CarrierEval = { v: Tri; must: boolean };
/** `state`: the carrier's attribute in the look evaluated (null = absent); the default look by default. */
const carrierEval = (compound: string, state: string | null = DEFAULT_VALUE): CarrierEval => {
  const vs: Tri[] = [];
  let must = false;
  let i = 0;
  const ident = () => {
    const m = /^-?[\w-]+/.exec(compound.slice(i)) ?? [''];
    i += m[0].length;
    return m[0];
  };
  const parens = () => {
    let depth = 0;
    const from = i;
    for (; i < compound.length; i += 1) {
      if (compound[i] === '(') depth += 1;
      else if (compound[i] === ')' && --depth === 0) break;
    }
    i += 1;
    return compound.slice(from + 1, i - 1);
  };
  // an argument of :is/:where/:not: a complex selector, judged by its last compound
  const arg = (sel: string): CarrierEval & { complex: boolean } => {
    const parts = compoundsOf(sel);
    const last = carrierEval(parts.at(-1) ?? '', state);
    return parts.length > 1
      ? { v: last.v === 'F' ? 'F' : 'U', must: last.must, complex: true }
      : { ...last, complex: false };
  };
  if (compound[0] === '*') {
    i = 1;
    vs.push('T');
  } else if (/^[a-zA-Z]/.test(compound)) {
    const tag = ident().toLowerCase();
    vs.push(tag === SWITCH_ELEMENT ? 'T' : 'F');
    if (tag === SWITCH_ELEMENT) must = true;
  }
  while (i < compound.length) {
    const ch = compound[i];
    if (ch === '.' || ch === '#') {
      i += 1;
      ident();
      vs.push('U');
    } else if (ch === '[') {
      const end = compound.indexOf(']', i);
      const m = /^\[\s*([\w-]+)\s*(?:([~|^$*]?=)\s*(?:'([^']*)'|"([^"]*)"|([^\s\]]*))\s*([is])?\s*)?\]$/i.exec(
        compound.slice(i, end + 1),
      );
      i = end + 1;
      if (!m || m[1] !== ATTR) vs.push('U');
      else {
        must = true;
        const value = m[3] ?? m[4] ?? m[5];
        // R35 F2: the `i` flag folds ASCII case (no flag: data-* values are case-sensitive). The `s` flag is unknown:
        // jsdom's engine folds case for it inside :is() (and rejects it bare), so the oracle cannot check a model of it.
        const flag = m[6]?.toLowerCase();
        const fold = (x: string) => (flag === 'i' ? x.toLowerCase() : x);
        vs.push(
          flag === 's'
            ? 'U'
            : m[2] === undefined
              ? state === null
                ? 'F'
                : 'T'
              : m[2] === '='
                ? state !== null && fold(value) === fold(state)
                  ? 'T'
                  : 'F'
                : 'U',
        );
      }
    } else if (ch === ':') {
      const element = compound[i + 1] === ':';
      i += element ? 2 : 1;
      const name = ident().toLowerCase();
      const args = compound[i] === '(' ? parens() : null;
      if (element) vs.push('U');
      else if ((name === 'is' || name === 'where') && args !== null) {
        const each = splitTop(args).map(arg);
        vs.push(triOr(each.map((e) => e.v)));
        if (each.length > 0 && each.every((e) => e.must)) must = true;
      } else if (name === 'not' && args !== null) {
        const each = splitTop(args).map(arg);
        vs.push(each.some((e) => e.complex) ? 'U' : triNot(triOr(each.map((e) => e.v))));
      } else if (name === 'root' && args === null) {
        vs.push(SWITCH_ELEMENT === 'html' ? 'T' : 'F');
        if (SWITCH_ELEMENT === 'html') must = true;
      } else vs.push('U');
    } else {
      // anything this reader does not know: unknown
      i += 1;
      vs.push('U');
    }
  }
  return { v: triAnd(vs), must };
};
/** Does one complex selector apply in the default look? Excluded only when a must-be-carrier compound is F (rule 3). */
const selectorInDefault = (one: string): boolean =>
  !compoundsOf(one).some((compound) => {
    const { v, must } = carrierEval(compound);
    return must && v === 'F';
  });
/**
 * Rule 5 (definitions and overrides): a rule that would CLEAR a read must certainly hold in the default look: every
 * compound that must be the carrier evaluates T, and no compound is truer on the carrier in another look state
 * (absent, '', other) than in the default one. A U there (an unknown pseudo-class or attribute on the carrier) makes a
 * definition not count and an override conditional (a false row, never a false pass).
 */
const OTHER_STATES: (string | null)[] = [null, '', 'other'];
const triRank = { F: 0, U: 1, T: 2 } as const;
const certainInDefault = (one: string): boolean =>
  compoundsOf(one).every((compound) => {
    const { v, must } = carrierEval(compound);
    // and no compound is truer on the carrier in another look (`:not(body[attr]) > .x` matches via body elsewhere)
    return (!must || v === 'T') && OTHER_STATES.every((state) => triRank[v] >= triRank[carrierEval(compound, state).v]);
  });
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
  for (let node: postcss.Node | undefined = decl.parent; node && node.type !== 'root'; node = node.parent) {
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
type Def = {
  value: string;
  file: string | null;
  scheme: Scheme;
  chain?: string[];
  /** R36 F5: cascade layer path (null = unlayered) and importance, so a CSS-wide keyword that wins can void a value */
  layer?: string | null;
  important?: boolean;
  /**
   * R37 F3/F4: the declaring sheet, source order, specificity and resolved selector. `rival`: the declaration may apply
   * in the default look but not certainly (conditional at-rule, uncertain scope): it never defines, it may only win.
   * `registered`: an @property initial value (a registered property never becomes guaranteed-invalid).
   */
  sheet?: string;
  order?: number;
  spec?: Spec;
  selector?: string;
  rival?: boolean;
  registered?: boolean;
};
/** One name per anonymous @layer block: every block is a layer of its own. */
type Anonymous = Map<postcss.Node, number>;
/** The cascade layer path of a node (null = unlayered). */
const layerOf = (node: postcss.Node, anonymous: Anonymous): string | null => {
  const layers: string[] = [];
  for (let up: postcss.Node | undefined = node.parent; up && up.type !== 'root'; up = up.parent) {
    if (up.type !== 'atrule' || (up as postcss.AtRule).name !== 'layer') continue;
    const name = (up as postcss.AtRule).params.trim();
    if (!name && !anonymous.has(up)) anonymous.set(up, anonymous.size + 1);
    layers.unshift(name || `<anonymous ${anonymous.get(up)}>`);
  }
  return layers.length ? layers.join('.') : null;
};
/** The style rule a declaration belongs to: its parent, or the nearest rule around a nested at-rule (R36 F5). */
const ruleOf = (decl: postcss.Declaration): postcss.Rule | null => {
  for (let up: postcss.Node | undefined = decl.parent; up && up.type !== 'root'; up = up.parent)
    if (up.type === 'rule') return up as postcss.Rule;
  return null;
};
/**
 * R36 F5: may `keyword` (a CSS-wide keyword definition) beat `value` on the same element by cascade origin and layer,
 * whatever the specificity and order? Important beats normal; between layers (layer order is not modelled) an
 * unlayered normal declaration beats a layered one, a layered important one beats an unlayered one, and two different
 * layers may go either way. In one layer the definitions stay existential (any value that resolves counts).
 */
const mayBeat = (keyword: Def, value: Def): boolean => {
  if (!!keyword.important !== !!value.important) return !!keyword.important;
  const k = keyword.layer ?? null;
  const v = value.layer ?? null;
  if (k === v) return false;
  if (k === null) return !keyword.important;
  if (v === null) return !!keyword.important;
  return true;
};
/** A root-element scope (`:root`, `html`, `body`; not `*`): its definition only reaches other elements by inheritance. */
const ROOT_ONLY = /^(?::root|html|body)(?![\w-])/;
/**
 * R37 F3: may declaration `rival` win over definition `value` on an element where both apply? Origin and layer first
 * (`mayBeat`); in one layer and importance, higher specificity wins, then later order in the same sheet (the order of
 * two sheets is not modelled: either may win). A root-element rival never beats an element-scoped value, which sits on
 * the read's element or a closer ancestor. Nothing beats a registered property: an invalid value falls back to its
 * initial value.
 */
const mayWin = (rival: Def, value: Def): boolean => {
  if (rival === value || value.registered || rival.registered) return false;
  if (!!rival.important !== !!value.important || (rival.layer ?? null) !== (value.layer ?? null))
    return mayBeat(rival, value);
  if (rival.file === null && value.file !== null) {
    const subject = compoundsOf(rival.selector ?? '').at(-1) ?? '';
    if (ROOT_ONLY.test(subject)) return false;
  }
  const bySpec = cmpSpec(rival.spec ?? [0, 0, 0], value.spec ?? [0, 0, 0]);
  if (bySpec !== 0) return bySpec > 0;
  return rival.sheet !== value.sheet || (rival.order ?? 0) > (value.order ?? 0);
};
/**
 * R37 F3: does `rival` only ever match elements `value` matches (same compounds and combinators, each rival compound at
 * least as narrow)? Then it sits on the same element as the definition whenever it applies.
 */
const refines = (rival: string, value: string, local: string): boolean => {
  const r = compoundsOf(rival);
  const v = compoundsOf(value);
  if (r.length !== v.length || combinatorsOf(rival).join('|') !== combinatorsOf(value).join('|')) return false;
  return r.every((part, i) => {
    const rc = parseCompound(part, local);
    const vc = parseCompound(v[i], local);
    return (
      rc.pseudoEl === vc.pseudoEl &&
      rc.alternatives.every((ra) => vc.alternatives.some((va) => va.every((t) => ra.includes(t))))
    );
  });
};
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
  const anonymous: Anonymous = new Map();
  let order = 0;
  for (const { file, css } of sheets) {
    const add = (name: string, def: Def) => defs.set(name, [...(defs.get(name) ?? []), def]);
    const ast = postcss.parse(stripCssComments(css));
    ast.walkAtRules('property', (rule) => {
      rule.walkDecls('initial-value', (decl) => {
        add(rule.params.trim(), { value: decl.value, file: null, scheme: 'both', registered: true });
      });
    });
    ast.walkDecls((decl) => {
      if (!decl.prop.startsWith('--')) return;
      // R36 F5: the enclosing rule even across a nested at-rule; no rule at all = not a declaration browsers apply
      const rule = ruleOf(decl);
      if (!rule) return;
      const layer = layerOf(decl, anonymous);
      const important = decl.important;
      order += 1;
      // R36 F5: native nesting resolved, then each selector that certainly holds in the default look defines; R37 F3:
      // one that may apply (conditional, uncertain) is kept as a rival that may win over a definition
      const nested = nestedSelectors(rule);
      nested.selectors.forEach((selector, k) => {
        if (!selectorInDefault(selector)) return;
        const scheme = schemeOf(decl, selector);
        const rival = scheme === 'conditional' || !certainInDefault(selector);
        const global = isGlobal(selector);
        const chain = global || rival ? undefined : classChain(selector);
        const parsed = parseSelector(selector, file.endsWith('.module.scss') ? file : '').spec;
        const spec =
          nested.specs[k] && cmpSpec(nested.specs[k] as Spec, parsed) > 0 ? (nested.specs[k] as Spec) : parsed;
        add(decl.prop, {
          value: decl.value,
          file: global ? null : file,
          scheme: scheme === 'conditional' ? 'both' : scheme,
          layer,
          important,
          sheet: file,
          order,
          spec,
          selector,
          ...(rival ? { rival } : {}),
          ...(chain ? { chain } : {}),
        });
      });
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
  /**
   * Definitions and rivals of `name` a reader may see. reader = file, or file + U+0001 + scope key (class-scoped inline
   * read). R37 F4 (documented approximation): a same-sheet definition counts for every read of its sheet, whatever its
   * selector; closing that needs the DOM relation of the two elements (measured: 190 rows on shipped sheets, mostly
   * elements related only through component markup).
   */
  const visible = (name: string, reader: string, scheme: 'light' | 'dark') => {
    const file = reader;
    const fileOnly = file.split('\u0001')[0];
    const seen = (defs.get(name) ?? []).filter(
      (d) =>
        (d.file === null ||
          d.file === fileOnly ||
          inherited(name, fileOnly, d.file) ||
          (!!d.chain && inChain(d.chain, d.file, scopeOf(file)))) &&
        (d.scheme === 'both' || d.scheme === scheme),
    );
    return { definers: seen.filter((d) => !d.rival), rivals: seen };
  };
  /**
   * R37 F3: a rival that may win over `d` and certainly sits on the same element (same selector, a narrower one, or
   * R39 F3 a broader one that matches every element `d` matches),
   * or a CSS-wide keyword that wins by origin or layer (R36 F5). A rival on another selector is the documented
   * approximation: whether it lands on the read's element is DOM knowledge the scan does not have.
   */
  const contests = (k: Def, d: Def) =>
    mayWin(k, d) &&
    ((NON_VALUE.test(k.value) && mayBeat(k, d)) ||
      (k.sheet === d.sheet &&
        k.selector !== undefined &&
        d.selector !== undefined &&
        (k.selector === d.selector ||
          refines(k.selector, d.selector, (d.sheet ?? '').endsWith('.module.scss') ? (d.sheet as string) : '') ||
          // R39 F3: a broader rival also applies on every element the definition does
          refines(d.selector, k.selector, (d.sheet ?? '').endsWith('.module.scss') ? (d.sheet as string) : ''))));
  const resolves = (d: Def, file: string, scheme: 'light' | 'dark', stack: Set<string>) =>
    !NON_VALUE.test(d.value) && missingIn(d.value, file, scheme, stack).length === 0;
  const defined = (name: string, file: string, scheme: 'light' | 'dark', stack: Set<string>): boolean => {
    if (runtime.has(name)) return true;
    const key = `${scheme}\u0000${file}\u0000${name}`;
    if (memo.has(key)) return memo.get(key) as boolean;
    if (stack.has(name)) return false;
    const next = new Set([...stack, name]);
    const { definers, rivals } = visible(name, file, scheme);
    // R37 F3: a definition counts when it resolves and every declaration that may win over it resolves too
    const ok = definers.some(
      (d) => resolves(d, file, scheme, next) && rivals.every((k) => !contests(k, d) || resolves(k, file, scheme, next)),
    );
    if (!stack.size) memo.set(key, ok);
    return ok;
  };
  const missingIn = (value: string, file: string, scheme: 'light' | 'dark', stack: Set<string>): string[] =>
    varCalls(value).flatMap(({ name, fallback }) => {
      if (defined(name, file, scheme, stack)) return [];
      if (fallback !== null) return missingIn(fallback, file, scheme, stack);
      // Defined only by values that end in host names: report those host names (the actionable root).
      const values = stack.has(name)
        ? []
        : visible(name, file, scheme)
            .rivals.map((d) => d.value)
            .filter((v) => !NON_VALUE.test(v));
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
/** `lossy`: an :is()/:where() argument was complex; only its subject is kept, so the compound reaches wider (R36 F4). */
type Compound = { alternatives: string[][]; pseudoEl: string; spec: Spec; lossy?: boolean };
const parseCompound = (text: string, local = ''): Compound => {
  let alternatives: string[][] = [[]];
  let pseudoEl = '';
  let spec: Spec = [0, 0, 0];
  let lossy = false;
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
        // :not() and :has() are requirements the read's element must meet too (kept as tokens: an override that skips
        // some variants does not cover them, R1-27); :is()/:where() hold alternatives.
        if (name === 'has' || name === 'not') push(`:${name}(${args.replace(/\s+/g, '')})`);
        if (name === 'is' || name === 'where') {
          // R36 F4: `:is(.host .card)` keeps `.card` only: the `.host` requirement is lost, so it never narrows proof
          if (parts.some((p) => p.lossy || p.alternatives.some((alt) => alt.steps.length > 1))) lossy = true;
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
  return { alternatives, pseudoEl, spec, lossy };
};

/** The combinator before each compound of `compoundsOf(selector)` (' ' descendant; '' before the first). */
const combinatorsOf = (selector: string): string[] => {
  const out: string[] = [];
  let depth = 0;
  let inCompound = false;
  let sep = '';
  for (const ch of selector) {
    const separator = depth === 0 && /[\s>+~]/.test(ch);
    if (separator) {
      inCompound = false;
      sep += ch;
      continue;
    }
    if (!inCompound) {
      out.push(out.length === 0 ? '' : sep.trim() || ' ');
      sep = '';
      inCompound = true;
    }
    if (ch === '(' || ch === '[') depth += 1;
    if (ch === ')' || ch === ']') depth -= 1;
  }
  return out;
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
/**
 * `steps`: the scoped compounds (subject last) with the combinator before each (the first one's is ''); `strict`: a
 * `>`/`+`/`~` among them. `mapped`: the SAME_ELEMENT sheet sets a mapping used here requires the read to sit in.
 */
type Step = { comb: string; tokens: string[] };
type Alternative = {
  subject: string[];
  ancestors: string[];
  structural: string[];
  steps: Step[];
  strict: boolean;
  mapped: string[][];
};
type Parsed = {
  alternatives: Alternative[];
  pseudoEl: string;
  spec: Spec;
  /** some compound dropped a complex :is()/:where() argument's ancestors (R36 F4): it may not clear a read */
  lossy?: boolean;
};
/**
 * One element, two names: a component that renders MUI's class names AND its own data-slot attributes on the same node.
 * Each entry names the source that proves it (checked by a test); tokens are canonicalised to the MUI names.
 */
/**
 * Each entry holds only in `sheets` (the proven component's folders: a global compat sheet may style an MUI node that
 * emits one name only) and only while `family` is emitted by `emitters` alone (any spelling; '.'-prefixed selector
 * strings are queries, not emitters).
 */
type SameElement = {
  evidence: { file: string; contains: string[] };
  when: string;
  map: Record<string, string>;
  sheets: string[];
  family: string;
  emitters: string[];
};
const SAME_ELEMENT: SameElement[] = [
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
    sheets: ['src/core/Pagination/'],
    family: 'MuiPaginationItem',
    emitters: ['src/core/Pagination/Pagination.tsx'],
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
    sheets: ['src/core/DatePicker/'],
    family: 'MuiPickersInputBase',
    emitters: ['src/core/DatePicker/DateField.tsx'],
  },
  {
    // …and its outline is a <fieldset> element.
    evidence: {
      file: 'src/core/DatePicker/DateField.tsx',
      contains: ['<fieldset aria-hidden="true" className="MuiPickersOutlinedInput-notchedOutline"'],
    },
    when: '.MuiPickersOutlinedInput-notchedOutline',
    map: { fieldset: '.MuiPickersOutlinedInput-notchedOutline' },
    sheets: ['src/core/DatePicker/'],
    family: 'MuiPickersOutlinedInput-notchedOutline',
    emitters: ['src/core/DatePicker/DateField.tsx'],
  },
  {
    // The own-core Slider root carries both its slot and MUI's root class.
    evidence: { file: 'src/core/Slider/Slider.tsx', contains: ["data-slot={'slider'}", "'MuiSlider-root',"] },
    when: '[data-slot=slider]',
    map: { '[data-slot=slider]': '.MuiSlider-root' },
    sheets: ['src/core/Slider/'],
    family: 'MuiSlider',
    emitters: ['src/core/Slider/Slider.tsx'],
  },
  // Every own-core MuiInputBase-root is outlined: the three text-field frames emit both names (checked below).
  ...['InputTextField', 'TextFieldFrame', 'SelectTextField'].map((name) => ({
    evidence: {
      file: `src/primitives/react/TextField/${name}.tsx`,
      contains: ["'MuiInputBase-root',", "'MuiOutlinedInput-root',"],
    },
    when: '.MuiInputBase-root',
    map: { '.MuiInputBase-root': '.MuiOutlinedInput-root' },
    // .vanguard-input (own-core class) scopes the internal InputBase sheet to the own text fields
    sheets: ['src/primitives/react/TextField/', 'src/core/_internal/InputBase/'],
    family: 'MuiInputBase',
    emitters: ['InputTextField', 'TextFieldFrame', 'SelectTextField'].map(
      (n) => `src/primitives/react/TextField/${n}.tsx`,
    ),
  })),
];
/** Canonical tokens, and the sheet sets of the mappings used (the element is own-core only in those sheets' DOM). */
const canonical = (tokens: string[]): { tokens: string[]; mapped: string[][] } =>
  SAME_ELEMENT.reduce<{ tokens: string[]; mapped: string[][] }>(
    (acc, { when, map, sheets }) =>
      acc.tokens.includes(when)
        ? { tokens: [...new Set(acc.tokens.map((t) => map[t] ?? t))], mapped: [...acc.mapped, sheets] }
        : acc,
    { tokens, mapped: [] },
  );
/** Files that emit a class of `family` in any spelling (a '.'-prefixed occurrence is a selector query). */
const emittersOf = (files: { file: string; text: string }[], family: string) =>
  files
    .filter(({ text }) => new RegExp(`(^|[^.\\w-])${family.replace(/[-]/g, '\\-')}`).test(text))
    .map(({ file }) => file)
    .sort();
const inputBaseEmitters = (files: { file: string; text: string }[]) => emittersOf(files, 'MuiInputBase');

const parseSelector = (selector: string, local = ''): Parsed => {
  // CSS modules: a bare `:global` / `:local` compound switches the mode for the rest of the selector.
  let mode = local;
  const combs = combinatorsOf(selector);
  const compounds = compoundsOf(selector).flatMap((text, i) => {
    if (text === ':global' || text === ':local') {
      mode = text === ':global' ? '' : local;
      return [];
    }
    return [{ text, comb: combs[i], parsed: parseCompound(text, mode) }];
  });
  const spec = compounds.reduce<Spec>((acc, c) => addSpec(acc, c.parsed.spec), [0, 0, 0]);
  const last = compounds.at(-1);
  if (!last) return { alternatives: [], pseudoEl: '', spec };
  // D20: `:where(body[attr])` is the same global scope as `body[attr]` (classChain unwraps it for definitions too)
  const scoped = compounds.slice(0, -1).filter((c) => !GLOBAL_SCOPE.test(c.text.replace(/^:where\((.*)\)$/, '$1')));
  // Root/body scope does not narrow the match. MUI-owned wrappers are the component's own structural DOM: kept apart
  // as `structural`, because they narrow nothing only for reads of the same component (`overrides`). An ancestor
  // :is()/:where() holds alternatives: each combination is its own chain.
  type Chain = Omit<Alternative, 'subject'>;
  const step = (chain: Chain, comb: string, option: string[]) => {
    const { tokens, mapped } = canonical(option);
    const first = chain.steps.length === 0;
    return {
      tokens,
      steps: [...chain.steps, { comb: first ? '' : comb, tokens }],
      strict: chain.strict || (!first && comb !== ' '),
      mapped: [...chain.mapped, ...mapped],
    };
  };
  const chains = scoped.reduce<Chain[]>(
    (acc, c) =>
      acc.flatMap((chain) =>
        c.parsed.alternatives.map((option) => {
          const { tokens, ...next } = step(chain, c.comb, option);
          return tokens.some((t) => t.startsWith('.Mui'))
            ? { ...next, ancestors: chain.ancestors, structural: [...chain.structural, ...tokens] }
            : { ...next, ancestors: [...chain.ancestors, ...tokens], structural: chain.structural };
        }),
      ),
    [{ ancestors: [], structural: [], steps: [], strict: false, mapped: [] }],
  );
  return {
    alternatives: last.parsed.alternatives.flatMap((subject) =>
      chains.map((chain) => {
        const { tokens, ...next } = step(chain, last.comb, subject);
        return { ...chain, ...next, subject: tokens };
      }),
    ),
    pseudoEl: last.parsed.pseudoEl,
    spec,
    lossy: compounds.some((c) => c.parsed.lossy),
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
  /** R35 F3: the cascade layer path (null = unlayered; an anonymous layer gets a name of its own) */
  layer: string | null;
  important: boolean;
  /** the @keyframes name this declaration is a step of */
  keyframes?: string;
};
/**
 * R35 F3: a rule's selectors with native-nesting parents resolved. An inner selector with `&` puts each parent alternative
 * there, one without `&` is a descendant of it. `specs`: the CSS specificity of each (`&` is `:is(<parent list>)`, so it
 * weighs the parent list's most specific alternative, which a per-alternative expansion would understate).
 */
const nestedSelectors = (rule: postcss.Rule): { selectors: string[]; specs: (Spec | null)[] } => {
  const own = splitTop(rule.selector);
  // an at-rule (@media, @layer) between two rules keeps the nesting
  let up: postcss.Node | undefined = rule.parent;
  while (up && up.type === 'atrule') up = up.parent;
  const outer = up?.type === 'rule' ? (up as postcss.Rule) : null;
  if (!outer) return { selectors: own, specs: own.map(() => null) };
  const p = nestedSelectors(outer).selectors;
  const list = p.join(', ');
  const into = (one: string, with_: string) => (one.includes('&') ? one.replaceAll('&', with_) : `${with_} ${one}`);
  const selectors: string[] = [];
  const specs: (Spec | null)[] = [];
  for (const one of own) {
    const spec = parseSelector(into(one, `:is(${list})`)).spec;
    for (const alt of p) {
      selectors.push(into(one, alt));
      specs.push(p.length > 1 ? spec : null);
    }
  }
  return { selectors, specs };
};
const entriesOf = (sheets: Sheet[]): Entry[] => {
  const out: Entry[] = [];
  let order = 0;
  const anonymous: Anonymous = new Map();
  for (const { file, css } of sheets) {
    postcss.parse(stripCssComments(css)).walkDecls((decl) => {
      order += 1;
      if (decl.prop.startsWith('--')) return;
      // R36 F5: a declaration under an at-rule nested in a rule belongs to that rule (and the at-rule conditions it)
      const rule = ruleOf(decl);
      if (!rule) return;
      let conditional = false;
      let keyframes: string | undefined;
      for (let node: postcss.Node | undefined = decl.parent; node && node.type !== 'root'; node = node.parent) {
        if (node.type === 'atrule' && (node as postcss.AtRule).name !== 'layer') conditional = true;
        if (node.type === 'atrule' && /keyframes$/i.test((node as postcss.AtRule).name))
          keyframes ??= (node as postcss.AtRule).params.trim();
      }
      const nested = nestedSelectors(rule);
      nested.selectors.forEach((one, k) => {
        if (!selectorInDefault(one)) return;
        const selector = one.replace(/\s+/g, ' ');
        const parsed = parseSelector(selector, file.endsWith('.module.scss') ? file : '');
        const spec = nested.specs[k];
        out.push({
          file,
          order,
          prop: decl.prop.toLowerCase(),
          value: decl.value,
          selector,
          parsed: spec && cmpSpec(spec, parsed.spec) > 0 ? { ...parsed, spec } : parsed,
          // R34 F6 rule 5: an uncertain carrier condition never clears a read
          conditional: conditional || selector.includes('data-color-scheme') || !certainInDefault(one),
          layer: layerOf(decl, anonymous),
          important: decl.important,
          keyframes,
        });
      });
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
  /** the element is the wrapper's direct child: an override `<wrapper> > <token>` covers it (R1-27 F4) */
  direct?: boolean;
  evidence: { file: string; contains: string[] }[];
};
const ALWAYS_INSIDE: AlwaysInside[] = [
  {
    // Drawer renders its `.drawer` div as the only child of the primitive's MuiDrawer-paper.
    file: 'src/core/Drawer/Drawer.module.scss',
    token: '.drawer',
    wrappers: ['.MuiDrawer-paper', ':has(>.drawer)'],
    direct: true,
    evidence: [
      { file: 'src/core/Drawer/Drawer.tsx', contains: ['    >\n      <div className={classNames(styles.drawer,'] },
      {
        file: 'src/primitives/react/Drawer/Drawer.tsx',
        contains: ["'MuiDrawer-paper',", 'ref={setPaper}', '    >\n      {children}\n    </div>'],
      },
    ],
  },
];
const insideOf = (b: Entry, chain: string[], table: AlwaysInside[]) =>
  table.flatMap(({ file, token, wrappers }) => {
    if (file !== b.file) return [];
    const local = file.endsWith('.module.scss') && token.startsWith('.') ? `.${file}|${token.slice(1)}` : token;
    return chain.includes(local) || chain.includes(token) ? wrappers : [];
  });
/** `b` with `extra` tokens on its subject (the same elements narrowed; specificity stays the read's own). */
const narrowed = (b: Entry, extra: string[], where: 'subject' | 'ancestors' = 'subject'): Entry => ({
  ...b,
  parsed: {
    ...b.parsed,
    alternatives: b.parsed.alternatives.map((alt) =>
      where === 'ancestors'
        ? { ...alt, ancestors: [...new Set([...alt.ancestors, ...extra])] }
        : {
            ...alt,
            subject: [...new Set([...alt.subject, ...extra])],
            steps: alt.steps.map((st, i) =>
              i === alt.steps.length - 1 ? { ...st, tokens: [...new Set([...st.tokens, ...extra])] } : st,
            ),
          },
    ),
  },
});
/**
 * Union of overrides (R1-27): `o` with subject `:not(X, Y)` covers `b` when it covers `b:not(X, Y)` and each skipped
 * variant (`b` + X, `b` + Y; single compounds only) is covered in turn. Depth-limited.
 */
const coveredBy = (b: Entry, candidates: Entry[], alwaysInside: AlwaysInside[], depth = 0): boolean => {
  if (candidates.some((o) => overrides(o, b, alwaysInside))) return true;
  if (depth >= 3) return false;
  const local = b.file.endsWith('.module.scss') ? b.file : '';
  return candidates.some((o) =>
    o.parsed.alternatives.some((oAlt) =>
      (['subject', 'ancestors'] as const).some((where) => {
        const has = b.parsed.alternatives.flatMap((alt) => alt[where]);
        const nots = oAlt[where].filter((t) => t.startsWith(':not(') && !has.includes(t));
        if (!nots.length || !overrides(o, narrowed(b, nots, where), alwaysInside)) return false;
        return nots.every((not) =>
          splitTop(not.slice(5, -1)).every((part) => {
            const parsed = parseSelector(part, local);
            return (
              parsed.alternatives.length > 0 &&
              parsed.alternatives.every(
                (alt) =>
                  alt.steps.length === 1 &&
                  coveredBy(narrowed(b, alt.subject, where), candidates, alwaysInside, depth + 1),
              )
            );
          }),
        );
      }),
    ),
  );
};
/** A strict override reaches exactly the read's structure: same compounds and combinators, each no narrower. */
const sameSteps = (o: Step[], b: Step[]) =>
  o.length === b.length && o.every((st, i) => st.comb === b[i].comb && subset(st.tokens, b[i].tokens));
/** Wrapper token lists of which `b`'s own element (its subject carries the token) is a proven direct child. */
const directInside = (b: Entry, subject: string[], table: AlwaysInside[]) =>
  table.filter((entry) => entry.direct && insideOf(b, subject, [entry]).length).map((entry) => entry.wrappers);
/** Does override `o` win over read `b` for every element `b` matches (cascade approximation)? */
const overrides = (o: Entry, b: Entry, alwaysInside: AlwaysInside[] = ALWAYS_INSIDE): boolean => {
  if (o.conditional || o.parsed.lossy || !sameProperty(o.prop, b.prop) || o.parsed.pseudoEl !== b.parsed.pseudoEl)
    return false;
  // R35 F3 cascade origin: an important read loses only to an important override, and then layers invert (not
  // modelled: same layer only); a normal layered override never beats a read outside its layer (layer order is not
  // modelled), while an unlayered one beats a layered read and falls through to the usual test (sound: a subset).
  if (b.important && (!o.important || o.layer !== b.layer)) return false;
  if (o.layer !== null && o.layer !== b.layer) return false;
  const sameSheet = o.file === b.file;
  const bySpec = cmpSpec(o.parsed.spec, b.parsed.spec);
  if (bySpec < 0 || (bySpec === 0 && !(sameSheet && o.order > b.order))) return false;
  return b.parsed.alternatives.every((bAlt) => {
    const chain = [...bAlt.subject, ...bAlt.ancestors, ...bAlt.structural];
    const reach = [...bAlt.ancestors, ...bAlt.structural, ...insideOf(b, chain, alwaysInside)];
    return o.parsed.alternatives.some(
      (oAlt) =>
        oAlt.subject.length > 0 &&
        // R1-27 F4: a child/sibling combinator narrows the override to that exact structure
        // a SAME_ELEMENT mapping on either side holds only for a read in that mapping's sheets (own-core DOM)
        [...oAlt.mapped, ...bAlt.mapped].every((sheets) => sheets.some((dir) => b.file.startsWith(dir))) &&
        (!oAlt.strict ||
          sameSteps(oAlt.steps, bAlt.steps) ||
          (oAlt.steps.length === 2 &&
            oAlt.steps[1].comb === '>' &&
            directInside(b, bAlt.subject, alwaysInside).some((wrappers) => subset(oAlt.steps[0].tokens, wrappers)))) &&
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
/** `via`: the component the colour prop paints through (ICON_PAINT); absent = a plain inline style. */
type InlineRead = { file: string; prop: string; value: string; scope?: ClassScope; via?: 'Icon' | 'StyledSVG' };
/**
 * ICON_PAINT. StyledSVG writes its colour props as `--vg-svg-*` and StyledSVG.compat.scss paints with them. These names
 * count as defined only because every writer is proven (VG_SVG_WRITERS) and the callers' values are read instead
 * (Icon / StyledSVG reads, `via`). A sheet rule only counts as rescuing those reads when it does not rely on them.
 */
const VG_SVG_NAMES = [
  '--vg-svg-fill',
  '--vg-svg-hover-fill',
  '--vg-svg-rect-fill',
  '--vg-svg-size',
  '--vg-svg-fill-opacity',
  '--vg-svg-repeat',
];
const VG_SVG_WRITERS = ['src/core/SearchableSelect/SearchableSelect.tsx', 'src/core/StyledSVG/StyledSVG.tsx'];
/** Files whose code names a `--vg-svg-*` property in a string (a write, setProperty, or a read: all count). */
const vgSvgWriters = (files: { file: string; text: string }[]): string[] =>
  files
    .filter(({ file, text }) => {
      if (!text.includes('--vg-svg-')) return false;
      let found = false;
      const visit = (n: ts.Node) => {
        if (ts.isStringLiteralLike(n) && /^--vg-svg-/.test(n.text)) found = true;
        if (!found) n.forEachChild(visit);
      };
      visit(ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
      return found;
    })
    .map((f) => f.file)
    .sort();
/** The compat rule each `via` property must beat (StyledSVG.compat.scss, appended last: equal specificity loses). */
const VG_SVG_BASE: Record<string, { spec: Spec; target: string; state: string[] }> = {
  fill: { spec: [0, 1, 1], target: 'path', state: [] },
  'hover-fill': { spec: [0, 2, 1], target: 'path', state: [':hover', '.hover'] },
  'rect-fill': { spec: [0, 1, 1], target: 'rect', state: [] },
};
const debtOf = (
  sheets: Sheet[],
  defs: Map<string, Def[]>,
  runtime: Set<string>,
  inline: InlineRead[] = [],
  inherits: Inherits = INHERITS,
  alwaysInside: AlwaysInside[] = ALWAYS_INSIDE,
  scripts?: string[],
  children?: ChildClasses,
): Map<string, number> => {
  // An inline read is resolved as its own reader (file + element classes), so scoped definitions stay per element.
  const readerOf = (read: InlineRead) =>
    read.scope?.length ? `${read.file}\u0001${JSON.stringify(read.scope)}` : read.file;
  const scopes = new Map(inline.map((read) => [readerOf(read), read.scope ?? []]));
  const scopeOf = (reader: string) => scopes.get(reader) ?? [];
  const missing = unresolved(defs, new Set([...runtime, ...VG_SVG_NAMES]), inherits, scopeOf);
  // a rescue must resolve without the --vg-svg-* names it would otherwise lean on
  const missingBare = unresolved(
    defs,
    new Set([...runtime].filter((n) => !VG_SVG_NAMES.includes(n))),
    inherits,
    scopeOf,
  );
  const entries = entriesOf(sheets);
  const resolving = new Map<string, Entry[]>();
  const reads: { entry: Entry; names: string[] }[] = [];
  for (const entry of entries) {
    const names = [...new Set(missing(entry.value, entry.file))];
    if (names.length) reads.push({ entry, names });
    else resolving.set(entry.prop, [...(resolving.get(entry.prop) ?? []), entry]);
  }
  const shorthandOf = (prop: string) => Object.keys(LONGHANDS).filter((s) => LONGHANDS[s].includes(prop));
  // KEYFRAMES: a global sheet's @keyframes step runs only on elements whose animation names it. Unreachable in the
  // default look when no script names it and every default-look rule naming it is overridden (animation-name, or the
  // shorthand) by one that names something else. A module sheet's keyframes are exported: not modeled.
  const animationNames = (value: string) => value.split(/[\s,()]+/);
  // R1-28 F2: a name can arrive through a custom property. A var() in a default-look animation value is known only when
  // its whole chain is Vanguard-defined; a custom property whose value names N anywhere makes N reachable.
  // R1-29 F2: a name product TS or an inline style writes holds a value the CSS never shows: unknown
  const knownVar = (name: string, seen = new Set<string>()): boolean => {
    if (seen.has(name)) return true;
    seen.add(name);
    if (runtime.has(name)) return false;
    const found = defs.get(name) ?? [];
    return found.length > 0 && found.every((d) => varCalls(d.value).every((c) => knownVar(c.name, seen)));
  };
  const unreachable = (name: string) => {
    if (!scripts) return false;
    const word = new RegExp(`(^|[^\\w-])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\w-]|$)`);
    if (scripts.some((text) => word.test(text))) return false;
    if ([...defs.values()].flat().some((d) => animationNames(d.value).includes(name))) return false;
    const isAnimation = (e: Entry) => e.prop === 'animation-name' || e.prop === 'animation';
    const animations = entries.filter((e) => isAnimation(e) && !e.keyframes);
    if (animations.some((e) => !varCalls(e.value).every((c) => knownVar(c.name)))) return false;
    const users = animations.filter((e) => animationNames(e.value).includes(name));
    const others = animations.filter((e) => !animationNames(e.value).includes(name));
    return users.every((u) =>
      coveredBy(
        u,
        others.filter((o) => o.prop === u.prop || o.prop === 'animation').map((o) => ({ ...o, prop: u.prop })),
        alwaysInside,
      ),
    );
  };
  // R1-28 F2: CSS Modules `composes` adds classes to an element that the TSX never names. A sheet that composes, or is
  // composed from (`composes: x from './K.module.scss'`), has unknown classes on its elements: DEAD_CHILD skips it.
  const composed = new Set<string>();
  for (const { file, css } of sheets) {
    for (const m of css.matchAll(/(?:^|[;{\s])composes\s*:\s*([^;}]+)/g)) {
      const from = /\bfrom\s+(['"])(.+?)\1/.exec(m[1]);
      composed.add(from ? path.normalize(path.join(path.dirname(file), from[2])) : file);
    }
  }
  const rows = new Map<string, number>();
  for (const { entry, names } of reads) {
    if (entry.keyframes && !entry.file.endsWith('.module.scss') && unreachable(entry.keyframes)) continue;
    if (children && !composed.has(entry.file) && deadChild(entry, children)) continue;
    const candidates = [entry.prop, ...(LONGHANDS[entry.prop] ?? []), ...shorthandOf(entry.prop)].flatMap(
      (p) => resolving.get(p) ?? [],
    );
    if (coveredBy(entry, candidates, alwaysInside)) continue;
    for (const name of names) {
      const key = `${entry.file} :: ${entry.selector} :: ${entry.prop} :: ${name}`;
      rows.set(key, (rows.get(key) ?? 0) + 1);
    }
  }
  // ICON_PAINT rescue: a default-look `fill` rule on the glyph's paths (rects) that beats the compat rule, whose every token
  // the Icon / StyledSVG elements or the read's placed ancestors carry, and whose value resolves on its own.
  const vgSvgRescued = (read: InlineRead): boolean => {
    const base = VG_SVG_BASE[read.prop];
    if (!read.via || !base) return false;
    const known = new Set([
      base.target,
      'svg',
      '.vg-styled-svg',
      '.vg-styled-svg--size',
      `.vg-styled-svg--${read.prop}`,
      '[data-slot=styled-svg]',
      ...base.state,
      ...(read.via === 'Icon'
        ? [
            'span',
            '[data-slot=icon]',
            '[data-icon]',
            '[data-size]',
            '.vg-styled-svg--fill',
            '.vg-styled-svg--hover-fill',
          ]
        : []),
    ]);
    const placed = (token: string) => {
      const m = /^\.(.+)\|([\w-]+)$/.exec(token);
      return !!m && (read.scope ?? []).some((sc) => sc.sheet === m[1] && sc.classes.includes(camel(m[2])));
    };
    return entries.some(
      (e) =>
        e.prop === 'fill' &&
        !e.conditional &&
        !e.parsed.lossy &&
        !e.keyframes &&
        e.parsed.pseudoEl === '' &&
        cmpSpec(e.parsed.spec, base.spec) > 0 &&
        e.parsed.alternatives.some(
          (alt) =>
            !alt.strict &&
            alt.subject.includes(base.target) &&
            [...alt.subject, ...alt.ancestors, ...alt.structural].every((t) => known.has(t) || placed(t)),
        ) &&
        missingBare(e.value, e.file).length === 0,
    );
  };
  for (const read of inline) {
    if (vgSvgRescued(read)) continue;
    for (const name of missing(read.value, readerOf(read))) {
      if (name.includes('\u0000')) continue; // a name built at run time: unknown statically
      const key = `${read.file} :: ${read.via ?? 'style'} :: ${read.prop} :: ${name}`;
      rows.set(key, (rows.get(key) ?? 0) + 1);
    }
  }
  return rows;
};

/** Fake Vanguard names for fixtures, built by interpolation so the registry's source scanners never see them as reads. */
const DL = `--${'dl'}-`;
const VGK = `--${'vgk'}-`;

/**
 * R1-29 F2: a name as the program sees it, escapes decoded (`useIsDefaultVanguardL\\u006fok` is the hook): identifiers
 * and string/numeric keys by their value, `a.b` tags part by part; anything else (a computed key) by its text.
 */
const nameOf = (n: ts.Node): string =>
  ts.isIdentifier(n) || ts.isPrivateIdentifier(n) || ts.isStringLiteralLike(n) || ts.isNumericLiteral(n)
    ? n.text
    : ts.isPropertyAccessExpression(n)
      ? `${nameOf(n.expression)}.${n.name.text}`
      : n.getText();

/** Rows for fixture sheets + TSX with every model on (scripts = the files a keyframes name may appear in). */
const fixtureRows = (sheets: Sheet[], files: { file: string; text: string }[] = [], scripts: string[] = []) => {
  const tsx = scanTsx(files);
  return [
    ...debtOf(
      sheets,
      definitionsOf(sheets),
      tsx.runtime,
      tsx.reads,
      INHERITS,
      ALWAYS_INSIDE,
      scripts,
      childClassesOf(files),
    ).keys(),
  ].sort();
};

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

  describe('R34 F6: the default-look classifier never drops a selector that matches in a default-look document', () => {
    /** The oracle: a default-look document (switch on its carrier, nothing else carries the attribute). */
    const oracleDoc = () => {
      const doc = document.implementation.createHTMLDocument('');
      const carrier = SWITCH_ELEMENT === 'html' ? doc.documentElement : doc.body;
      carrier.setAttribute(ATTR, DEFAULT_VALUE);
      doc.body.innerHTML = '<div class="card"><span class="x"></span></div>';
      return doc;
    };
    const A = ATTR;
    const types = ['body', 'html', ':root', 'div', '', '*'];
    const conds = [
      '',
      `[${A}]`,
      `[${A}='${DEFAULT_VALUE}']`,
      `[${A}='other']`,
      `[${A}='']`,
      `:not([${A}])`,
      `:not([${A}='${DEFAULT_VALUE}'])`,
      `:not([${A}='other'])`,
      // R35 F2: the `i` case flag. (No `s`: jsdom rejects it bare and matches every element with it inside :is(), so
      // the oracle cannot judge it; the classifier keeps `s` unknown, pinned in the R35 F2 test.)
      `[${A}='${DEFAULT_VALUE.toUpperCase()}' i]`,
      `[${A}='OTHER' i]`,
      `:not([${A}='${DEFAULT_VALUE.toUpperCase()}' i])`,
    ];
    const compounds = types.flatMap((t) => conds.map((c) => `${t}${c}`)).filter(Boolean);
    const wrapped = (x: string, y: string) => [
      x,
      `:is(${x})`,
      `:where(${x})`,
      `:is(${x}, ${y})`,
      `:where(${y}, ${x})`,
      `:is(:where(${x}))`,
      `:not(${x})`,
      `:is(html ${x})`,
    ];
    const selectors = () => {
      const out: string[] = [];
      compounds.forEach((x, i) => {
        const y = compounds[(i * 7 + 3) % compounds.length];
        for (const w of wrapped(x, y))
          out.push(w, `${w} .card`, `${w} > .card`, `html ${w} .x`, `.card${conds[i % conds.length]}`);
        out.push(`${x} .card, ${y} .x`);
      });
      return [...new Set(out)];
    };

    test('sound against a jsdom matches() oracle: oracle matches => classifier applies (never the reverse)', () => {
      const doc = oracleDoc();
      const checked: string[] = [];
      const unsound: string[] = [];
      let excluded = 0;
      for (const sel of selectors()) {
        let matched: boolean;
        try {
          matched = doc.querySelector(sel) !== null;
        } catch {
          continue; // a selector the oracle cannot parse proves nothing
        }
        checked.push(sel);
        const applies = appliesInDefault(sel);
        if (!applies) excluded += 1;
        if (matched && !applies) unsound.push(sel);
      }
      expect(unsound).toEqual([]);
      // the property is not vacuous: hundreds of cases, and the classifier still excludes some
      expect(checked.length).toBeGreaterThan(1000);
      expect(excluded).toBeGreaterThan(50);
    });

    test('rule 5 oracle: a certain selector that matches in any other look also matches in the default look', () => {
      const docs = [null, '', 'other'].map((value) => {
        const doc = oracleDoc();
        const carrier = SWITCH_ELEMENT === 'html' ? doc.documentElement : doc.body;
        if (value === null) carrier.removeAttribute(ATTR);
        else carrier.setAttribute(ATTR, value);
        return doc;
      });
      const def = oracleDoc();
      const unsound: string[] = [];
      let certain = 0;
      for (const sel of selectors()) {
        let others: boolean;
        let inDefault: boolean;
        try {
          others = docs.some((doc) => doc.querySelector(sel) !== null);
          inDefault = def.querySelector(sel) !== null;
        } catch {
          continue;
        }
        if (!splitTop(sel).every(certainInDefault)) continue;
        certain += 1;
        if (others && !inDefault) unsound.push(sel);
      }
      expect(unsound).toEqual([]);
      expect(certain).toBeGreaterThan(500);
      // an unknown on the carrier is not certain: it may only add rows
      expect(certainInDefault(`body:hover[${A}] .x`)).toBe(false);
      expect(certainInDefault(`body[${A}='${DEFAULT_VALUE}'] .x`)).toBe(true);
    });

    test("R1's example and the known exclusions", () => {
      expect(appliesInDefault(`:is(body:not([${A}]), body[${A}='${DEFAULT_VALUE}']) .card`)).toBe(true);
      expect(appliesInDefault(`:is(body:not([${A}]), body[${A}='other']) .card`)).toBe(false);
      expect(appliesInDefault(`:where(:is(body:not([${A}]))) .card`)).toBe(false);
      expect(appliesInDefault(`[${A}='other'] .card`)).toBe(false);
      expect(appliesInDefault(`:is(body:not([${A}]), .x) .card`)).toBe(true);
    });

    test("R35 F2: R1's case-flag examples follow the flag", () => {
      const UP = DEFAULT_VALUE.toUpperCase();
      expect(appliesInDefault(`body[${A}='${UP}' i] .card`)).toBe(true);
      expect(certainInDefault(`body[${A}='${UP}' i] .card`)).toBe(true);
      expect(appliesInDefault(`body:not([${A}='${UP}' i]) .card`)).toBe(false);
      expect(certainInDefault(`body:not([${A}='${UP}' i]) .card`)).toBe(false);
      // `s` is unknown: it counts as a read and never clears one
      expect(appliesInDefault(`body[${A}='${UP}' s] .card`)).toBe(true);
      expect(certainInDefault(`body[${A}='${DEFAULT_VALUE}' s] .card`)).toBe(false);
      expect(appliesInDefault(`body[${A}='${UP}'] .card`)).toBe(false);
    });

    test('product fact the rules rely on: only the switch carrier ever carries the attribute', () => {
      // outside specs/stories/test helpers, product code names the attribute only as the constant it writes on body
      const files = fs
        .readdirSync(path.join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' })
        .filter((f) => /\.(ts|tsx)$/.test(f))
        .map((f) => path.join('src', f))
        .filter(
          (f) =>
            !/(\.spec\.|\.stories\.|\.story\.|\/stories\/|\.generated\.|\/test-utils\/|AccentThemeFrames\/accent-story-themes)/.test(
              f,
            ),
        );
      const naming = files.filter((f) => fs.readFileSync(path.join(repoRoot, f), 'utf8').includes(`'${A}'`));
      expect(naming).toEqual(['src/helpers/is-design-language.ts']);
      expect(fs.readFileSync(path.join(repoRoot, 'src/helpers/is-design-language.ts'), 'utf8')).toContain(
        `export const DESIGN_LANGUAGE_BODY_ATTRIBUTE = '${A}';`,
      );
      expect(SWITCH_ELEMENT).toBe('body');
    });
  });

  describe('R35 F3: the override model follows cascade layers, !important and native nesting', () => {
    const f = 'src/k/k.scss';
    const rows = (css: string) => {
      const sheets = [{ file: f, css }];
      return [...debtOf(sheets, definitionsOf(sheets), new Set(), []).keys()];
    };
    const read = `${f} :: .card :: color :: --host-ink`;
    const base = '.card { color: var(--host-ink); }';

    test('baseline: a later same-specificity unlayered rule clears the read; nothing else is a row', () => {
      expect(rows(base)).toEqual([read]);
      expect(rows(`${base} .card { color: red; }`)).toEqual([]);
    });

    test('a later rule inside @layer never clears an earlier unlayered read (unlayered beats layered)', () => {
      expect(rows(`${base} @layer defaults { .card { color: red; } }`)).toEqual([read]);
      expect(rows(`${base} @layer { .card { color: red; } }`)).toEqual([read]);
      expect(rows(`@layer { ${base} } @layer { .card { color: red; } }`)).toEqual([read]);
      expect(rows(`@layer { ${base} .card { color: red; } }`)).toEqual([]);
      // a read in one layer, an override in another: layer order is not modelled, so no credit
      expect(rows(`@layer a { ${base} } @layer b { .card { color: red; } }`)).toEqual([
        `${f} :: .card :: color :: --host-ink`,
      ]);
      // same layer: the ordinary specificity/order rule; unlayered over layered: wins
      expect(rows(`@layer a { ${base} .card { color: red; } }`)).toEqual([]);
      expect(rows(`@layer a { ${base} } .card { color: red; }`)).toEqual([]);
    });

    test('!important: a read marked important is cleared only by an important override', () => {
      const imp = '.card { color: var(--host-ink) !important; }';
      expect(rows(`${imp} .card { color: red; }`)).toEqual([read]);
      expect(rows(`${imp} .card { color: red !important; }`)).toEqual([]);
    });

    test('native nesting: an inner rule carries its parent selector', () => {
      expect(rows(`${base} .host { .card { color: red; } }`)).toEqual([read]);
      expect(rows(`${base} .host { & .card { color: red; } }`)).toEqual([read]);
      // `&` alone is the parent itself: `.card { & { … } }` is `.card`
      expect(rows(`${base} .card { & { color: red; } }`)).toEqual([]);
      // a nested read is keyed and scoped by its full selector
      expect(rows('.host { .card { color: var(--host-ink); } }')).toEqual([
        `${f} :: .host .card :: color :: --host-ink`,
      ]);
      // the parent's specificity counts (`:is()` semantics): `#a .card` from `#a, .b { .card {} }` beats `.b .card`
      expect(rows('#a, .b { .card { color: var(--host-ink); } } .b .card { color: red; }')).toEqual([
        `${f} :: #a .card :: color :: --host-ink`,
        `${f} :: .b .card :: color :: --host-ink`,
      ]);
    });
  });

  describe('R36 F4/F5: complex :is() reach and custom-property definitions under layers and nesting', () => {
    const f = 'src/k/k.scss';
    const rows = (css: string) => {
      const sheets = [{ file: f, css }];
      return [...debtOf(sheets, definitionsOf(sheets), new Set(), []).keys()];
    };
    const host = `${f} :: .card :: color :: --host-ink`;
    const card = `${f} :: .card :: color :: --card-ink`;

    test("F4 (R1's input): a nested complex :is(& .card) override keeps its .host ancestor and clears nothing", () => {
      expect(rows('.card { color: var(--host-ink) } .host { :is(& .card) { color: red } }')).toEqual([host]);
      expect(rows('.card { color: var(--host-ink) } :is(.host .card) { color: red }')).toEqual([host]);
      expect(rows('.card { color: var(--host-ink) } .card:is(.host .card) { color: red }')).toEqual([host]);
      // a complex :is() argument that does not narrow (one alternative is the bare subject) still clears nothing: unknown
      expect(rows('.card { color: var(--host-ink) } .card { color: red }')).toEqual([]);
    });

    test('F4 reach oracle: a credited override matches every element the read matches (jsdom matches())', () => {
      const doc = document.implementation.createHTMLDocument('');
      doc.body.innerHTML =
        '<div class="card"></div><div class="host"><div class="card"></div></div><div class="a"><div class="card"></div></div>' +
        '<div class="host a"><div class="card"></div></div><div class="host"><div class="a"><div class="card"></div></div></div>';
      const elements = [...doc.querySelectorAll('*')];
      const reads = ['.card', '.host .card', '.a .card', '.host .a .card'];
      const overrides = [
        '.card',
        '.host .card',
        ':is(.host .card)',
        ':is(.host, .a) .card',
        '.card:is(.host .card)',
        ':is(.host .card, .card)',
        ':is(.a .card, .host .card)',
        ':where(.host .card)',
        ':where(.host) .card',
        '.host :is(.card)',
        ':is(.host) :is(.a .card)',
        '.host :is(.a .card)',
        ':is(.host .a) .card',
      ];
      const unsound: string[] = [];
      let credited = 0;
      for (const b of reads) {
        for (const o of overrides) {
          // the override is later, and as specific as the read (one extra class makes it at least as specific)
          const css = `${b} { color: var(--host-ink); } ${o}.card, ${o} { color: red; }`;
          if (rows(css).length) continue;
          credited += 1;
          const missed = elements.filter((el) => el.matches(b) && !el.matches(o) && !el.matches(`${o}.card`));
          if (missed.length) unsound.push(`${b} <- ${o}`);
        }
      }
      expect(unsound).toEqual([]);
      expect(credited).toBeGreaterThan(5);
    });

    test("F5 (R1's input): important layered definitions invert, so the earlier layer's `initial` wins", () => {
      expect(
        rows(
          '@layer a, b; @layer a { .card { --card-ink: initial !important; color: var(--card-ink); } } @layer b { .card { --card-ink: red !important; } }',
        ),
      ).toEqual([card]);
      // normal layers: the later-ranked layer's `initial` beats the earlier layer's red
      expect(
        rows(
          '@layer a, b; @layer a { .card { --card-ink: red; color: var(--card-ink); } } @layer b { .card { --card-ink: initial; } }',
        ),
      ).toEqual([card]);
      // an unlayered `initial` beats a layered red; an important `initial` beats a normal red
      expect(
        rows('@layer a { .card { --card-ink: red; color: var(--card-ink); } } .card { --card-ink: initial; }'),
      ).toEqual([card]);
      expect(
        rows('.card { --card-ink: red; color: var(--card-ink); } .card { --card-ink: initial !important; }'),
      ).toEqual([card]);
      // controls: a layered `initial` loses to an unlayered red; a normal `initial` loses to an important red
      expect(
        rows('.card { --card-ink: red; color: var(--card-ink); } @layer a { .card { --card-ink: initial; } }'),
      ).toEqual([]);
      expect(
        rows('.card { --card-ink: red !important; color: var(--card-ink); } .card { --card-ink: initial; }'),
      ).toEqual([]);
    });

    test("F5 (R1's input): a definition nested in a classic-only rule is not a default-look definition", () => {
      expect(
        rows(
          `body:not([${ATTR}=${DEFAULT_VALUE}]) {\n  :root { --card-ink: red; }\n}\n.card { color: var(--card-ink); }`,
        ),
      ).toEqual([card]);
      expect(
        rows(`body:not([${ATTR}=${DEFAULT_VALUE}]) { --card-ink: red; } .card { color: var(--card-ink); }`),
      ).toEqual([card]);
      // a declaration under a nested at-rule belongs to the enclosing rule
      expect(
        rows(
          `body:not([${ATTR}=${DEFAULT_VALUE}]) { @media screen { --card-ink: red; } } .card { color: var(--card-ink); }`,
        ),
      ).toEqual([card]);
      // control: nested in a default-look scope it is global
      expect(
        rows(`body[${ATTR}=${DEFAULT_VALUE}] { :root { --card-ink: red; } } .card { color: var(--card-ink); }`),
      ).toEqual([]);
    });
  });

  describe('R37 F3/F4: a definition counts only if it can win the cascade and reaches the read', () => {
    const f = 'src/k/k.scss';
    const rows = (css: string) => {
      const sheets = [{ file: f, css }];
      return [...debtOf(sheets, definitionsOf(sheets), new Set(), []).keys()];
    };
    const ink = `${f} :: .card :: color :: --ink`;

    test("F3 (R1's inputs): a later same-layer or unlayered keyword voids the earlier value", () => {
      expect(rows('@layer a {\n  .card { --ink: red; color: var(--ink); }\n  .card { --ink: initial; }\n}')).toEqual([
        ink,
      ]);
      expect(rows('.card { --ink: red; color: var(--ink); } .card { --ink: initial; }')).toEqual([ink]);
      // a narrower rival on the same element (higher specificity)
      expect(rows('.card { --ink: red; color: var(--ink); } .x.card { --ink: inherit; }')).toEqual([ink]);
      // KNOWN APPROXIMATION: a rival on another selector (it may or may not share the element) is not followed
      expect(rows('.card { --ink: red; color: var(--ink); } .other { --ink: initial; }')).toEqual([]);
      // controls: an earlier keyword of no higher specificity loses; a more specific value wins
      expect(rows('.card { --ink: initial; } .card { --ink: red; color: var(--ink); }')).toEqual([]);
      expect(rows('.card { --ink: initial; } .card.card { --ink: red; } .card { color: var(--ink); }')).toEqual([]);
    });

    test("F3 (R1's input): a later-ranked layer's unresolved value wins over the earlier layer's red", () => {
      expect(
        rows(
          '@layer a, b;\n@layer a { .card { --ink: red; color: var(--ink); } }\n@layer b { .card { --ink: var(--host-ink); } }',
        ),
      ).toEqual([`${f} :: .card :: color :: --host-ink`]);
      // unlayered and later, same specificity: the host value wins too
      expect(rows('.card { --ink: red; color: var(--ink); } .card { --ink: var(--host-ink); }')).toEqual([
        `${f} :: .card :: color :: --host-ink`,
      ]);
      // a rival that resolves keeps the name defined
      expect(rows('.card { --ink: red; color: var(--ink); } .card { --ink: blue; }')).toEqual([]);
    });

    test("R39 F3 (R1's input): a broader rival that wins (important, later-ranked layer) voids a narrower definition", () => {
      expect(
        rows('.card.hot { --ink: red; color: var(--ink); }\n.card { --ink: var(--host-ink) !important; }'),
      ).toEqual([`${f} :: .card.hot :: color :: --host-ink`]);
      expect(
        rows(
          '@layer a, b; @layer a { .card.hot { --ink: red; color: var(--ink); } } @layer b { .card { --ink: var(--host-ink); } }',
        ),
      ).toEqual([`${f} :: .card.hot :: color :: --host-ink`]);
      expect(rows('.card.hot { --ink: red; color: var(--ink); } :where(.card) { --ink: initial !important; }')).toEqual(
        [`${f} :: .card.hot :: color :: --ink`],
      );
      // controls: a broader normal rival of lower specificity loses; the inverse (narrower unresolved rival) stays debt
      expect(rows('.card.hot { --ink: red; color: var(--ink); } .card { --ink: var(--host-ink); }')).toEqual([]);
      expect(rows('.card { --ink: red; color: var(--ink); } .card.hot { --ink: var(--host-ink) !important; }')).toEqual(
        [`${f} :: .card :: color :: --host-ink`],
      );
    });

    test('F3: a conditional rival (@media) or a rival in an uncertain scope may still win', () => {
      expect(
        rows('.card { --ink: red; color: var(--ink); } @media (min-width: 1px) { .card { --ink: initial; } }'),
      ).toEqual([ink]);
      expect(rows('.card { --ink: red; color: var(--ink); } .card:hover { --ink: initial; }')).toEqual([ink]);
    });

    test("F4 KNOWN APPROXIMATION (R1's inputs): a same-sheet definition counts for every read of its sheet", () => {
      // These are false passes, pinned so a change of the approximation shows here. A selector-reach rule (definition
      // compounds mapped onto the read's ancestor chain) closes them but adds 190 rows on shipped sheets, almost all
      // elements related only through component markup (e.g. a MUI toggle button inside its group container): the
      // scan would need each component's DOM. See hostless-debt.md 4.1.
      expect(rows('.host { & .card { --ink: red; } } .card { color: var(--ink); }')).toEqual([]);
      expect(rows('.host { --ink: red; } .card { color: var(--ink); }')).toEqual([]);
      // a definition in another sheet is never visible to an element-scoped read (unchanged)
      const sheets = [
        { file: 'src/k/a.scss', css: '.host { --ink: red; }' },
        { file: f, css: '.card { color: var(--ink); }' },
      ];
      expect([...debtOf(sheets, definitionsOf(sheets), new Set(), []).keys()]).toEqual([ink]);
    });
  });

  describe('D20 (C1 unit 2): `:not([attr=default])` excludes the default look; `:where(body[attr])` is a global scope', () => {
    const on = `body[${ATTR}='${DEFAULT_VALUE}']`;
    const off = `body:not([${ATTR}='${DEFAULT_VALUE}'])`;
    const f = 'src/k/K.module.scss';
    const tokens = { file: 'tokens.css', css: `${on} { ${DL}line: red; }` };
    const rows = (css: string) => {
      const sheets = [tokens, { file: f, css }];
      return [...debtOf(sheets, definitionsOf(sheets), new Set(), []).keys()];
    };
    const read = `${f} :: .a :: border-bottom :: --h`;

    test('scope: a negated default value never applies; a negated other value does', () => {
      expect(appliesInDefault(`${off} .x`)).toBe(false);
      expect(appliesInDefault(`:where(${off}) .x`)).toBe(false);
      expect(appliesInDefault(`body:not([${ATTR}=other]) .x`)).toBe(true);
      expect(appliesInDefault(`${off} .x, .y`)).toBe(true);
    });

    test('R32 F4 / R33 F7: only a negation on the switch carrier (body) excludes the default look; a child or html negation does not', () => {
      // a plain .card in a default-look body matches: the child carries no preset attribute of its own
      const child = `${on} .card:not([${ATTR}='${DEFAULT_VALUE}'])`;
      expect(appliesInDefault(`${child} .x`)).toBe(true);
      expect(rows(`${child} { color: var(--host-ink); }`)).toEqual([`${f} :: ${child} :: color :: --host-ink`]);
      expect(appliesInDefault(`.x:not([${ATTR}])`)).toBe(true);
      // the scope compound still decides, bare or wrapped, in any position of the chain's root
      expect(appliesInDefault(`${off} .x`)).toBe(false);
      expect(appliesInDefault(`:where(${off}) .x`)).toBe(false);
      expect(appliesInDefault(`:is(${off}) .x`)).toBe(false);
      // R33 F7: the switch lives on registry.switch.element (body in 5.0). A negation on another root compound tests an
      // element that never carries the attribute, so it holds: R1's selector matches a .card in a default-look body.
      expect(SWITCH_ELEMENT).toBe('body');
      expect(appliesInDefault(`html:not([${ATTR}]) .card`)).toBe(true);
      expect(rows(`html:not([${ATTR}]) .card { color: var(--host-ink); }`)).toEqual([
        `${f} :: html:not([${ATTR}]) .card :: color :: --host-ink`,
      ]);
      expect(appliesInDefault(`:root:not([${ATTR}='${DEFAULT_VALUE}']) .x`)).toBe(true);
      expect(appliesInDefault(`:where(html:not([${ATTR}])) .x`)).toBe(true);
      expect(appliesInDefault(`html body:not([${ATTR}]) .x`)).toBe(false);
      // comma lists are judged per selector
      expect(appliesInDefault(`${off} .x, ${child}`)).toBe(true);
      expect(appliesInDefault(`${off} .x, :where(${off}) .y`)).toBe(false);
    });

    test('positive: a same-specificity `:where(body[attr=default])` override later in the sheet clears the read', () => {
      expect(
        rows(
          `.a { border-bottom: 1px solid var(--h); } :where(${on}) .a { border-bottom: 1px solid var(--h, var(${DL}line)); }`,
        ),
      ).toEqual([]);
    });

    test('negative: an override or a definition under `body:not([attr=default])` does not hold in the default look', () => {
      expect(rows(`.a { border-bottom: 1px solid var(--h); } ${off} .a { border-bottom: 1px solid red; }`)).toEqual([
        read,
      ]);
      expect(rows(`${off} { --h: red; } .a { border-bottom: 1px solid var(--h); }`)).toEqual([read]);
      // a read there is not a default-look read
      expect(rows(`${off} .a { color: var(--h2); }`)).toEqual([]);
    });

    test('negative: the `:where` override must come later, on the same subject, and resolve', () => {
      expect(
        rows(`:where(${on}) .a { border-bottom: 1px solid red; } .a { border-bottom: 1px solid var(--h); }`),
      ).toEqual([read]);
      expect(
        rows(`.a { border-bottom: 1px solid var(--h); } :where(${on}) .b { border-bottom: 1px solid red; }`),
      ).toEqual([read]);
      expect(
        rows(
          `.a { border-bottom: 1px solid var(--h); } :where(${on}) .a { border-bottom: 1px solid var(--h, var(--host-line)); }`,
        ),
      ).toEqual([read, `${f} :: :where(${on}) .a :: border-bottom :: --host-line`]);
    });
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
      import { Text } from '@vanguard/Text/Text';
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
      import { Text } from '@vanguard/Text/Text';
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
        module: 'src/c/Box.tsx',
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
    const text = `import { Text } from '@vanguard/Text/Text';`;
    const imp = `${text} import styles from './C.module.scss';`;
    const tsx = scanTsx(
      [
        {
          file: 'src/c/A.tsx',
          text: `${text} import { Box } from './Box'; export const A = () => <Box description={<div><Text ${ink}>a</Text></div>} />;`,
        },
        {
          file: 'src/c/B.tsx',
          text: `${text} import { Box } from './Box'; export const B = () => <Box title={<Text ${ink}>b</Text>} />;`,
        },
        { file: 'src/c/D.tsx', text: `${text} export const D = () => <Other description={<Text ${ink}>d</Text>} />;` },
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
      import { Text } from '@vanguard/Text/Text';
      import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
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

  test('TSX: the design-language hook proves a look only when imported from the helper and never shadowed', () => {
    const body = `
      export const S = () => {
        const dl = useHasDesignLanguageAttribute();
        return <div style={{ color: useHasDesignLanguageAttribute() ? 'var(--a-ok, red)' : 'var(--a-classic)',
          background: dl ? 'var(--b-ok, red)' : 'var(--b-classic)' }} />;
      };`;
    const keys = (text: string) => {
      const tsx = scanTsx([{ file: 'src/s.tsx', text }]);
      return [...debtOf([], definitionsOf([]), tsx.runtime, tsx.reads).keys()].sort();
    };
    const both = ['src/s.tsx :: style :: background :: --b-classic', 'src/s.tsx :: style :: color :: --a-classic'];
    expect(keys(`import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';${body}`)).toEqual([]);
    // not imported: an ambient or local hook of that name proves nothing
    expect(keys(body)).toEqual(both);
    expect(keys(`import { useHasDesignLanguageAttribute } from './local-flags';${body}`)).toEqual(both);
    expect(
      keys(`import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
        const useHasDesignLanguageAttribute2 = 0;
        export const T = (useHasDesignLanguageAttribute: () => boolean) => useHasDesignLanguageAttribute;${body}`),
    ).toEqual(both);
    // the default-look hook through a const, guarded the same way
    const viaConst = `
      export const S = () => {
        const isDefault = useIsDefaultVanguardLook();
        return <div style={{ color: isDefault ? 'var(--c-ok, red)' : 'var(--c-classic)' }} />;
      };`;
    expect(keys(`import { useIsDefaultVanguardLook } from '@helpers/is-design-language';${viaConst}`)).toEqual([]);
    expect(keys(viaConst)).toEqual(['src/s.tsx :: style :: color :: --c-classic']);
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

  test('CHILDREN_INLINE components render their children in place, without a portal (source proof)', () => {
    for (const { file, contains } of [...CHILDREN_INLINE, ...CHILDREN_INLINE_EVIDENCE]) {
      const text = fs.readFileSync(path.join(repoRoot, file), 'utf8');
      for (const needle of contains) expect(text, file).toContain(needle);
    }
    for (const { file } of CHILDREN_INLINE) {
      expect(fs.readFileSync(path.join(repoRoot, file), 'utf8'), file).not.toMatch(/createPortal|<Portal\b/);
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

  test('TSX: JSX a local render function returns is placed at its one call site, a child `{render()}`', () => {
    const source = `
      import styles from './K.module.scss';
      import { Text } from '@vanguard/Text/Text';
      export const K = ({ on, label }) => {
        const ink = on ? 'var(--k-a)' : 'var(--k-b)';
        const renderLabel = () => {
          if (!label) return null;
          return on ? (<Text color={ink}>{label}</Text>) : label && <span style={{ color: 'var(--k-a)' }} />;
        };
        const twice = () => <i style={{ color: 'var(--k-twice)' }} />;
        const kept = () => {
          const lost = <b style={{ color: 'var(--k-lost)' }} />;
          return null;
        };
        const asProp = () => <u style={{ color: 'var(--k-prop)' }} />;
        return (
          <button className={styles.tab}>
            {renderLabel()}
            {twice()}
            {twice()}
            {kept()}
            <Wrap label={asProp()} />
          </button>
        );
      };`;
    const tsx = scanTsx([{ file: 'src/k/K.tsx', text: source }]);
    const sheets = [
      {
        file: 'src/k/K.module.scss',
        css: `.tab { --k-a: red; --k-b: red; --k-twice: red; --k-lost: red; --k-prop: red; }`,
      },
    ];
    expect([...debtOf(sheets, definitionsOf(sheets), tsx.runtime, tsx.reads).keys()].sort()).toEqual([
      // called twice, not returned, or passed as a prop: the place is not proven
      'src/k/K.tsx :: style :: color :: --k-lost',
      'src/k/K.tsx :: style :: color :: --k-prop',
      'src/k/K.tsx :: style :: color :: --k-twice',
    ]);
  });

  test('KEYFRAMES: a global keyframe step is unreachable when every default-look user is overridden and no script names it', () => {
    const on = `body[${ATTR}]:where([${ATTR}='shadcn'])`;
    const frames = '@keyframes pulse { from { opacity: 1; } to { background-color: var(--host-x); } }';
    const users = `.a .b, .a .c { animation-name: pulse; }
      ${on} .a .b, ${on} .a .c { animation-name: pulse-dl; }`;
    const rows = (sheets: Sheet[], scripts?: string[]) => [
      ...debtOf(sheets, definitionsOf(sheets), new Set(), [], INHERITS, ALWAYS_INSIDE, scripts).keys(),
    ];
    const row = 'src/k.scss :: to :: background-color :: --host-x';
    expect(rows([{ file: 'src/k.scss', css: `${frames} ${users}` }], [])).toEqual([]);
    // the model needs the scripts: without them a step read stays
    expect(rows([{ file: 'src/k.scss', css: `${frames} ${users}` }])).toEqual([row]);
    // one user the override misses (another sheet, the shorthand)
    expect(
      rows(
        [
          { file: 'src/k.scss', css: `${frames} ${users}` },
          { file: 'src/l.scss', css: '.d { animation: pulse 1s; }' },
        ],
        [],
      ),
    ).toEqual([row]);
    // an override that names the same keyframes again, or a conditional one, proves nothing
    expect(
      rows([{ file: 'src/k.scss', css: `${frames} ${users} ${on} .a .b { animation-name: pulse; }` }], []),
    ).toEqual([row]);
    expect(
      rows(
        [
          {
            file: 'src/k.scss',
            css: `${frames} .a .b { animation-name: pulse; } @media (min-width: 1px) { ${on} .a .b { animation-name: x; } }`,
          },
        ],
        [],
      ),
    ).toEqual([row]);
    // a script can name it inline (whole name, hyphens part of the name)
    expect(rows([{ file: 'src/k.scss', css: `${frames} ${users}` }], ["style={{ animation: 'pulse 2s' }}"])).toEqual([
      row,
    ]);
    expect(rows([{ file: 'src/k.scss', css: `${frames} ${users}` }], ["import x from './text-pulse-style';"])).toEqual(
      [],
    );
    // scripts are string contents only: identifiers and comments never name keyframes
    expect(
      stringsOf([
        {
          file: 'src/a.tsx',
          text: "// pulse\nconst pulse = 1; el.pulse(); x = `a ${b} pulse-x`; y = <i title='pulse' />;",
        },
      ]),
    ).toEqual(['a ', ' pulse-x', 'pulse']);
    // a module sheet's keyframes are exported names: not modeled
    expect(rows([{ file: 'src/k.module.scss', css: `${frames} ${users}` }], [])).toEqual([
      'src/k.module.scss :: to :: background-color :: --host-x',
    ]);
  });

  test('DEAD_CHILD: `.a > .b` in a module sheet never matches when no element with .a has a direct child with .b', () => {
    const css = `.a > .b { color: var(--host-b); } .a > .c { color: var(--host-c); } .a .b { border-color: var(--host-d); }`;
    const sheets = [{ file: 'src/k/K.module.scss', css }];
    const rows = (text: string) => {
      const files = [{ file: 'src/k/K.tsx', text: `import styles from './K.module.scss';\n${text}` }];
      return [
        ...debtOf(
          sheets,
          definitionsOf(sheets),
          new Set(),
          [],
          INHERITS,
          ALWAYS_INSIDE,
          [],
          childClassesOf(files),
        ).keys(),
      ].sort();
    };
    const b = 'src/k/K.module.scss :: .a > .b :: color :: --host-b';
    const c = 'src/k/K.module.scss :: .a > .c :: color :: --host-c';
    const d = 'src/k/K.module.scss :: .a .b :: border-color :: --host-d';
    const tree = (child: string) => `export const K = ({ items, on }) => (
      <div className={cx(styles.a, 'x')}>
        text
        {items.map((i) => (<div ref={r} key={i}><Input className={styles.b} /></div>))}
        {on ? <span className={styles.c} /> : null}
        <>{on && <i />}</>
        ${child}
      </div>);`;
    // .b sits one level deeper (inside the keyless div); a descendant selector still reads
    expect(rows(tree(''))).toEqual([d, c]);
    // a component child renders an unknown root; a spread may carry any class; {children} is unknown
    expect(rows(tree('<Box />'))).toEqual([d, b, c]);
    expect(rows(tree('<p {...rest} />'))).toEqual([d, b, c]);
    expect(rows(tree('{children}'))).toEqual([d, b, c]);
    // .a handed to a component, or the styles object escaping, makes every .a element unknown
    expect(rows(`${tree('')}\nexport const L = () => <Box className={styles.a} />;`)).toEqual([d, b, c]);
    expect(rows(`${tree('')}\nconst all = styles;`)).toEqual([d, b, c]);
    // a non-relative import of the same sheet is not followed: unknown
    expect(
      [
        ...debtOf(
          sheets,
          definitionsOf(sheets),
          new Set(),
          [],
          INHERITS,
          ALWAYS_INSIDE,
          [],
          childClassesOf([
            { file: 'src/k/K.tsx', text: `import styles from './K.module.scss';\n${tree('')}` },
            { file: 'src/m/M.tsx', text: "import s from '@common/k/K.module.scss';" },
          ]),
        ).keys(),
      ].sort(),
    ).toEqual([d, b, c]);
  });

  test('PROVEN_BY_STORY: an entry needs its story file and a play of that name', () => {
    const files: Record<string, string> = {
      // R1-28: the play must assert on the row's variable (an empty play is covered by the R1-28 F2 block)
      'src/a/_A.stories.tsx': `export const Paint: Story = {\n  render: () => null,\n  play: async ({ c }) => { expect(getComputedStyle(c).getPropertyValue('--a-fill')).not.toBe(''); },\n};\nexport const NoPlay: Story = { render: () => null };\nexport const Late = {};`,
    };
    const read = (file: string) => files[file] ?? null;
    const row = 'src/a/A.tsx :: style :: color :: --a-fill';
    const proof = (story: string, play: string) => ({ row, story, play });
    expect(storyProofProblems([proof('src/a/_A.stories.tsx', 'Paint')], read)).toEqual([]);
    expect(storyProofProblems([proof('src/a/_B.stories.tsx', 'Paint')], read)).toEqual([
      `${row}: story file src/a/_B.stories.tsx missing`,
    ]);
    for (const play of ['Missing', 'NoPlay', 'Pain'])
      expect(storyProofProblems([proof('src/a/_A.stories.tsx', play)], read)).toEqual([
        `${row}: no story ${play} with a play in src/a/_A.stories.tsx`,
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

  describe('ICON_PAINT: the core Icon / StyledSVG colour props paint through --vg-svg-*', () => {
    const icon = "import { Icon } from '@vanguard/Icon/Icon';\nimport styles from './I.module.scss';\n";
    const compatBase = {
      file: 'src/core/StyledSVG/StyledSVG.compat.scss',
      css: `.vg-styled-svg--fill path { fill: var(--vg-svg-fill); }
        .vg-styled-svg--hover-fill:hover path, .vg-styled-svg--hover-fill.hover path { fill: var(--vg-svg-hover-fill); }
        .vg-styled-svg--rect-fill rect { fill: var(--vg-svg-rect-fill); }`,
    };
    const tokens = { file: 'tokens.css', css: `body[${ATTR}] { ${DL}ok: red; }` };
    const rowsOf = (jsx: string, sheets: Sheet[] = [], head = icon) => {
      const all = [tokens, compatBase, ...sheets];
      const tsx = scanTsx([
        { file: 'src/i/I.tsx', text: `${head}export const I = ({ on, p }) => (<div>${jsx}</div>);` },
      ]);
      return [...debtOf(all, definitionsOf(all), tsx.runtime, tsx.reads).keys()].sort();
    };
    const row = (prop: string, name: string, via = 'Icon') => `src/i/I.tsx :: ${via} :: ${prop} :: ${name}`;

    test('reads: a host colour name, the --n900 default, the hasCircle border, both ?: arms', () => {
      expect(rowsOf('<Icon color="--n500">x</Icon>')).toEqual([row('fill', '--n500'), row('hover-fill', '--n500')]);
      expect(rowsOf('<Icon>x</Icon>')).toEqual([row('fill', '--n900'), row('hover-fill', '--n900')]);
      expect(rowsOf('<Icon color={\'--e500\'} hoverColor="var(--p500)" hasCircle={true}>x</Icon>')).toEqual([
        row('border', '--e500'),
        row('fill', '--e500'),
        row('hover-fill', '--p500'),
      ]);
      expect(rowsOf("<Icon color={on ? '--s500' : 'var(--n400)'}>x</Icon>")).toEqual([
        row('fill', '--n400'),
        row('fill', '--s500'),
        row('hover-fill', '--n400'),
        row('hover-fill', '--s500'),
      ]);
      // fillColor replaces the circle's border and fills it; with an opacity the value is transformed: not read
      expect(rowsOf('<Icon color="red" hasCircle fillColor="--n100">x</Icon>')).toEqual([
        row('background-color', '--n100'),
        row('border', '--n100'),
      ]);
      expect(rowsOf('<Icon color="red" hasCircle fillColor="--n100" fillOpacity={0.5}>x</Icon>')).toEqual([]);
    });

    test('no reads: a fallback, a Vanguard name, a plain colour, an unknown value, hasCircle false, another Icon', () => {
      expect(
        rowsOf(
          `<Icon color="var(--n500, red)">x</Icon><Icon color={'${DL}ok'}>x</Icon><Icon color="#fff" hasCircle={false}>x</Icon>
           <Icon color={p}>x</Icon><Icon {...p}>x</Icon>`,
        ),
      ).toEqual([]);
      expect(rowsOf('<Icon color="--n500">x</Icon>', [], "import { Icon } from './LocalIcon';\n")).toEqual([]);
    });

    test('hasCircle look guard: a proven default-look branch in Icon.tsx replaces the circle reads with its own', () => {
      // C3's shape (g2-parity-wave1 Icon.tsx): a never-reassigned const `hook() && hasCircle`, last in `if (hasCircle)`,
      // literal paint through an alias whose fallback is what the default look gets for a host value
      const iconSource = (edit: (text: string) => string = (t) => t) =>
        edit(`import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
export const Icon = (props) => {
  const { hasCircle } = props;
  const defaultLookCircle = useIsDefaultVanguardLook() && hasCircle;
  let { color, fillColor } = props;
  let extraStyles = { display: 'inlineBlock' };
  if (hasCircle) {
    let circleInk = color;
    extraStyles = { ...extraStyles, border: \`2px solid \${color}\` };
    if (fillColor) {
      circleInk = fillColor;
      extraStyles = { ...extraStyles, backgroundColor: fillColor };
    }
    if (defaultLookCircle) {
      extraStyles['--vanguard-icon-circle-paint'] = circleInk;
      if (fillColor) {
        extraStyles.border = '2px solid var(--vanguard-icon-circle-paint, var(${DL}ok))';
        extraStyles.backgroundColor = 'var(--vanguard-icon-circle-paint, var(${DL}ok))';
      } else {
        extraStyles.border = '2px solid var(--vanguard-icon-circle-paint, currentColor)';
      }
    }
  }
  return <span style={{ ...extraStyles }} />;
};`);
      const all = [tokens, compatBase];
      const rowsWith = (jsx: string, iconText: string) => {
        const tsx = scanTsx([
          { file: ICON_FILE, text: iconText },
          { file: 'src/i/I.tsx', text: `${icon}export const I = () => (<div>${jsx}</div>);` },
        ]);
        return [...debtOf(all, definitionsOf(all), tsx.runtime, tsx.reads).keys()]
          .filter((k) => k.startsWith('src/i/'))
          .sort();
      };
      const outlined = '<Icon color="--e500" hasCircle>x</Icon>';
      const filled = '<Icon color="red" hasCircle fillColor="--n100" fillOpacity={0.5}>x</Icon>';
      const glyph = [row('fill', '--e500'), row('hover-fill', '--e500')];
      expect(rowsWith(outlined, iconSource())).toEqual(glyph);
      expect(rowsWith(filled, iconSource())).toEqual([]);
      // the guarded literal is itself a read: a fallback that does not resolve stays a row (opacity or not)
      const hostTint = iconSource((t) => t.replaceAll(`var(${DL}ok)`, 'var(--host-tint)'));
      expect(rowsWith(filled, hostTint)).toEqual([
        row('background-color', '--host-tint'),
        row('border', '--host-tint'),
      ]);
      // not proven: the use site's circle reads stay unconditional
      const unproven = [
        (t: string) => t.replace('const defaultLookCircle', 'let defaultLookCircle'),
        (t: string) =>
          t
            .replace('useIsDefaultVanguardLook }', 'useIsDefaultVanguardLook as useLook }')
            .replace('useIsDefaultVanguardLook()', 'useLook()'),
        (t: string) => t.replace('useIsDefaultVanguardLook() && hasCircle', 'useIsDefaultVanguardLook() || hasCircle'),
        (t: string) => t.replace('  return <span', '  extraStyles.border = `2px solid ${color}`;\n  return <span'),
        (t: string) =>
          t.replace(
            "'2px solid var(--vanguard-icon-circle-paint, currentColor)'",
            "'2px solid var(--vanguard-icon-circle-paint)'",
          ),
        (t: string) =>
          t.replace(
            '  const { hasCircle } = props;',
            '  const { hasCircle } = props;\n  const useIsDefaultVanguardLook = () => true;',
          ),
        (t: string) => t.replace("from '@helpers/is-design-language'", "from './look'"),
      ];
      for (const edit of unproven)
        expect(rowsWith(outlined, iconSource(edit)), edit.toString()).toEqual([row('border', '--e500'), ...glyph]);
    });

    test('hasCircle look guard: the real Icon.tsx carries the proven default-look branch (source proof)', () => {
      // C3's proof idea (inventory/c3-icon-default-look): the product renderer itself, and its counterexamples
      const renderer = fs.readFileSync(path.join(repoRoot, ICON_FILE), 'utf8');
      expect(circleGuardOf(renderer)).toEqual({
        outlinedBorder: '2px solid currentColor',
        filledBorder: '2px solid var(--dl-tint)',
        filledBackground: 'var(--dl-tint)',
      });
      for (const [from, to] of [
        ['useIsDefaultVanguardLook() && hasCircle', 'hasCircle'],
        ['const defaultLookCircle', 'let defaultLookCircle'],
        [
          "extraStyles.backgroundColor = 'var(--vanguard-icon-circle-paint, var(--dl-tint))'",
          'extraStyles.backgroundColor = circleInk',
        ],
      ])
        expect(circleGuardOf(renderer.replace(from, to)), from).toBeUndefined();
    });

    test('StyledSVG used directly: color, hovercolor, backgroundcolor as written', () => {
      const head = "import { StyledSVG } from '@vanguard/StyledSVG/StyledSVG';\n";
      expect(
        rowsOf(
          '<StyledSVG src="a" color="var(--n500)" hovercolor="var(--p500)" backgroundcolor="var(--n100)" />',
          [],
          head,
        ),
      ).toEqual([
        row('fill', '--n500', 'StyledSVG'),
        row('hover-fill', '--p500', 'StyledSVG'),
        row('rect-fill', '--n100', 'StyledSVG'),
      ]);
    });

    test('central rescue: a default-look compat rule with a resolving fallback clears every Icon fill (hover by its own rule)', () => {
      const on = `body[${ATTR}]:where([${ATTR}='shadcn'])`;
      const fill = {
        file: compatBase.file,
        css: `${on} .vg-styled-svg--fill path { fill: var(--vg-svg-fill, currentColor); }`,
      };
      const hover = {
        file: compatBase.file,
        css: `${on} .vg-styled-svg--hover-fill:is(:hover, .hover) path { fill: var(--vg-svg-hover-fill, var(--vg-svg-fill, currentColor)); }`,
      };
      const jsx = '<Icon color="--n500" hasCircle>x</Icon>';
      // the default-look fill rule (0,2,2) also beats the compat hover rule (0,2,1): on hover the glyph keeps its fill
      expect(rowsOf(jsx, [fill])).toEqual([row('border', '--n500')]);
      // a hover rule alone clears only hover
      expect(rowsOf(jsx, [hover])).toEqual([row('border', '--n500'), row('fill', '--n500')]);
      expect(rowsOf(jsx, [fill, hover])).toEqual([row('border', '--n500')]);
      // the fallback itself must resolve, and the var it falls back from does not count as defined there
      const bad = {
        file: compatBase.file,
        css: `${on} .vg-styled-svg--fill path { fill: var(--vg-svg-fill, var(--n100)); }`,
      };
      const none = { file: compatBase.file, css: `${on} .vg-styled-svg--fill path { fill: var(--vg-svg-fill); }` };
      expect(rowsOf(jsx, [bad])).toEqual([row('border', '--n500'), row('fill', '--n500'), row('hover-fill', '--n500')]);
      expect(rowsOf(jsx, [none])).toEqual([
        row('border', '--n500'),
        row('fill', '--n500'),
        row('hover-fill', '--n500'),
      ]);
    });

    test('scoped rescue: a default-look path fill whose classes the Icon or its placed ancestors carry, beating the compat rule', () => {
      const jsx = '<span className={styles.box}><Icon className={styles.glyph} color="--n500">x</Icon></span>';
      const sheet = (css: string) => [{ file: 'src/i/I.module.scss', css }];
      expect(rowsOf(jsx, sheet(`.glyph svg path { fill: var(${DL}ok); }`))).toEqual([row('hover-fill', '--n500')]);
      expect(rowsOf(jsx, sheet(`.box [data-slot='icon'] path { fill: currentColor; }`))).toEqual([
        row('hover-fill', '--n500'),
      ]);
      // not placed / state-only / lower specificity / unresolved / a global class the scan cannot place
      // (an unresolved rescue value is also its own sheet row: only the Icon rows are asserted here)
      for (const css of [
        `.other path { fill: currentColor; }`,
        `.glyph:hover path { fill: currentColor; }`,
        `path { fill: currentColor; }`,
        `.glyph path { fill: var(--n100); }`,
        `:global(.chevron) path { fill: currentColor; }`,
        `.glyph > path { fill: currentColor; }`,
      ])
        expect(
          rowsOf(jsx, sheet(css)).filter((r) => r.startsWith('src/i/I.tsx')),
          css,
        ).toEqual([row('fill', '--n500'), row('hover-fill', '--n500')]);
    });

    test('ICON_PAINT mirrors Icon.tsx, StyledSVG.tsx and the compat rules (source proof)', () => {
      const read = (file: string) => fs.readFileSync(path.join(repoRoot, file), 'utf8');
      for (const [file, needles] of [
        [
          ICON_FILE,
          [
            '    color = parseColor(color);',
            "    color = 'var(--n900)';",
            '    hoverColor = parseColor(hoverColor);',
            '    hoverColor = color;',
            '      border: `2px solid ${color}`,',
            '      fillColor = parseColor(fillColor);',
            '      const fillColorWithOpacity = fillOpacity ? applyOpacity(fillColor, fillOpacity) : fillColor;',
            '        backgroundColor: fillColorWithOpacity,',
            '        border: `2px solid ${fillColorWithOpacity}`,',
            '        hovercolor={hoverColor}',
            '        color={color}',
          ],
        ],
        [
          STYLED_SVG_FILE,
          [
            "if (set(color)) vars['--vg-svg-fill'] = String(color);",
            "if (set(backgroundcolor)) vars['--vg-svg-rect-fill'] = String(backgroundcolor);",
            "if (set(hovercolor)) vars['--vg-svg-hover-fill'] = String(hovercolor);",
          ],
        ],
        [
          'src/core/StyledSVG/StyledSVG.compat.scss',
          [
            '.vg-styled-svg--fill path {\n  fill: var(--vg-svg-fill);',
            '.vg-styled-svg--rect-fill rect {\n  fill: var(--vg-svg-rect-fill);',
            '.vg-styled-svg--hover-fill:hover path,\n.vg-styled-svg--hover-fill.hover path {\n  fill: var(--vg-svg-hover-fill);',
          ],
        ],
      ] as const)
        for (const needle of needles) expect(read(file), file).toContain(needle);
      // parseColor('--x') is var(--x) when the name does not resolve (no host theme)
      expect(read('src/helpers/color-helpers.ts')).toContain('    return `var(${color})`; // else wrap');
    });

    test('VG_SVG_WRITERS: the product files naming --vg-svg-* are exactly the proven ones', () => {
      const all = fs
        .readdirSync(path.join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' })
        .filter((f) => /\.tsx?$/.test(f) && !/(^|\/)_|\.stories\.|\.story\.|\.spec\.|\.test\.|\.d\.ts$/.test(f))
        .filter((f) => !/(^|\/)(stories|test-utils)\//.test(f))
        .map((f) => ({ file: path.join('src', f), text: fs.readFileSync(path.join(repoRoot, 'src', f), 'utf8') }));
      expect(vgSvgWriters(all)).toEqual(VG_SVG_WRITERS);
    });

    test('VG_SVG_WRITERS: only the proven files write --vg-svg-* (their callers are read instead)', () => {
      expect(vgSvgWriters([{ file: 'src/a.tsx', text: "const s = { '--vg-svg-fill': c };" }])).toEqual(['src/a.tsx']);
      expect(
        vgSvgWriters([
          { file: 'src/a.tsx', text: "v['--vg-svg-hover-fill'] = c; el.style.setProperty('--vg-svg-fill', c);" },
        ]),
      ).toEqual(['src/a.tsx']);
      expect(vgSvgWriters([{ file: 'src/a.tsx', text: "const q = '.vg-styled-svg--fill'; // --vg-svg-fill" }])).toEqual(
        [],
      );
    });
  });

  describe('R1-28 F2: counterexamples to the new proofs stay debt', () => {
    const rowsOf = fixtureRows;

    test('render-fn placement: a portal imported under another name still moves the JSX out', () => {
      const sheet = { file: 'src/p/P.module.scss', css: `.frame { --sample-ink: red; }` };
      const text = `import styles from './P.module.scss';
        import { createPortal as teleport } from 'react-dom';
        import * as Dom from 'react-dom';
        export const P = () => {
          const renderRow = () => <span style={{ color: 'var(--sample-ink)' }} />;
          const renderCell = () => <i style={{ borderColor: 'var(--sample-ink)' }} />;
          return (
            <div className={styles.frame}>
              {teleport(<section>{renderRow()}</section>, document.body)}
              {Dom.createPortal(<section>{renderCell()}</section>, document.body)}
            </div>
          );
        };`;
      expect(rowsOf([sheet], [{ file: 'src/p/P.tsx', text }])).toEqual([
        'src/p/P.tsx :: style :: borderColor :: --sample-ink',
        'src/p/P.tsx :: style :: color :: --sample-ink',
      ]);
    });

    test('KEYFRAMES: an animation name supplied through a custom property keeps the step reachable', () => {
      const css = `@keyframes pulse { to { color: var(--host-ink); } }
        .pulse { --animation-name: pulse; animation: var(--animation-name) 1s; }`;
      expect(rowsOf([{ file: 'src/g.scss', css }])).toEqual(['src/g.scss :: to :: color :: --host-ink']);
      // a var() in animation whose Vanguard definitions never name it, and a name only in a fallback
      const other = `@keyframes pulse { to { color: var(--host-ink); } }
        .x { --n: spin; animation: var(--n) 1s; }`;
      expect(rowsOf([{ file: 'src/g.scss', css: other }])).toEqual([]);
      const fallback = `@keyframes pulse { to { color: var(--host-ink); } } .x { animation: var(--host-anim, pulse) 1s; }`;
      expect(rowsOf([{ file: 'src/g.scss', css: fallback }])).toEqual(['src/g.scss :: to :: color :: --host-ink']);
      const hostVar = `@keyframes pulse { to { color: var(--host-ink); } } .x { animation-name: var(--host-anim); }`;
      // the host var() is itself a read (its own row); the step stays reachable
      expect(rowsOf([{ file: 'src/g.scss', css: hostVar }])).toEqual([
        'src/g.scss :: .x :: animation-name :: --host-anim',
        'src/g.scss :: to :: color :: --host-ink',
      ]);
      // a var() written at run time by product TS is unknown too (its value can come from a prop)
      const runtime = `@keyframes pulse { to { color: var(--host-ink); } } .x { animation: spin var(--speed) 1s; }`;
      const tsx = [{ file: 'src/x.tsx', text: "export const X = ({ s }) => <div style={{ '--speed': `${s}s` }} />;" }];
      expect(rowsOf([{ file: 'src/g.scss', css: runtime }], tsx)).toEqual(['src/g.scss :: to :: color :: --host-ink']);
    });

    test('DEAD_CHILD: `composes` puts B on the child, so `.a > .b` stays debt', () => {
      const file = 'src/k/K.module.scss';
      const tsx = {
        file: 'src/k/K.tsx',
        text: `import styles from './K.module.scss';
          export const K = () => <div className={styles.a}><span className={styles.derived} /></div>;`,
      };
      const row = 'src/k/K.module.scss :: .a > .b :: color :: --host-ink';
      expect(rowsOf([{ file, css: '.a > .b { color: var(--host-ink); } .derived { composes: b; }' }], [tsx])).toEqual([
        row,
      ]);
      // composed from another sheet
      expect(
        rowsOf(
          [
            { file, css: '.a > .b { color: var(--host-ink); } .derived { color: red; }' },
            { file: 'src/m/M.module.scss', css: ".m { composes: b from '../k/K.module.scss'; }" },
          ],
          [tsx],
        ),
      ).toEqual([row]);
    });

    test('PROVEN_BY_STORY: an empty play, or `play:` only in a comment, proves nothing', () => {
      const proof = {
        row: 'src/s/S.tsx :: style :: backgroundColor :: --s-fill',
        story: 'src/s/_S.stories.tsx',
        play: 'Paint',
      };
      const problems = (text: string) => storyProofProblems([proof], () => text);
      const bad = [
        'export const Paint: Story = { render: () => null, play: async () => {} };',
        'export const Paint: Story = { render: () => null, // play: async () => { expect(1) }\n};',
        'export const Paint: Story = { play: async () => { expect(1).toBe(1); } };',
        "export const Other: Story = { play: async ({ c }) => { expect(getComputedStyle(c).backgroundColor).toBe('x'); } };\nexport const Paint = {};",
      ];
      for (const text of bad) expect(problems(text), text).toHaveLength(1);
      const good = [
        "export const Paint: Story = { play: async ({ c }) => { const s = getComputedStyle(c); expect(s.getPropertyValue('--s-fill')).not.toBe(''); } };",
        "export const Paint: Story = { play: ({ c }) => { const p = { fill: getComputedStyle(c).backgroundColor }; expect.soft(p.fill).not.toBe('x'); } };",
        "export const Paint: Story = { async play({ c }) { const token = getComputedStyle(c).getPropertyValue('--s-fill'); expect(token).toBeTruthy(); } };",
      ];
      for (const text of good) expect(problems(text), text).toEqual([]);
    });

    test('look-hook guard: a `let` flag that is reassigned proves nothing', () => {
      const text = `import { useIsDefaultVanguardLook, useHasDesignLanguageAttribute } from '@helpers/is-design-language';
        export const S = ({ enabled }) => {
          let useOverlay = useIsDefaultVanguardLook();
          useOverlay = useOverlay && enabled;
          let dl = useHasDesignLanguageAttribute();
          const fixed = useHasDesignLanguageAttribute();
          return <div style={{ color: useOverlay ? 'red' : 'var(--host-ink)',
            background: dl ? 'red' : 'var(--host-bg)', borderColor: fixed ? 'red' : 'var(--host-line)' }} />;
        };`;
      // an unreassigned let is still not a const binding
      expect(rowsOf([], [{ file: 'src/s.tsx', text }])).toEqual([
        'src/s.tsx :: style :: background :: --host-bg',
        'src/s.tsx :: style :: color :: --host-ink',
      ]);
    });
  });

  describe('R1-29 F2: what the model cannot see is unknown, so the row stays', () => {
    test('render-fn placement: JSX inside a callback handed to a non-iteration call has an unknown place', () => {
      const sheet = { file: 'src/p/P.module.scss', css: `.frame { --sample-ink: red; }` };
      const text = `import styles from './P.module.scss';
        import { createPortal } from 'react-dom';
        const mount = (make) => createPortal(make(), document.body);
        export const P = ({ items }) => {
          const renderRow = () => <span style={{ color: 'var(--sample-ink)' }} />;
          return (
            <div className={styles.frame}>
              {mount(() => <section>{renderRow()}</section>)}
              {items.map((i) => <b key={i} style={{ borderColor: 'var(--sample-ink)' }} />)}
            </div>
          );
        };`;
      // the .map callback stays placed under .frame; the mount callback does not
      expect(fixtureRows([sheet], [{ file: 'src/p/P.tsx', text }])).toEqual([
        'src/p/P.tsx :: style :: color :: --sample-ink',
      ]);
    });

    test('KEYFRAMES: a custom property an animation value reads, written by TS, is unknown', () => {
      const css = `@keyframes review29Flash { to { color: var(--host-ink); } }
        :root { --animation-choice: spin; }
        .x { animation: var(--animation-choice) 1s; }`;
      const text = `export const X = () => (
        <div className="x" style={{ '--animation-choice': ['review29', 'Flash'].join('') } as React.CSSProperties} />
      );`;
      const row = 'src/g.scss :: to :: color :: --host-ink';
      expect(fixtureRows([{ file: 'src/g.scss', css }], [{ file: 'src/x.tsx', text }])).toEqual([row]);
      // without the write the chain is Vanguard-defined and the step unreachable
      expect(fixtureRows([{ file: 'src/g.scss', css }])).toEqual([]);
    });

    test('DEAD_CHILD: dangerouslySetInnerHTML on A, or B used outside a className, keeps `.a > .b` debt', () => {
      const sheet = { file: 'src/k/K.module.scss', css: '.a > .b { color: var(--host-ink); }' };
      const row = 'src/k/K.module.scss :: .a > .b :: color :: --host-ink';
      const html = `import styles from './K.module.scss';
        export const K = () => <div className={styles.a} dangerouslySetInnerHTML={{ __html: '<span></span>' }} />;`;
      expect(fixtureRows([sheet], [{ file: 'src/k/K.tsx', text: html }])).toEqual([row]);
      // styles.b outside any className (here a string built for markup) may land anywhere
      const raw = `import styles from './K.module.scss';
        const markup = '<span class="' + styles.b + '"></span>';
        export const K = () => <div className={styles.a}><i title={markup} /></div>;`;
      expect(fixtureRows([sheet], [{ file: 'src/k/K.tsx', text: raw }])).toEqual([row]);
      // the review's case: both at once
      const both = `import styles from './K.module.scss';
        export const K = () => <div className={styles.a} dangerouslySetInnerHTML={{ __html: '<span class="' + styles.b + '"></span>' }} />;`;
      expect(fixtureRows([sheet], [{ file: 'src/k/K.tsx', text: both }])).toEqual([row]);
      // control: B only in a className, never under A
      const dead = `import styles from './K.module.scss';
        export const K = () => <><div className={styles.a}><i /></div><b className={styles.b} /></>;`;
      expect(fixtureRows([sheet], [{ file: 'src/k/K.tsx', text: dead }])).toEqual([]);
    });

    test('unicode-escaped identifiers: names compare decoded (a shadowing parameter spelled with an escape)', () => {
      // the escape is built at run time so neither this file's tooling nor a reader decodes it
      const u = (hex: string) => `${'\\'}u${hex}`;
      const text = `import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
        export function Demo(useIsDefaultVanguardL${u('006f')}ok: () => boolean) {
          return <div style={{ color: useIsDefaultVanguardLook() ? 'red' : 'var(--host-ink)' }} />;
        }`;
      expect(text).toContain('L' + String.fromCharCode(92) + 'u006fok');
      expect(fixtureRows([], [{ file: 'src/s.tsx', text }])).toEqual(['src/s.tsx :: style :: color :: --host-ink']);
      // an escaped style key is the same custom property
      const key = `export const K = () => <div style={{ '${u('002d')}-k': 'var(--host-k)', color: 'var(--k)' }} />;`;
      expect(fixtureRows([], [{ file: 'src/k.tsx', text: key }])).toEqual(['src/k.tsx :: style :: --k :: --host-k']);
    });
  });

  describe('R1-27 F4: counterexamples to the reach models stay debt', () => {
    const tokens = { file: 'tokens.css', css: `body[${ATTR}] { ${DL}ok: red; }` };
    const sheetRows = (...extra: Sheet[]) => {
      const sheets = [tokens, ...extra];
      return [...debtOf(sheets, definitionsOf(sheets), new Set()).keys()].sort();
    };
    const tsxRows = (files: { file: string; text: string }[], sheets: Sheet[]) => {
      const tsx = scanTsx(files);
      return [...debtOf(sheets, definitionsOf(sheets), tsx.runtime, tsx.reads).keys()].sort();
    };

    test('ALWAYS_INSIDE: a child combinator after the wrapper does not reach a descendant', () => {
      expect(
        sheetRows({
          file: 'src/core/Drawer/Drawer.module.scss',
          css: `.drawer .heading { color: var(--host-ink); }
                body[${ATTR}='shadcn'] :global(.MuiDrawer-paper) > .heading { color: var(${DL}ok); }
                .drawer .title { color: var(--host-ink); }
                body[${ATTR}='shadcn'] :global(.MuiDrawer-paper):has(> .drawer) > .title { color: var(${DL}ok); }`,
        }),
      ).toEqual([
        'src/core/Drawer/Drawer.module.scss :: .drawer .heading :: color :: --host-ink',
        'src/core/Drawer/Drawer.module.scss :: .drawer .title :: color :: --host-ink',
      ]);
    });

    test('SAME_ELEMENT holds only in the proven component sheets, not in a global compat sheet', () => {
      expect(
        sheetRows({
          file: 'src/styles/compat-demo.scss',
          css: `.MuiSlider-root { color: var(--host-ink); }
                body[${ATTR}='shadcn'] [data-slot='slider'] { color: var(${DL}ok); }
                .MuiOutlinedInput-root { background: var(--host-bg); }
                body[${ATTR}='shadcn'] .MuiInputBase-root { background: var(${DL}ok); }`,
        }),
      ).toEqual([
        'src/styles/compat-demo.scss :: .MuiOutlinedInput-root :: background :: --host-bg',
        'src/styles/compat-demo.scss :: .MuiSlider-root :: color :: --host-ink',
      ]);
    });

    test('SAME_ELEMENT InputBase guard catches a built class name', () => {
      expect(
        inputBaseEmitters([
          {
            file: 'core/Wrapper/Wrapper.tsx',
            text: `export const W = () => <div className={'MuiInputBase-' + 'root'} />;`,
          },
          { file: 'primitives/react/TextField/InputTextField.tsx', text: `const c = 'MuiInputBase-root';` },
        ]),
      ).toEqual(['core/Wrapper/Wrapper.tsx', 'primitives/react/TextField/InputTextField.tsx']);
    });

    test('TEXT_ROOT: only the core Text gets .rc-text; a local Text does not', () => {
      const text = { file: 'src/core/Text/Text.scss', css: `.rc-text { --text-demo-ink: red; }` };
      expect(
        tsxRows(
          [
            {
              file: 'src/l/L.tsx',
              text: `const Text = ({ color }: { color: string }) => <span style={{ color }} />;
                     export const L = () => <Text color="var(--text-demo-ink)" />;`,
            },
            {
              file: 'src/c/C.tsx',
              text: `import { Text } from '@vanguard/Text/Text';
                     const ink = 'var(--host-ink)';
                     export const C = () => <><Text color={ink} /><Text color="var(--text-demo-ink)" /></>;`,
            },
          ],
          [text],
        ),
      ).toEqual(['src/c/C.tsx :: style :: color :: --host-ink', 'src/l/L.tsx :: style :: color :: --text-demo-ink']);
    });

    test('class chains: a portal or an unproven component between the classes breaks the chain', () => {
      const sheet = { file: 'src/p/P.module.scss', css: `.outer .inner { --demo-ink: red; }` };
      expect(
        tsxRows(
          [
            {
              file: 'src/p/P.tsx',
              text: `import styles from './P.module.scss';
                     import { createPortal } from 'react-dom';
                     import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
                     export const P = () => (
                       <div className={styles.outer}>
                         {createPortal(<div className={styles.inner} style={{ color: 'var(--demo-ink)' }} />, document.body)}
                         <Popover><i className={styles.inner} style={{ borderColor: 'var(--demo-ink)' }} /></Popover>
                         <ComponentContainer><b className={styles.inner} style={{ outlineColor: 'var(--demo-ink)' }} /></ComponentContainer>
                       </div>
                     );`,
            },
          ],
          [sheet],
        ),
      ).toEqual(['src/p/P.tsx :: style :: borderColor :: --demo-ink', 'src/p/P.tsx :: style :: color :: --demo-ink']);
    });

    test(':not() in an override skips those elements: a read that does not skip them too stays debt', () => {
      expect(
        sheetRows({
          file: 'src/m.scss',
          css: `.a .b { color: var(--host-ink); }
                body[${ATTR}='shadcn'] .a:not(.x) .b { color: var(${DL}ok); }
                .c:not(.y) .d { color: var(--host-ink); }
                body[${ATTR}='shadcn'] .c:not(.y) .d { color: var(${DL}ok); }`,
        }),
      ).toEqual(['src/m.scss :: .a .b :: color :: --host-ink']);
    });

    test(':not() union: the skipped variants covered by other overrides clear the read; an uncovered one does not', () => {
      expect(
        sheetRows({
          file: 'src/m.scss',
          css: `.btn { color: var(--host-ink); }
                body[${ATTR}='shadcn'] .btn:where(:not(.off, :disabled)) { color: var(${DL}ok); }
                body[${ATTR}='shadcn'] .btn.off { color: var(${DL}ok); }
                body[${ATTR}='shadcn'] .btn:disabled { color: var(${DL}ok); }
                .tag { color: var(--host-ink); }
                body[${ATTR}='shadcn'] .tag:not(.off, .on) { color: var(${DL}ok); }
                body[${ATTR}='shadcn'] .tag.off { color: var(${DL}ok); }`,
        }),
      ).toEqual(['src/m.scss :: .tag :: color :: --host-ink']);
    });

    test('SLOTS and CLASS_ON_ROOT need the real component, not a local one with the same name', () => {
      const box = 'src/core/InfoBox/InfoBox.module.scss';
      expect(
        tsxRows(
          [
            {
              file: 'src/s/S.tsx',
              text: `import { Text } from '@vanguard/Text/Text';
                     const InfoBox = ({ description }: { description: React.ReactNode }) => <section>{description}</section>;
                     export const S = () => <InfoBox description={<Text color="var(--slot-demo-ink)" />} />;`,
            },
            {
              file: 'src/b/B.tsx',
              text: `import styles from './B.module.scss';
                     const ComponentContainer = ({ className, style }: any) => <><div className={className} /><span style={style} /></>;
                     export const B = () => <ComponentContainer className={styles.box} style={{ color: 'var(--box-ink)' }} />;`,
            },
          ],
          [
            { file: box, css: `.InfoBoxComponent .body .description { --slot-demo-ink: red; }` },
            { file: 'src/b/B.module.scss', css: `.box { --box-ink: red; }` },
          ],
        ),
      ).toEqual(['src/b/B.tsx :: style :: color :: --box-ink', 'src/s/S.tsx :: style :: color :: --slot-demo-ink']);
    });
  });

  describe('cascade: a default-look override for the same subject + property clears a base read', () => {
    const tokens = { file: 'tokens.css', css: `body[${ATTR}] { ${DL}ok: red; }` };
    const rowsOf = (css: string, file = 'src/m.scss') => {
      const sheets = [tokens, { file, css }];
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
        // R1-27 F4: the child combinator narrows the override to direct children: a nested .modal-content stays debt
        // R1-27: :not(.grey) leaves grey fields uncovered
      ).toEqual([
        'src/m.scss :: .field .MuiOutlinedInput-input :: color :: --host-fg',
        'src/m.scss :: .rc-modal .modal-content :: background :: --host-bg',
      ]);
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
        {
          file: 'src/d.module.scss',
          token: '.drawer',
          wrappers: ['.MuiDrawer-paper', ':has(>.drawer)'],
          direct: true,
          evidence: [],
        },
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

    test('SAME_ELEMENT: each family is emitted (any spelling) only by its proven files', () => {
      const files = fs
        .readdirSync(path.join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' })
        .filter((f) => /\.tsx?$/.test(f) && !/(^|\/)_|\.stories\.|\.story\.|\.spec\.|\.test\./.test(f))
        .map((f) => ({ file: path.join('src', f), text: fs.readFileSync(path.join(repoRoot, 'src', f), 'utf8') }));
      for (const { family, emitters } of SAME_ELEMENT) {
        expect(emittersOf(files, family), family).toEqual([...emitters].sort());
      }
    });

    test('SAME_ELEMENT entries are proven by their source', () => {
      for (const { evidence } of SAME_ELEMENT) {
        const text = fs.readFileSync(path.join(repoRoot, evidence.file), 'utf8');
        for (const needle of evidence.contains) expect(text, `${evidence.file}: ${needle}`).toContain(needle);
      }
    });

    test('same element under two names (SAME_ELEMENT): data-slot override clears the MUI-class read', () => {
      expect(
        rowsOf(
          `.pagination .MuiPaginationItem-root.Mui-selected { background: var(--host-bg); }
                .pagination .MuiPaginationItem-root { color: var(--host-fg); }
                body[${ATTR}] .pagination [data-slot="pagination-item"][data-selected] { background: var(--host-bg, var(${DL}ok)); }`,
          'src/core/Pagination/m.scss',
        ),
      ).toEqual(['src/core/Pagination/m.scss :: .pagination .MuiPaginationItem-root :: color :: --host-fg']);
    });

    test('same element under two names (SAME_ELEMENT): own-core picker field root and its fieldset outline', () => {
      expect(
        rowsOf(
          `.c .vanguard-input .MuiPickersOutlinedInput-root { background: var(--host-bg); }
                .c .vanguard-input .MuiPickersOutlinedInput-root .MuiPickersOutlinedInput-notchedOutline { border-color: var(--host-brd); }
                .c .MuiPickersOutlinedInput-root .other { color: var(--host-fg); }
                body[${ATTR}='shadcn'] .vanguard-input :is(.MuiInputBase-root.MuiOutlinedInput-root, .MuiPickersInputBase-root.MuiPickersOutlinedInput-root) { background: var(${DL}ok); }
                body[${ATTR}='shadcn'] .vanguard-input :is(.MuiInputBase-root.MuiOutlinedInput-root, .MuiPickersInputBase-root.MuiPickersOutlinedInput-root) fieldset:is(.MuiOutlinedInput-notchedOutline, .MuiPickersOutlinedInput-notchedOutline) { border: 1px solid var(${DL}ok); }`,
          'src/core/DatePicker/m.scss',
        ),
      ).toEqual(['src/core/DatePicker/m.scss :: .c .MuiPickersOutlinedInput-root .other :: color :: --host-fg']);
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
        rowsOf(
          `.c .MuiPickersOutlinedInput-root .MuiPickersOutlinedInput-notchedOutline { border-color: var(--host-brd); }
                .c .x-root .x-outline { border-color: var(--host-x); }
                body[${ATTR}='shadcn'] .c :is(.MuiInputBase-root.MuiOutlinedInput-root, .MuiPickersInputBase-root.MuiPickersOutlinedInput-root) fieldset:is(.MuiOutlinedInput-notchedOutline, .MuiPickersOutlinedInput-notchedOutline) { border: 1px solid var(${DL}ok); }
                body[${ATTR}='shadcn'] .c :is(.y-root, .z-root) .x-outline { border-color: var(${DL}ok); }`,
          'src/core/DatePicker/m.scss',
        ),
      ).toEqual(['src/core/DatePicker/m.scss :: .c .x-root .x-outline :: border-color :: --host-x']);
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
  // Icon's root span takes className and the inline style; the glyph's svg and paths sit inside it (ICON_PAINT)
  {
    name: 'Icon',
    file: 'src/core/Icon/Icon.tsx',
    contains: [
      "className={classNames(className, spin ? styles.spin : '')}",
      '        ...style,\n        ...extraStyles,',
    ],
  },
  {
    name: 'ComponentContainer',
    file: 'src/core/ComponentContainer/ComponentContainer.tsx',
    contains: ['style={style}', 'className={className}'],
  },
];
/**
 * Components that render their JSX children inside their own root DOM (no portal): the ancestor walk passes them. Any
 * other component between two elements may portal or drop its children, so the walk stops there (R1-27 F4).
 */
const CHILDREN_INLINE: { name: string; file: string; contains: string[] }[] = [
  {
    name: 'ComponentContainer',
    file: 'src/core/ComponentContainer/ComponentContainer.tsx',
    contains: ['className={className}', '{children}'],
  },
  { name: 'Render', file: 'src/core/Render/Render.tsx', contains: ['return <>{children}</>;', '{children}'] },
  // transitions clone their one child in place (only style and ref replaced)
  ...['Grow', 'Fade'].map((name) => ({
    name,
    file: `src/primitives/react/Transitions/${name}.tsx`,
    contains: ['return React.cloneElement(children, {', 'style: childStyle,', 'ref: handleRef,'],
  })),
  {
    name: 'OwnCollapse',
    file: 'src/core/Collapse/Collapse/own-collapse.tsx',
    contains: [
      "className={cx('MuiCollapse-wrapperInner', `MuiCollapse-${orientation}`)}\n            >\n              {children}",
    ],
  },
  {
    name: 'Collapse',
    file: 'src/core/Collapse/Collapse/Collapse.tsx',
    contains: ['<OwnCollapse in={open} className={className} orientation={orientation}>\n      {children}'],
  },
  {
    // the trigger is cloned in place; its className is merged, never replaced
    name: 'Popover',
    file: 'src/core/Popover/Popover.tsx',
    contains: ['return children;', '{renderChildren() as React.ReactElement<Record<string, unknown>>}'],
  },
];
/** Extra source a CHILDREN_INLINE entry relies on (checked with the entries). */
const CHILDREN_INLINE_EVIDENCE: { file: string; contains: string[] }[] = [
  {
    file: 'src/primitives/react/Tooltip/Tooltip.tsx',
    contains: ['{React.cloneElement(children, triggerProps)}', 'className: cx(other.className, childProps.className),'],
  },
];
/** Resolves an import specifier to a src path without extension (tsconfig aliases @vanguard, @common, @helpers). */
const ALIASES: Record<string, string> = {
  '@vanguard/': 'src/core/',
  '@common/': 'src/common/',
  '@helpers/': 'src/helpers/',
};
const resolveImport = (file: string, spec: string): string | null => {
  const alias = Object.keys(ALIASES).find((a) => spec.startsWith(a));
  const raw = alias
    ? ALIASES[alias] + spec.slice(alias.length)
    : spec.startsWith('.')
      ? path.join(path.dirname(file), spec)
      : null;
  return raw === null
    ? null
    : path
        .normalize(raw)
        .replace(/\.(tsx?|jsx?)$/, '')
        .replace(/\/index$/, '');
};
/** `module` (a component file without extension) or its folder's index re-export. */
const isModule = (resolved: string | undefined, file: string) =>
  !!resolved && (resolved === file.replace(/\.tsx?$/, '') || resolved === path.dirname(file));
/**
 * Slot props: JSX passed as `prop` to `component` renders inside these elements (outermost first), proven from source.
 */
type Slot = {
  component: string;
  module: string;
  prop: string;
  scope: ClassScope;
  evidence: { file: string; contains: string[] }[];
};
const INFO_BOX = 'src/core/InfoBox/InfoBox.module.scss';
const SLOTS: Slot[] = [
  {
    component: 'InfoBox',
    module: 'src/core/InfoBox/InfoBox.tsx',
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
          '<div className={classNames(styles.description, !!title ? styles.descriptionWithTitle : undefined)}>',
          '<InfoBoxBody description={description} replacements={replacements} links={links} />',
        ],
      },
      { file: 'src/core/InfoBox/InfoBoxBody/InfoBoxBody.tsx', contains: [') : (\n        description\n      )}'] },
    ],
  },
];
const ICON_FILE = 'src/core/Icon/Icon.tsx';
const STYLED_SVG_FILE = 'src/core/StyledSVG/StyledSVG.tsx';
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
/**
 * ICON_PAINT hasCircle look guard, parsed from Icon.tsx: `const F = useIsDefaultVanguardLook() && hasCircle` (the hook
 * imported unaliased from @helpers/is-design-language, never shadowed; F declared once, never assigned) guards the last
 * statement of the top-level `if (hasCircle)`: `if (F) { s['--alias'] = …; if (fillColor) { s.border = '…';
 * s.backgroundColor = '…'; } else { s.border = '…'; } }`, string literals that read the alias with a fallback, and no
 * write to `s` follows. Returns the default-look values with the alias replaced by its fallback (a custom property
 * holding an absent host var is guaranteed-invalid), or undefined when any part is not proven.
 */
type CircleGuard = { outlinedBorder: string; filledBorder: string; filledBackground: string };
const circleGuardOf = (text: string | undefined): CircleGuard | undefined => {
  if (!text) return undefined;
  const source = ts.createSourceFile(ICON_FILE, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const HOOK = 'useIsDefaultVanguardLook';
  const all: ts.Node[] = [];
  const collect = (n: ts.Node) => {
    all.push(n);
    n.forEachChild(collect);
  };
  collect(source);
  const imported = source.statements.some(
    (st) =>
      ts.isImportDeclaration(st) &&
      ts.isStringLiteral(st.moduleSpecifier) &&
      st.moduleSpecifier.text === '@helpers/is-design-language' &&
      !!st.importClause?.namedBindings &&
      ts.isNamedImports(st.importClause.namedBindings) &&
      st.importClause.namedBindings.elements.some((el) => !el.propertyName && el.name.text === HOOK),
  );
  const declaredNames = (name: string) =>
    all.filter(
      (n) =>
        (ts.isVariableDeclaration(n) ||
          ts.isParameter(n) ||
          ts.isBindingElement(n) ||
          ts.isFunctionDeclaration(n) ||
          ts.isFunctionExpression(n) ||
          ts.isClassDeclaration(n) ||
          ts.isImportSpecifier(n)) &&
        !!n.name &&
        ts.isIdentifier(n.name) &&
        n.name.text === name,
    );
  if (!imported || declaredNames(HOOK).length !== 1) return undefined;
  const isAssign = (n: ts.Node) =>
    ts.isBinaryExpression(n) &&
    n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
    n.operatorToken.kind <= ts.SyntaxKind.LastAssignment;
  const flag = all.find(
    (n): n is ts.VariableDeclaration =>
      ts.isVariableDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      (ts.getCombinedNodeFlags(n) & ts.NodeFlags.Const) !== 0 &&
      !!n.initializer &&
      ts.isBinaryExpression(n.initializer) &&
      n.initializer.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken &&
      ts.isCallExpression(n.initializer.left) &&
      ts.isIdentifier(n.initializer.left.expression) &&
      n.initializer.left.expression.text === HOOK &&
      n.initializer.left.arguments.length === 0 &&
      ts.isIdentifier(n.initializer.right) &&
      n.initializer.right.text === 'hasCircle',
  );
  if (!flag || !ts.isIdentifier(flag.name)) return undefined;
  const F = flag.name.text;
  if (declaredNames(F).length !== 1) return undefined;
  const writesTo = (n: ts.Node, name: string) => {
    let hit = false;
    const walk = (m: ts.Node) => {
      if (
        isAssign(m) &&
        ts.isIdentifier((m as ts.BinaryExpression).left) &&
        ((m as ts.BinaryExpression).left as ts.Identifier).text === name
      )
        hit = true;
      if (
        (ts.isPrefixUnaryExpression(m) || ts.isPostfixUnaryExpression(m)) &&
        ts.isIdentifier(m.operand) &&
        m.operand.text === name
      )
        hit = true;
      m.forEachChild(walk);
    };
    walk(n);
    return hit;
  };
  if (writesTo(source, F)) return undefined;
  const outer = all.find(
    (n): n is ts.IfStatement =>
      ts.isIfStatement(n) &&
      ts.isIdentifier(n.expression) &&
      n.expression.text === 'hasCircle' &&
      !n.elseStatement &&
      ts.isBlock(n.thenStatement) &&
      ts.isBlock(n.parent),
  );
  if (!outer || !ts.isBlock(outer.thenStatement) || !ts.isBlock(outer.parent)) return undefined;
  const guard = outer.thenStatement.statements.at(-1);
  if (
    !guard ||
    !ts.isIfStatement(guard) ||
    guard.elseStatement ||
    !ts.isIdentifier(guard.expression) ||
    guard.expression.text !== F ||
    !ts.isBlock(guard.thenStatement) ||
    guard.thenStatement.statements.length !== 2
  )
    return undefined;
  const [aliasWrite, split] = guard.thenStatement.statements;
  // s['--alias'] = …
  if (
    !ts.isExpressionStatement(aliasWrite) ||
    !isAssign(aliasWrite.expression) ||
    !ts.isElementAccessExpression((aliasWrite.expression as ts.BinaryExpression).left)
  )
    return undefined;
  const target = (aliasWrite.expression as ts.BinaryExpression).left as ts.ElementAccessExpression;
  if (!ts.isIdentifier(target.expression) || !ts.isStringLiteralLike(target.argumentExpression)) return undefined;
  const S = target.expression.text;
  const alias = target.argumentExpression.text;
  if (!alias.startsWith('--')) return undefined;
  // the alias replaced by its fallback; undefined when a use has none
  const unwrap = (value: string): string | undefined => {
    let out = value;
    for (let at = out.indexOf(`var(${alias}`); at >= 0; at = out.indexOf(`var(${alias}`)) {
      let depth = 0;
      let end = -1;
      for (let i = at; i < out.length; i++) {
        if (out[i] === '(') depth++;
        if (out[i] === ')' && --depth === 0) {
          end = i;
          break;
        }
      }
      const inner = out.slice(at + `var(${alias}`.length, end);
      if (end < 0 || !inner.startsWith(',')) return undefined;
      out = out.slice(0, at) + inner.slice(1).trim() + out.slice(end + 1);
    }
    return out === value ? undefined : out;
  };
  // { s.border = '…'; s.backgroundColor = '…' } in that exact form
  const literals = (st: ts.Statement | undefined, props: string[]): string[] | undefined => {
    if (!st || !ts.isBlock(st) || st.statements.length !== props.length) return undefined;
    const out = st.statements.map((x, i) => {
      if (!ts.isExpressionStatement(x) || !isAssign(x.expression)) return undefined;
      const { left, right } = x.expression as ts.BinaryExpression;
      if (
        !ts.isPropertyAccessExpression(left) ||
        !ts.isIdentifier(left.expression) ||
        left.expression.text !== S ||
        left.name.text !== props[i] ||
        !ts.isStringLiteralLike(right)
      )
        return undefined;
      return unwrap(right.text);
    });
    return out.every((v) => v !== undefined) ? (out as string[]) : undefined;
  };
  if (!ts.isIfStatement(split) || !ts.isIdentifier(split.expression) || split.expression.text !== 'fillColor')
    return undefined;
  const filled = literals(split.thenStatement, ['border', 'backgroundColor']);
  const outlined = literals(split.elseStatement, ['border']);
  if (!filled || !outlined) return undefined;
  // nothing writes the style object after the guarded branch
  const after = outer.parent.statements.slice(outer.parent.statements.indexOf(outer) + 1);
  const writesS = (n: ts.Node): boolean => {
    if (isAssign(n)) {
      let base: ts.Expression = (n as ts.BinaryExpression).left;
      while (ts.isPropertyAccessExpression(base) || ts.isElementAccessExpression(base)) base = base.expression;
      if (ts.isIdentifier(base) && base.text === S) return true;
    }
    return !!n.forEachChild((c) => (writesS(c) ? true : undefined));
  };
  if (after.some(writesS)) return undefined;
  return { outlinedBorder: outlined[0], filledBorder: filled[0], filledBackground: filled[1] };
};

const scanTsx = (files: { file: string; text: string }[], slots: Slot[] = SLOTS) => {
  // ICON_PAINT: the default-look circle paint Icon.tsx proves (undefined: the use site's colours are read)
  const circleGuard = circleGuardOf(files.find((f) => f.file === ICON_FILE)?.text);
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
      if (ts.isJsxAttribute(node) && nameOf(node.name) === 'style' && node.initializer) {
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
    // named and default imports of components: local name ↦ resolved module path
    const imported = new Map<string, string>();
    for (const stmt of source.statements) {
      if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) continue;
      const resolved = resolveImport(file, stmt.moduleSpecifier.text);
      if (!resolved) continue;
      const clause = stmt.importClause;
      if (clause?.name) imported.set(clause.name.text, resolved);
      if (clause?.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        for (const el of clause.namedBindings.elements) imported.set(el.name.text, resolved);
      }
    }
    const isComponent = (tag: string, moduleFile: string) => isModule(imported.get(tag), moduleFile);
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
      const tag = nameOf(open.tagName);
      if (!/^[a-z]/.test(tag) && !tag.startsWith('animated.') && !CLASS_ON_ROOT.some((c) => isComponent(tag, c.file)))
        return [];
      const attr = open.attributes.properties.find(
        (a): a is ts.JsxAttribute => ts.isJsxAttribute(a) && nameOf(a.name) === 'className',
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
    // `jsx` is returned by `fn` (only ( ), ?: arms, the right of && || ??, return, blocks and if arms between them),
    // `fn` is `const name = () => …` or `function name()`, and the file's one other mention of `name` is a no-argument
    // call that is a JSX child `{name()}`: that call, else undefined.
    const renderCallOf = (fn: ts.SignatureDeclaration, jsx: ts.Node): ts.CallExpression | undefined => {
      for (let c = jsx, p = jsx.parent; c !== fn; c = p, p = p.parent) {
        const ok =
          ts.isParenthesizedExpression(p) ||
          ts.isReturnStatement(p) ||
          ts.isBlock(p) ||
          (ts.isConditionalExpression(p) && c !== p.condition) ||
          (ts.isIfStatement(p) && c !== p.expression) ||
          (ts.isBinaryExpression(p) &&
            c === p.right &&
            [
              ts.SyntaxKind.AmpersandAmpersandToken,
              ts.SyntaxKind.BarBarToken,
              ts.SyntaxKind.QuestionQuestionToken,
            ].includes(p.operatorToken.kind)) ||
          (p === fn && ((ts.isArrowFunction(fn) && c === fn.body) || (ts.isFunctionDeclaration(fn) && c === fn.body)));
        if (!ok || !p) return undefined;
      }
      const nameNode =
        ts.isFunctionDeclaration(fn) && fn.name
          ? fn.name
          : ts.isArrowFunction(fn) && ts.isVariableDeclaration(fn.parent) && fn.parent.initializer === fn
            ? fn.parent.name
            : undefined;
      if (!nameNode || !ts.isIdentifier(nameNode)) return undefined;
      const mentions: ts.Identifier[] = [];
      visitAll(source, (i) => {
        if (ts.isIdentifier(i) && i !== nameNode && i.text === nameNode.text) mentions.push(i);
      });
      if (mentions.length !== 1) return undefined;
      const call = mentions[0].parent;
      return ts.isCallExpression(call) &&
        call.expression === mentions[0] &&
        call.arguments.length === 0 &&
        ts.isJsxExpression(call.parent) &&
        (ts.isJsxElement(call.parent.parent) || ts.isJsxFragment(call.parent.parent))
        ? call
        : undefined;
    };
    // the element and its JSX ancestors (a custom property inherits)
    // outermost first. JSX passed as a prop is placed only by a proven slot (its scope, then the owner's ancestors);
    // under any other prop its place is unknown and the walk stops.
    const scopeAt = (open: ts.JsxOpeningLikeElement): ClassScope => {
      const inner: ClassScope[] = [classesOf(open)];
      const self: ts.Node = ts.isJsxOpeningElement(open) ? open.parent : open;
      let top: ts.Node = self;
      for (
        let prev: ts.Node = self, n: ts.Node | undefined = self.parent;
        n && !ts.isSourceFile(n);
        prev = n, n = n.parent
      ) {
        // a portal moves its JSX out of the lexical ancestors. R1-28 F2: matched by position, not spelling: JSX handed
        // to any call as a value argument (`createPortal as teleport`, `Dom.createPortal`, a wrapper) has an unknown
        // place. R1-29 F2: a callback argument is transparent only to an iteration call (`.map` / `.flatMap`, whose
        // result lands where the call sits); a callback handed to any other call (`mount(() => jsx)`) has an unknown place.
        if (
          ts.isCallExpression(n) &&
          n.arguments.some((arg) => arg === prev) &&
          !(
            (ts.isArrowFunction(prev) || ts.isFunctionExpression(prev)) &&
            ts.isPropertyAccessExpression(n.expression) &&
            ['map', 'flatMap'].includes(n.expression.name.text)
          )
        )
          break;
        // a local render function's returned JSX sits where its one call, a JSX child `{render()}`, sits
        // (any other function stays lexically transparent, e.g. a `.map` callback among JSX children, as before)
        const call = ts.isFunctionLike(n) ? renderCallOf(n as ts.SignatureDeclaration, top) : undefined;
        if (call) {
          n = call;
          continue;
        }
        if (ts.isJsxFragment(n)) top = n;
        if (ts.isJsxElement(n)) {
          top = n;
          const tag = nameOf(n.openingElement.tagName);
          const intrinsic = /^[a-z]/.test(tag) || tag.startsWith('animated.') || /^(React\.)?Fragment$/.test(tag);
          // matched by the imported module, so an aliased import (`OwnCollapse as Collapse`) counts too
          if (!intrinsic && !CHILDREN_INLINE.some((c) => isComponent(tag, c.file))) break;
          inner.push(classesOf(n.openingElement));
        }
        if (ts.isJsxAttribute(n)) {
          const owner = n.parent.parent;
          const prop = nameOf(n.name);
          const tag = nameOf(owner.tagName);
          const slot = slots.find((sl) => sl.component === tag && sl.prop === prop && isComponent(tag, sl.module));
          if (!slot) break;
          inner.push(...slot.scope.map((el) => [el]).reverse());
          n = ts.isJsxOpeningElement(owner) ? owner.parent : owner;
          top = n;
        }
      }
      return inner.reverse().flat();
    };
    // a style object's elements: the JSX attribute it sits in, or every `style={…ident…}` naming its variable
    const elementsOf = (obj: ts.Node): ts.JsxOpeningLikeElement[] => {
      for (let n: ts.Node | undefined = obj.parent; n && !ts.isSourceFile(n); n = n.parent) {
        if (ts.isJsxAttribute(n)) return nameOf(n.name) === 'style' ? [n.parent.parent] : [];
        if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name)) {
          const name = n.name.text;
          const uses: ts.JsxOpeningLikeElement[] = [];
          visitAll(source, (a) => {
            if (ts.isJsxAttribute(a) && nameOf(a.name) === 'style' && a.initializer) {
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
        if (ts.isJsxAttribute(node)) return nameOf(node.name) === 'style';
        if ((ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) && typedCss(node.type)) return true;
        if (ts.isPropertyAssignment(node) && /style$/i.test(nameOf(node.name))) return true;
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
    // A look hook proves a condition only when imported by its own name from the helper and never redeclared in
    // the file (else both arms are kept). useIsDefaultVanguardLook is the same guard, by C3 (b2002b26).
    const LOOK_HOOKS = ['useHasDesignLanguageAttribute', 'useIsDefaultVanguardLook'];
    const importedHooks = new Set<string>();
    for (const stmt of source.statements) {
      if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) continue;
      const bindings = stmt.importClause?.namedBindings;
      if (stmt.moduleSpecifier.text !== '@helpers/is-design-language' || !bindings || !ts.isNamedImports(bindings))
        continue;
      for (const el of bindings.elements)
        if (!el.propertyName && LOOK_HOOKS.includes(el.name.text)) importedHooks.add(el.name.text);
    }
    visitAll(source, (node) => {
      if (
        (ts.isVariableDeclaration(node) ||
          ts.isParameter(node) ||
          ts.isBindingElement(node) ||
          ts.isFunctionDeclaration(node) ||
          ts.isFunctionExpression(node) ||
          ts.isClassDeclaration(node) ||
          ts.isClassExpression(node)) &&
        node.name &&
        LOOK_HOOKS.includes(nameOf(node.name))
      )
        importedHooks.delete(nameOf(node.name));
    });
    const isLookHookCall = (expr: ts.Expression | undefined) =>
      !!expr &&
      ts.isCallExpression(expr) &&
      ts.isIdentifier(expr.expression) &&
      importedHooks.has(expr.expression.text);
    // useHasDesignLanguageAttribute() is true in the default look (is-design-language.ts: every look but classic):
    // the flag's value there, or null when the condition is anything else. A name counts only if its every same-file
    // declaration is that call.
    // names the file assigns anywhere (`x = …`, `x ||= …`, `x++`, destructuring targets)
    const assigned = new Set<string>();
    const targets = (n: ts.Node) => {
      if (ts.isIdentifier(n)) assigned.add(n.text);
      else if (ts.isArrayLiteralExpression(n) || ts.isObjectLiteralExpression(n)) n.forEachChild(targets);
      else if (ts.isPropertyAssignment(n)) targets(n.initializer);
      else if (ts.isShorthandPropertyAssignment(n)) assigned.add(n.name.text);
      else if (ts.isSpreadElement(n) || ts.isSpreadAssignment(n)) targets(n.expression);
      else if (ts.isParenthesizedExpression(n)) targets(n.expression);
    };
    visitAll(source, (n) => {
      if (
        ts.isBinaryExpression(n) &&
        n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
        n.operatorToken.kind <= ts.SyntaxKind.LastAssignment
      )
        targets(n.left);
      if (
        (ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) &&
        [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(n.operator)
      )
        targets(n.operand);
    });
    const dlFlag = (cond: ts.Expression): boolean | null => {
      if (ts.isParenthesizedExpression(cond)) return dlFlag(cond.expression);
      if (ts.isPrefixUnaryExpression(cond) && cond.operator === ts.SyntaxKind.ExclamationToken) {
        const inner = dlFlag(cond.operand);
        return inner === null ? null : !inner;
      }
      const isHook = isLookHookCall;
      if (isHook(cond)) return true;
      if (ts.isIdentifier(cond)) {
        const decls = declsOf.get(cond.text) ?? [];
        // R1-28 F2: only a `const` binding the file never assigns (`let x = hook(); x = x && y` proves nothing)
        return decls.length > 0 &&
          decls.every(
            (d) =>
              ts.isVariableDeclaration(d) &&
              (ts.getCombinedNodeFlags(d) & ts.NodeFlags.Const) !== 0 &&
              isHook(d.initializer),
          ) &&
          !assigned.has(cond.text)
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
        const key = nameOf(node.name);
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
        nameOf(node.name) === 'color' &&
        ts.isJsxAttributes(node.parent) &&
        nameOf(node.parent.parent.tagName) === 'Text' &&
        node.initializer
      ) {
        const init = node.initializer;
        const expr = ts.isJsxExpression(init) ? init.expression : init;
        // only the core Text (imported from it) parses the prop, adds its fallbacks and renders .rc-text; any other
        // `Text` is read as the plain value on an element of unknown class (R1-27 F4)
        const core = isComponent('Text', TEXT_ROOT.file);
        for (const raw of new Set(expr ? valuesOf(expr) : [])) {
          const parsed = core && raw.startsWith('--') ? `var(${raw})` : raw;
          const value = !core
            ? parsed
            : parsed === 'var(--fn-fg)'
              ? 'var(--fn-fg, var(--vanguard-text-foreground))'
              : parsed === 'var(--fn-fg-light)' || parsed === 'var(--fn-fg-lightest)'
                ? parsed.replace(')', ', var(--vanguard-text-muted))')
                : parsed;
          if (value.includes('var(')) {
            // Text renders `rc-text …` and this colour on one element (TEXT_ROOT proof): Text.scss's .rc-text rules apply
            const scope = core
              ? [...scopeAt(node.parent.parent), { sheet: TEXT_ROOT.sheet, classes: [camel('rc-text')] }]
              : [];
            reads.push({ file, prop: 'color', value, scope });
          }
        }
      }
      // ICON_PAINT: the core Icon's colour props (Icon.tsx: parseColor('--x') -> var(--x), default var(--n900), hover =
      // colour, hasCircle border from colour or fillColor) and StyledSVG's, painted through --vg-svg-* (mirror proof)
      if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && file !== ICON_FILE) {
        const tag = nameOf(node.tagName);
        const via = isComponent(tag, ICON_FILE) ? 'Icon' : isComponent(tag, STYLED_SVG_FILE) ? 'StyledSVG' : null;
        if (via) {
          const props = node.attributes.properties;
          const spread = props.some(ts.isJsxSpreadAttribute);
          const attr = (name: string) =>
            props.find((a): a is ts.JsxAttribute => ts.isJsxAttribute(a) && nameOf(a.name) === name);
          const vals = (name: string): string[] | null => {
            const a = attr(name);
            if (!a) return null;
            const init = a.initializer;
            const expr = init && ts.isJsxExpression(init) ? init.expression : init;
            return expr ? [...new Set(valuesOf(expr))] : [];
          };
          const scope = scopeAt(node);
          const push = (prop: string, values: string[]) => {
            for (const value of values) if (value.includes('var(')) reads.push({ file, prop, value, scope, via });
          };
          if (via === 'StyledSVG') {
            push('fill', vals('color') ?? []);
            push('hover-fill', vals('hovercolor') ?? []);
            push('rect-fill', vals('backgroundcolor') ?? []);
          } else {
            const parse = (v: string) => (v.startsWith('--') ? `var(${v})` : v);
            const color = (vals('color') ?? (spread ? [] : ['var(--n900)'])).map(parse);
            push('fill', color);
            push('hover-fill', (vals('hoverColor') ?? color).map(parse));
            const circle = attr('hasCircle');
            const circleInit = circle?.initializer;
            const circleExpr = circleInit && ts.isJsxExpression(circleInit) ? circleInit.expression : undefined;
            if (circle && circleExpr?.kind !== ts.SyntaxKind.FalseKeyword) {
              const fill = vals('fillColor');
              if (circleGuard && fill === null) push('border', [circleGuard.outlinedBorder]);
              else if (circleGuard) {
                push('border', [circleGuard.filledBorder]);
                push('background-color', [circleGuard.filledBackground]);
              } else if (fill === null) push('border', color);
              else if (!attr('fillOpacity')) {
                push('border', fill.map(parse));
                push('background-color', fill.map(parse));
              }
            }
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

/** Every string literal / template piece in the files (what a script can hand to an inline style or class list). */
const stringsOf = (files: { file: string; text: string }[]): string[] =>
  files.flatMap(({ file, text }) => {
    const out: string[] = [];
    const visit = (node: ts.Node) => {
      if (
        ts.isStringLiteralLike(node) ||
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddle(node) ||
        ts.isTemplateTail(node)
      )
        out.push(node.text);
      node.forEachChild(visit);
    };
    visit(ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
    return out;
  });

/**
 * DEAD_CHILD: for each module class A (`<sheet>|<camelName>`), the module classes any direct child of an element carrying
 * A can carry. `unknown` holds classes whose elements are not all known (A on a component, or `styles` escaping as a
 * whole, `<sheet>|*`), and elements with a child that is not provably an intrinsic element without a spread.
 */
type ChildClasses = { known: Map<string, Set<string>>; unknown: Set<string>; loose?: Set<string> };
const childClassesOf = (files: { file: string; text: string }[]): ChildClasses => {
  const known = new Map<string, Set<string>>();
  const unknown = new Set<string>();
  // R1-29 F2: classes used outside any className (`'<i class="' + styles.b + '">'`): their elements are not in the JSX
  const loose = new Set<string>();
  for (const { file, text } of files) {
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const modules = new Map<string, string>();
    for (const stmt of source.statements) {
      if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) continue;
      const spec = stmt.moduleSpecifier.text;
      if (!spec.endsWith('.module.scss')) continue;
      // a sheet imported by a path not followed here: every one of that name is unknown
      if (!/^\.{1,2}\//.test(spec) || !stmt.importClause?.name) unknown.add(`*/${path.basename(spec)}|*`);
      else modules.set(stmt.importClause.name.text, path.normalize(path.join(path.dirname(file), spec)));
    }
    if (!modules.size) continue;
    const intrinsic = (tag: string) => /^[a-z]/.test(tag);
    const classesIn = (open: ts.JsxOpeningLikeElement): string[] => {
      const out: string[] = [];
      for (const attr of open.attributes.properties) {
        if (!ts.isJsxAttribute(attr) || nameOf(attr.name) !== 'className' || !attr.initializer) continue;
        const walk = (n: ts.Node) => {
          if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && modules.has(n.expression.text))
            out.push(`${modules.get(n.expression.text)}|${n.name.text}`);
          n.forEachChild(walk);
        };
        walk(attr.initializer);
      }
      return out;
    };
    // the JSX elements an expression can put in place, or null when unknown
    const tops = (e: ts.Expression): ts.Node[] | null => {
      if (ts.isParenthesizedExpression(e)) return tops(e.expression);
      if (ts.isJsxElement(e) || ts.isJsxSelfClosingElement(e) || ts.isJsxFragment(e)) return [e];
      if (ts.isStringLiteralLike(e) || ts.isNumericLiteral(e)) return [];
      if ([ts.SyntaxKind.NullKeyword, ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword].includes(e.kind))
        return [];
      if (ts.isConditionalExpression(e)) {
        const [x, y] = [tops(e.whenTrue), tops(e.whenFalse)];
        return x && y ? [...x, ...y] : null;
      }
      if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken)
        return tops(e.right);
      if (
        ts.isCallExpression(e) &&
        ts.isPropertyAccessExpression(e.expression) &&
        e.expression.name.text === 'map' &&
        e.arguments.length === 1 &&
        ts.isArrowFunction(e.arguments[0])
      ) {
        const fn = e.arguments[0];
        if (!ts.isBlock(fn.body)) return tops(fn.body);
        const out: ts.Node[] = [];
        let ok = true;
        const walk = (n: ts.Node) => {
          if (ts.isReturnStatement(n)) {
            const t = n.expression ? tops(n.expression) : [];
            if (t) out.push(...t);
            else ok = false;
          }
          if (!ts.isFunctionLike(n)) n.forEachChild(walk);
        };
        fn.body.forEachChild(walk);
        return ok ? out : null;
      }
      return null;
    };
    // module classes on the direct DOM children of `el`, or null when unknown
    const childClasses = (children: ts.NodeArray<ts.JsxChild>): string[] | null => {
      const out: string[] = [];
      for (const child of children) {
        if (ts.isJsxText(child)) continue;
        const nodes = ts.isJsxExpression(child) ? (child.expression ? tops(child.expression) : []) : [child];
        if (!nodes) return null;
        for (const node of nodes) {
          if (ts.isJsxFragment(node)) {
            const inner = childClasses(node.children);
            if (!inner) return null;
            out.push(...inner);
            continue;
          }
          const open = ts.isJsxElement(node) ? node.openingElement : (node as ts.JsxSelfClosingElement);
          if (!intrinsic(nameOf(open.tagName)) || open.attributes.properties.some(ts.isJsxSpreadAttribute)) return null;
          out.push(...classesIn(open));
        }
      }
      return out;
    };
    const visit = (n: ts.Node) => {
      if (ts.isIdentifier(n) && modules.has(n.text) && !ts.isImportClause(n.parent)) {
        const sheet = modules.get(n.text) as string;
        const access = ts.isPropertyAccessExpression(n.parent) && n.parent.expression === n ? n.parent : null;
        if (!access) unknown.add(`${sheet}|*`);
        else {
          const key = `${sheet}|${access.name.text}`;
          // the class must sit in an intrinsic element's className
          let attr: ts.Node | undefined = access.parent;
          while (attr && !ts.isJsxAttribute(attr) && !ts.isStatement(attr)) attr = attr.parent;
          const open = attr && ts.isJsxAttribute(attr) && nameOf(attr.name) === 'className' ? attr.parent.parent : null;
          if (!open) loose.add(key);
          if (!open || !intrinsic(nameOf(open.tagName))) unknown.add(key);
          // R1-29 F2: children the JSX does not show (raw HTML, a `children` prop, a spread that may carry either)
          else if (
            open.attributes.properties.some(
              (a) =>
                ts.isJsxSpreadAttribute(a) ||
                ['dangerouslySetInnerHTML', 'children'].includes((a.name as ts.Identifier).text),
            )
          )
            unknown.add(key);
          else {
            const kids = ts.isJsxOpeningElement(open) ? childClasses(open.parent.children) : [];
            if (!kids) unknown.add(key);
            else known.set(key, new Set([...(known.get(key) ?? []), ...kids]));
          }
        }
      }
      n.forEachChild(visit);
    };
    visit(source);
  }
  return { known, unknown, loose };
};
/** Whether a module-sheet entry's every alternative ends `A > B` with B never on a direct child of an A element. */
const deadChild = (entry: Entry, children: ChildClasses): boolean => {
  const sheet = entry.file;
  if (!sheet.endsWith('.module.scss')) return false;
  if (children.unknown.has(`${sheet}|*`) || children.unknown.has(`*/${path.basename(sheet)}|*`)) return false;
  const own = (tokens: string[]) =>
    tokens.filter((t) => t.startsWith(`.${sheet}|`)).map((t) => `${sheet}|${camel(t.slice(sheet.length + 2))}`);
  return entry.parsed.alternatives.every((alt) => {
    const n = alt.steps.length;
    if (n < 2 || alt.steps[n - 1].comb !== '>') return false;
    const subject = own(alt.steps[n - 1].tokens);
    return own(alt.steps[n - 2].tokens).some((a) => {
      const kids = children.known.get(a);
      // R1-29 F2: B used outside any className may sit on any child
      return !children.unknown.has(a) && !!kids && subject.some((b) => !kids.has(b) && !children.loose?.has(b));
    });
  });
};

/**
 * Rows a Chromium story play proves resolve in the default look, where the static model cannot
 * [decided-by-watchdog 2026-12-12]. Each entry stays checked: its story file and play must exist, and the scan must
 * still produce the row (else the entry is stale and goes).
 */
type StoryProof = { row: string; story: string; play: string };
const PROVEN_BY_STORY: StoryProof[] = [
  // tone-gated `--dl-tag-*`: every tone is defined in StatusBadge.module.scss (C4, 71f9e742)
  ...['backgroundColor :: --dl-tag-fill', 'color :: --dl-tag-fg'].map((tail) => ({
    row: `src/core/StatusBadge/StatusBadge.tsx :: style :: ${tail}`,
    story: 'src/core/StatusBadge/_BadgeHostlessBorder.stories.tsx',
    play: 'ToneVariablesReachBadgePaint',
  })),
];
/**
 * R1-28 F2, parsed (comments never count): the story exports `play` as an object with a `play` function whose body calls
 * `expect(…)` / `expect.soft(…)` on a value that reaches the row's variable (a string naming it) or its computed property
 * (`.backgroundColor`), followed through the body's own properties and consts. NOT proven statically: that the play runs
 * green, that the matcher is strong enough, or that the story covers every branch of the read; the Chromium story run
 * proves those.
 */
const storyProofProblems = (proofs: StoryProof[], read: (file: string) => string | null): string[] =>
  proofs.flatMap(({ row, story, play }) => {
    const text = read(story);
    if (text === null) return [`${row}: story file ${story} missing`];
    const [, , prop, name] = row.split(' :: ');
    const source = ts.createSourceFile(story, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    let body: ts.Node | undefined;
    for (const stmt of source.statements) {
      if (!ts.isVariableStatement(stmt) || !stmt.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))
        continue;
      for (const decl of stmt.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name) || decl.name.text !== play || !decl.initializer) continue;
        let init: ts.Expression = decl.initializer;
        while (ts.isAsExpression(init) || ts.isSatisfiesExpression(init) || ts.isParenthesizedExpression(init))
          init = init.expression;
        if (!ts.isObjectLiteralExpression(init)) continue;
        for (const member of init.properties) {
          if (!member.name || nameOf(member.name) !== 'play') continue;
          if (ts.isMethodDeclaration(member)) body = member.body;
          else if (
            ts.isPropertyAssignment(member) &&
            (ts.isArrowFunction(member.initializer) || ts.isFunctionExpression(member.initializer))
          )
            body = member.initializer.body;
        }
      }
    }
    if (!body) return [`${row}: no story ${play} with a play in ${story}`];
    const origins = new Map<string, ts.Node[]>();
    const visit = (n: ts.Node, f: (n: ts.Node) => void) => {
      f(n);
      n.forEachChild((c) => visit(c, f));
    };
    visit(body, (n) => {
      if ((ts.isPropertyAssignment(n) || ts.isVariableDeclaration(n)) && n.initializer && ts.isIdentifier(n.name))
        origins.set(n.name.text, [...(origins.get(n.name.text) ?? []), n.initializer]);
    });
    const reaches = (node: ts.Node, depth: number): boolean => {
      let found = false;
      visit(node, (n) => {
        if (found) return;
        if (ts.isStringLiteralLike(n) && n.text.includes(name)) found = true;
        else if (ts.isPropertyAccessExpression(n) && n.name.text === prop) found = true;
        else if (depth < 4) {
          const ref = ts.isIdentifier(n) ? n.text : ts.isPropertyAccessExpression(n) ? n.name.text : null;
          if (ref && (origins.get(ref) ?? []).some((o) => o !== node && reaches(o, depth + 1))) found = true;
        }
      });
      return found;
    };
    let proven = false;
    visit(body, (n) => {
      if (proven || !ts.isCallExpression(n) || !n.arguments[0]) return;
      const callee = n.expression;
      const isExpect =
        (ts.isIdentifier(callee) && callee.text === 'expect') ||
        (ts.isPropertyAccessExpression(callee) &&
          ts.isIdentifier(callee.expression) &&
          callee.expression.text === 'expect');
      if (isExpect && reaches(n.arguments[0], 0)) proven = true;
    });
    return proven ? [] : [`${row}: play ${play} in ${story} has no expect() reaching ${name} or ${prop}`];
  });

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
  const product = productTsx();
  const tsx = scanTsx(product);
  const scripts = stringsOf(product);
  // every importer of a module sheet counts for DEAD_CHILD, stories and specs included
  const children = childClassesOf(
    fs
      .readdirSync(path.join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.d.ts'))
      .map((f) => ({ file: path.join('src', f), text: fs.readFileSync(path.join(repoRoot, 'src', f), 'utf8') })),
  );
  scan = {
    rows: debtOf(sheets, definitionsOf(sheets), tsx.runtime, tsx.reads, INHERITS, ALWAYS_INSIDE, scripts, children),
    sheets: sheets.length,
  };
  return scan;
};

describe('hostless gate: preset default stands alone (hostless-debt.json only shrinks)', () => {
  test('overlay values known to the gate', () => {
    expect(OVERLAY_VALUES).toContain(DEFAULT_VALUE);
  });

  test('PROVEN_BY_STORY: every entry names an existing story play and a row the scan still produces', () => {
    const read = (file: string) =>
      fs.existsSync(path.join(repoRoot, file)) ? fs.readFileSync(path.join(repoRoot, file), 'utf8') : null;
    expect(storyProofProblems(PROVEN_BY_STORY, read)).toEqual([]);
    const rows = realScan().rows;
    expect(
      PROVEN_BY_STORY.filter((p) => !rows.has(p.row)).map((p) => p.row),
      'stale story proof',
    ).toEqual([]);
  }, 300_000);

  test('every read in the default look resolves without a host theme, or is listed debt', () => {
    const proven = new Set(PROVEN_BY_STORY.map((p) => p.row));
    const rows = [...realScan().rows.keys()].filter((r) => !proven.has(r)).sort();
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
    const scanned = realScan();
    const { sheets } = scanned;
    // story-proven rows are not debt: never seeded, reported on their own
    const proven = new Set(PROVEN_BY_STORY.map((p) => p.row));
    const rows = new Map([...scanned.rows].filter(([key]) => !proven.has(key)));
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
      '## Proven by story (PROVEN_BY_STORY, not debt)',
      '',
      '| # | row | story | play |',
      '| --- | --- | --- | --- |',
      ...PROVEN_BY_STORY.map((p, i) => `| ${i + 1} | \`${p.row}\` | ${p.story} | ${p.play} |`),
      '',
    ];
    fs.writeFileSync(out, lines.join('\n'));
  }, 300_000);
});
