import postcss from 'postcss';
import { stripCssComments } from '../src/vanguard-config/_spec-scss';
import cobrand from '../src/vanguard-config/cobrand-vars.json';
import registry from '../src/vanguard-config/knobs.registry.json';

export type Sheet = { file: string; css: string; localNames?: Map<string, string> };
type Selector = { compounds: string[][]; joins: string[] };
type Declaration = {
  file: string;
  selector: string;
  sourceSelector: string;
  target: Selector;
  switched: boolean;
  property: string;
  value: string;
  conditions: string[];
  important: boolean;
};

export const themeVars = new Set(cobrand.vars);
const knobIds = new Map<string, string>(registry.knobs.flatMap((knob) => ('var' in knob ? [[knob.var, knob.id]] : [])));
const { element, attribute } = registry.switch;
const switchAttribute = `[${attribute}]`;
const designLanguage = `${element}${switchAttribute}`;
type Variable = { name: string; parents: string[]; slots: string[] };

const outerVariable = (value: string) => /^var\(\s*(--[\w-]+)/.exec(value.trim())?.[1];

const variables = (value: string, slots: string[]): Variable[] => {
  const calls: Variable[] = [];
  const parents: (string | undefined)[] = [];
  for (const [token, name] of value.matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\bvar\(\s*(--[\w-]+)|[()]/g)) {
    if (name) {
      calls.push({ name, parents: parents.filter((parent) => parent !== undefined), slots });
      parents.push(name);
    } else if (token === '(') parents.push(undefined);
    else if (token === ')') parents.pop();
  }
  return calls;
};

const readSelector = (selector: string): Selector => {
  // Attribute values and functional pseudo-classes may contain selector punctuation and combinators.
  const tokens = selector.match(/\\.|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|::?|\s+|./gs) ?? [];
  const compounds: string[][] = [];
  const joins: string[] = [];
  let depth = 0;
  let simple = '';
  let compound: string[] = [];
  let hasCompound = false;
  let join = '';
  const endSimple = () => {
    if (simple && simple !== '*') compound.push(simple);
    simple = '';
  };
  for (const token of tokens) {
    if (depth === 0 && /^[\s>+~|]/.test(token)) {
      endSimple();
      if (hasCompound) compounds.push(compound);
      compound = [];
      hasCompound = false;
      if (token.trim()) join = token;
      else join ||= ' ';
      continue;
    }
    if (!hasCompound && compounds.length && depth === 0) {
      joins.push(join);
      join = '';
    }
    if (depth === 0 && /^[.#[:]/.test(token)) endSimple();
    if (token === '[' || token === '(') depth++;
    if (token === ']' || token === ')') depth--;
    simple += token;
    hasCompound = true;
  }
  endSimple();
  compounds.push(compound);
  return { compounds, joins };
};

const withoutSwitch = (selector: string) => {
  const parsed = readSelector(selector);
  let switched = false;
  const compounds = parsed.compounds.map((compound) => {
    if (compound.includes(element)) {
      switched ||= compound.includes(switchAttribute);
      return compound.filter((part) => part !== switchAttribute && part !== `:not(${switchAttribute})`);
    }
    return compound.map((part) => {
      if (part === `:where(${designLanguage})` || part === `:is(${designLanguage})`) {
        switched = true;
        return element;
      }
      if (/^:has\(>\s*/.test(part) && part.endsWith(`${designLanguage})`)) {
        switched = true;
        return part.replace(switchAttribute, '');
      }
      return part;
    });
  });
  return { target: { compounds, joins: parsed.joins }, switched };
};

const pseudoElement = (compound: string[]) =>
  compound.find((simple) => /^::|^:(before|after|first-line|first-letter)$/.test(simple))?.replace(/^::/, ':');

export const sameElement = (base: Selector, target: Selector): boolean => {
  const match = (b: number, t: number): boolean => {
    if (t < 0 || !base.compounds[b].every((simple) => target.compounds[t].includes(simple))) return false;
    if (pseudoElement(base.compounds[b]) !== pseudoElement(target.compounds[t])) return false;
    if (b === 0) return true;
    const join = base.joins[b - 1];
    if (join !== ' ') return join === target.joins[t - 1] && match(b - 1, t - 1);
    // An added ancestor in a narrower selector still matches the classic descendant selector.
    for (let ancestor = t - 1; ancestor >= 0 && [' ', '>'].includes(target.joins[ancestor]); ancestor--) {
      if (match(b - 1, ancestor)) return true;
    }
    return false;
  };
  return match(base.compounds.length - 1, target.compounds.length - 1);
};

const sides = ['top', 'right', 'bottom', 'left'];
const corners = ['top-left', 'top-right', 'bottom-right', 'bottom-left'];
const borderParts = ['width', 'style', 'color'];
const shorthands = new Map<string, string[]>([
  [
    'background',
    ['color', 'image', 'position', 'size', 'repeat', 'origin', 'clip', 'attachment'].map(
      (part) => `background-${part}`,
    ),
  ],
  ['background-position', ['background-position-x', 'background-position-y']],
  ['border', sides.flatMap((side) => borderParts.map((part) => `border-${side}-${part}`))],
  ...sides.map((side): [string, string[]] => [`border-${side}`, borderParts.map((part) => `border-${side}-${part}`)]),
  ...borderParts.map((part): [string, string[]] => [`border-${part}`, sides.map((side) => `border-${side}-${part}`)]),
  ['border-radius', corners.map((corner) => `border-${corner}-radius`)],
  ['outline', ['outline-width', 'outline-style', 'outline-color']],
  ['font', ['font-style', 'font-variant', 'font-weight', 'font-stretch', 'font-size', 'line-height', 'font-family']],
  ['padding', sides.map((side) => `padding-${side}`)],
  ['margin', sides.map((side) => `margin-${side}`)],
  ['gap', ['row-gap', 'column-gap']],
  ['inset', sides],
  [
    'transition',
    [
      'transition-property',
      'transition-duration',
      'transition-timing-function',
      'transition-delay',
      'transition-behavior',
    ],
  ],
]);
const longhands = (property: string): string[] => shorthands.get(property)?.flatMap(longhands) ?? [property];

const borderStyle = /^(none|hidden|dotted|dashed|solid|double|groove|ridge|inset|outset)$/;
const borderWidth = /^(thin|medium|thick|0|[+-]?(?:\d*\.)?\d+[a-z]+)$/i;
const colorValue =
  /^(?:#|transparent$|currentcolor$|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\()/i;

export const linePart = (token: string): string | undefined => {
  if (borderStyle.test(token)) return 'style';
  if (borderWidth.test(token) || /^(calc|min|max|clamp)\(/.test(token)) return 'width';
  if (colorValue.test(token)) return 'color';
  if (!outerVariable(token)) return undefined;
  const [, fallback] = postcss.list.comma(token.slice(4, -1));
  return fallback && linePart(fallback);
};

const declarationVariables = ({ property, value }: Declaration): Variable[] => {
  const slots = longhands(property);
  if (!/^(?:border(?:-top|-right|-bottom|-left)?|outline)$/.test(property)) return variables(value, slots);

  // The border and outline grammars make width, style and color independent. A sole variable can instead be
  // the entire shorthand, including resets, so do not narrow it to one component.
  const parts = postcss.list.space(value);
  if (parts.length === 1) return variables(value, slots);
  const typed = parts.map(linePart);
  const open = borderParts.filter((part) => !typed.includes(part));
  return parts.flatMap((part, index) => {
    const known = typed[index];
    const possible = known ? [known] : open;
    return variables(
      part,
      slots.filter((slot) => possible.some((type) => slot.endsWith(`-${type}`))),
    );
  });
};

const propertyKind = (property: string, slots: string[]) => {
  if (property.endsWith('radius')) return 'radius';
  if (property.endsWith('shadow')) return 'shadow';
  if (property === 'fill' || property === 'stroke' || slots.some((slot) => /(?:^|-)color$/.test(slot))) return 'colour';
  return 'other';
};

const mediaKeyword = (condition: string) =>
  /^@media \((forced-colors|prefers-color-scheme|prefers-reduced-motion|prefers-contrast|orientation|pointer|hover):\s*([a-z-]+)\)$/.exec(
    condition,
  );
export const conditionsCanOverlap = (a: string[], b: string[]) =>
  !a.some((condition) => {
    const match = mediaKeyword(condition);
    if (!match) return false;
    return b.some((other) => {
      const opposite = mediaKeyword(other);
      return opposite && match[1] === opposite[1] && match[2] !== opposite[2];
    });
  });

export const readDeclarations = (sheets: Sheet[]): Declaration[] =>
  sheets.flatMap(({ file, css, localNames }) => {
    const result: Declaration[] = [];
    postcss.parse(css, { from: file }).walkDecls((decl) => {
      if (decl.parent?.type !== 'rule') return;
      const conditions = [];
      for (let parent = decl.parent.parent; parent?.type === 'atrule'; parent = parent.parent) {
        if (parent.name !== 'layer') conditions.push(`@${parent.name} ${parent.params}`);
      }
      for (const selector of decl.parent.selectors) {
        const sourceSelector = selector.replace(/([.#])([\w-]+)/g, (original, prefix, name) => {
          const local = localNames?.get(name);
          return local ? `${prefix}${local}` : original;
        });
        result.push({
          selector,
          sourceSelector,
          ...withoutSwitch(selector),
          property: decl.prop,
          value: stripCssComments(decl.value),
          conditions,
          file,
          important: decl.important,
        });
      }
    });
    return result;
  });

type OverrideKey = {
  file: string;
  sourceSelector: string;
  property: string;
  knob: string;
  theme: string;
  conditions?: string[];
};

export const hitKey = ({ file, sourceSelector, property, knob, theme, conditions }: OverrideKey) =>
  JSON.stringify([file, sourceSelector, property, knob, theme, conditions ?? []]);

export type ThemeOverride = {
  var: string;
  file: string;
  selector: string;
  property: string;
  conditions?: string[];
  restore?: string | null;
};

export const compareThemeOverrides = (declared: OverrideKey[], compiled: OverrideKey[]) => {
  const expected = new Set(declared.map(hitKey));
  const actual = new Set(compiled.map(hitKey));
  return {
    undeclared: [...actual].filter((key) => !expected.has(key)),
    stale: [...expected].filter((key) => !actual.has(key)),
  };
};

export const inspectCobrandOverrides = (sheets: Sheet[]) => {
  const declarations = readDeclarations(sheets);
  const roles = new Map<string, Set<string | undefined>>();
  for (const decl of declarations) {
    if (!decl.switched || !decl.property.startsWith('--dl-')) continue;
    const values = roles.get(decl.property) ?? new Set();
    values.add(outerVariable(decl.value));
    roles.set(decl.property, values);
  }
  const roleTheme = (name: string) => {
    const definitions = roles.get(name);
    if (definitions?.size !== 1) return undefined;
    const [theme] = definitions;
    return theme && themeVars.has(theme) ? theme : undefined;
  };

  const readsByDeclaration = declarations.map((decl) => ({
    decl,
    vars: declarationVariables(decl),
  }));
  type WithReads = (typeof readsByDeclaration)[number];
  const candidates = new Map<string, WithReads[]>();
  const localAliases = new Map<string, WithReads[]>();
  const aliasKey = (decl: Declaration, property: string) =>
    JSON.stringify([decl.file, decl.selector, property, decl.conditions]);
  const usageKinds = new Map<string, Set<string>>();
  for (const entry of readsByDeclaration) {
    const { decl, vars } = entry;
    if (decl.switched && decl.property.startsWith('--')) {
      const key = aliasKey(decl, decl.property);
      const aliases = localAliases.get(key) ?? [];
      aliases.push(entry);
      localAliases.set(key, aliases);
    } else {
      for (const { name, slots } of vars) {
        const kinds = usageKinds.get(name) ?? new Set<string>();
        kinds.add(propertyKind(decl.property, slots));
        usageKinds.set(name, kinds);
      }
    }
    if (!entry.vars.some(({ name }) => themeVars.has(name))) continue;
    for (const property of longhands(entry.decl.property)) {
      const matches = candidates.get(property) ?? [];
      matches.push(entry);
      candidates.set(property, matches);
    }
  }

  type Disposition = 'override' | 'disjoint slots' | 'theme retained' | 'theme-first role';
  const hits = readsByDeclaration.flatMap(({ decl, vars }) => {
    if (!decl.switched) return [];
    const knobs = vars.filter(
      ({ name, parents }) => knobIds.has(name) && !parents.some((parent) => themeVars.has(parent)),
    );
    if (!knobs.length) return [];

    const bases = new Set(longhands(decl.property).flatMap((property) => candidates.get(property) ?? []));
    return [...bases].flatMap(({ decl: base, vars: classicVars }) => {
      if (base === decl || (base.important && !decl.important) || !sameElement(base.target, decl.target)) return [];
      // A more specific default rule can also override the reseller-first declaration for the broader state.
      if (base.switched && (sameElement(decl.target, base.target) || base.file !== decl.file)) return [];
      if (!conditionsCanOverlap(base.conditions, decl.conditions)) return [];
      const themes = classicVars.filter(({ name }) => themeVars.has(name));
      return themes.flatMap((theme) =>
        knobs.map((knob) => {
          const retained = vars.some(({ name, parents, slots }) => {
            if (parents.length || !slots.some((slot) => theme.slots.includes(slot))) return false;
            if (name === theme.name) return true;
            const alias = localAliases.get(aliasKey(decl, name));
            return (
              alias?.length === 1 && alias[0].vars.some((read) => read.name === theme.name && !read.parents.length)
            );
          });
          const roleName = knob.parents[0] ?? knob.name;
          const role = roleTheme(roleName);
          const disjoint = !knob.slots.some((slot) => theme.slots.includes(slot));
          const disposition: Disposition = disjoint
            ? 'disjoint slots'
            : role
              ? 'theme-first role'
              : retained
                ? 'theme retained'
                : 'override';
          const uses = usageKinds.get(base.property);
          const kind = uses?.size === 1 ? [...uses][0] : propertyKind(base.property, theme.slots);
          return {
            file: decl.file,
            selector: decl.selector,
            sourceSelector: decl.sourceSelector,
            conditions: decl.conditions,
            property: decl.property,
            value: decl.value,
            knob: knobIds.get(knob.name)!,
            theme: theme.name,
            kind,
            disposition,
            role: role ? { name: roleName, theme: role } : undefined,
            original: { file: base.file, selector: base.selector, property: base.property, value: base.value },
          };
        }),
      );
    });
  });
  const result = new Map<string, (typeof hits)[number]>();
  for (const hit of hits) {
    const key = hitKey(hit);
    if (!result.has(key) || hit.disposition === 'override') result.set(key, hit);
  }
  return [...result.values()];
};

export const findCobrandOverrides = (sheets: Sheet[]) =>
  inspectCobrandOverrides(sheets).filter(({ disposition }) => disposition === 'override');
