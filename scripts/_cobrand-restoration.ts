import postcss from 'postcss';
import registry from '../src/vanguard-config/knobs.registry.json';
import {
  type Sheet,
  cascadeWinner,
  conditionsCanOverlap,
  findCobrandOverrides,
  linePart,
  readDeclarations,
  sameElement,
  selectorLineage,
  sharesProperty,
  themeVars,
  withoutSwitch,
} from './_cobrand-overrides';

const compact = (value: string) => value.trim().replace(/\s+/g, ' ');

export const substituteCssValue = (
  value: string,
  values: ReadonlyMap<string, string>,
  seen = new Set<string>(),
): string | undefined => {
  const tokens = value.matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\bvar\(/gi);
  for (const token of tokens) {
    if (token[0].toLowerCase() !== 'var(') continue;

    const start = token.index + token[0].length;
    let depth = 1;
    let end = start;
    for (const part of value.slice(start).matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[()]/g)) {
      if (part[0] === '(') depth++;
      if (part[0] === ')' && --depth === 0) {
        end = start + part.index;
        break;
      }
    }
    const inner = value.slice(start, end);
    const comma = inner.indexOf(',');
    const name = (comma === -1 ? inner : inner.slice(0, comma)).trim();
    // Keep host theme values symbolic. Matching expressions then works with any supplied light or dark value.
    const setting = values.get(name);
    const replacement = themeVars.has(name)
      ? `var(${name})`
      : setting !== undefined && setting !== 'initial' && setting !== 'unset' && !seen.has(name)
        ? substituteCssValue(setting, values, new Set([...seen, name]))
        : undefined;
    const resolved =
      replacement ?? (comma < 0 ? undefined : substituteCssValue(inner.slice(comma + 1).trim(), values, seen));
    const remainder = substituteCssValue(value.slice(end + 1), values, seen);
    if (resolved === undefined || remainder === undefined) return undefined;
    return value.slice(0, token.index) + resolved + remainder;
  }
  return value;
};

type Override = ReturnType<typeof findCobrandOverrides>[number];
const { element, attribute } = registry.switch;
const defaultRoot = `${element}[${attribute}]`;
const inConfig = (defaults: Map<string, string>, knob: string, setting?: string) => {
  const root = new Map(defaults);
  if (setting !== undefined) root.set(knob, setting);
  const inherited = new Map<string, string>();
  for (const [name, value] of root) {
    const computed = substituteCssValue(value, root, new Set([name]));
    if (computed !== undefined) inherited.set(name, computed);
  }
  return inherited;
};

export const prepareRestorations = (sheets: Sheet[]) => {
  const declarations = readDeclarations(sheets);
  const defaults = new Map(
    declarations
      .filter((decl) => decl.selector === defaultRoot && decl.property.startsWith('--'))
      .map((decl) => [decl.property, decl.value]),
  );

  return (hit: Override, knob: string) => {
    const target = declarations.find(
      (decl) =>
        decl.file === hit.file &&
        decl.selector === hit.selector &&
        decl.property === hit.property &&
        decl.value === hit.value &&
        JSON.stringify(decl.conditions) === JSON.stringify(hit.conditions),
    );
    if (!target) throw new Error(`Missing compiled declaration for ${hit.knob} in ${hit.file}`);

    const appliesToElement = (decl: (typeof declarations)[number]) =>
      conditionsCanOverlap(decl.conditions, target.conditions) && sameElement(decl.target, target.target);
    const paintRules = declarations.filter((decl) => sharesProperty(decl.property, hit.property));
    const customProperties = new Map<string, typeof declarations>();
    for (const declaration of declarations) {
      if (!declaration.property.startsWith('--') || declaration.selector === defaultRoot) continue;
      const rules = customProperties.get(declaration.property) ?? [];
      rules.push(declaration);
      customProperties.set(declaration.property, rules);
    }
    const witnesses = new Map<string, { winner?: (typeof declarations)[number]; scopes: Map<string, string>[] }>();
    const witness = (selector: string, conditions: string[]) => {
      const key = JSON.stringify([selector, conditions]);
      const previous = witnesses.get(key);
      if (previous) return previous;
      const { target } = withoutSwitch(selector);
      const winner = cascadeWinner(paintRules, target, conditions, true);
      const scopes = selectorLineage(target).map((ancestor) => {
        const values = new Map<string, string>();
        for (const [name, rules] of customProperties) {
          const declaration = cascadeWinner(rules, ancestor, conditions, true);
          if (declaration) values.set(name, declaration.value);
        }
        return values;
      });
      const resolved = { winner, scopes };
      witnesses.set(key, resolved);
      return resolved;
    };
    const paint = (setting?: string, selector = target.selector, conditions = target.conditions) => {
      const { winner, scopes } = witness(selector, conditions);
      if (!winner) return undefined;
      const values = inConfig(defaults, knob, setting);
      for (const scope of scopes) {
        const specified = new Map([...values, ...scope]);
        for (const [name, value] of scope) {
          const computed = substituteCssValue(value, specified, new Set([name]));
          if (computed === undefined) values.delete(name);
          else values.set(name, computed);
        }
      }
      const value = substituteCssValue(winner.value, values);
      return value === undefined ? undefined : compact(value);
    };

    let classic = substituteCssValue(hit.original.value, new Map()) ?? hit.original.value;
    if (hit.property === 'border' && hit.original.property === 'border-color') {
      // A color longhand leaves classic width and style intact. A replacement border shorthand must supply both.
      const border = declarations.findLast(
        (decl) => !decl.switched && decl.property === 'border' && appliesToElement(decl),
      );
      const parts = postcss.list.space(border?.value ?? '');
      const width = parts.find((part) => linePart(part) === 'width') ?? 'medium';
      const style = parts.find((part) => linePart(part) === 'style') ?? 'none';
      classic = `${width} ${style} ${classic}`;
    }

    const blockedStates = (setting: string) =>
      paintRules
        .filter(
          (rule) =>
            rule.important &&
            !rule.classicOnly &&
            rule.selector !== target.selector &&
            sameElement(target.target, rule.target) &&
            conditionsCanOverlap(rule.conditions, target.conditions) &&
            witness(rule.selector, [...rule.conditions, ...target.conditions]).winner === rule &&
            paint(setting, rule.selector, [...rule.conditions, ...target.conditions]) !== compact(classic),
        )
        .map(({ file, selector, property }) => `${file} :: ${selector} :: ${property}`);

    return { classic: compact(classic), paint, blockedStates };
  };
};
