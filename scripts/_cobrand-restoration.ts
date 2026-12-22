import postcss from 'postcss';
import registry from '../src/vanguard-config/knobs.registry.json';
import { isLookToken, lookTokenPrefixes } from './look-tokens.mjs';
import {
  type Sheet,
  type Selector,
  cascadeWinner,
  conditionsCanOverlap,
  findCobrandOverrides,
  linePart,
  outerVariable,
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
type StateSetting = { hit: Override; knob: string; value: string };
const { element, attribute } = registry.switch;
const lookPrefixes = lookTokenPrefixes(registry);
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

export const prepareRestorations = (sheets: Sheet[], stateSettings: StateSetting[] = []) => {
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
    const witness = (target: Selector, conditions: string[], switched = true) => {
      const key = JSON.stringify([target, conditions, switched]);
      const previous = witnesses.get(key);
      if (previous) return previous;
      const winner = cascadeWinner(paintRules, target, conditions, switched);
      const scopes = selectorLineage(target).map((ancestor) => {
        const values = new Map<string, string>();
        for (const [name, rules] of customProperties) {
          const declaration = cascadeWinner(rules, ancestor, conditions, switched);
          if (declaration) values.set(name, declaration.value);
        }
        return values;
      });
      const resolved = { winner, scopes };
      witnesses.set(key, resolved);
      return resolved;
    };
    const resolve = ({ winner, scopes }: ReturnType<typeof witness>, values: Map<string, string>) => {
      if (!winner) return undefined;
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
    const paint = (setting?: string, selector?: string, conditions = target.conditions, knobVar = knob) => {
      const stateTarget = selector ? withoutSwitch(selector).target : (hit.aliasWitness ?? target.target);
      return resolve(witness(stateTarget, conditions), inConfig(defaults, knobVar, setting));
    };

    // The `every-look` mixin compiles one rule for classic and for the attribute. It overrides nothing while both resolve
    // to the same paint. A preset that gives the attribute another value still counts as an override.
    const repeatsClassic = () => {
      const element = hit.aliasWitness ?? target.target;
      const classicRule = witness(element, target.conditions, false);
      const { winner } = classicRule;
      if (!winner?.classicOnly || winner.file !== target.file || winner.value !== target.value) return false;
      if (JSON.stringify(winner.target) !== JSON.stringify(target.target)) return false;
      const classicPaint = resolve(classicRule, new Map());
      return classicPaint !== undefined && classicPaint === paint();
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

    const blockedStates = (setting: string) => paintRules.flatMap((rule) => {
      if (
        rule.classicOnly ||
        rule === target ||
        !sameElement(hit.aliasWitness ?? target.target, rule.target) ||
        !conditionsCanOverlap(rule.conditions, target.conditions)
      ) return [];
      const conditions = [...rule.conditions, ...target.conditions];
      const { winner, scopes } = witness(rule.target, conditions);
      if (winner !== rule) return [];
      const original = cascadeWinner(paintRules, rule.target, conditions, false);
      const classicState = original
        ? compact(substituteCssValue(original.value, new Map()) ?? original.value)
        : compact(classic);
      if (paint(setting, rule.selector, conditions) === classicState) return [];

      // Some states have their own reseller-first paint. The broader knob does not set that theme value.
      const outer = outerVariable(rule.value);
      if (outer && themeVars.has(outer)) return [];
      if (isLookToken(outer, lookPrefixes)) {
        const role = scopes.findLast((scope) => scope.has(outer))?.get(outer) ?? defaults.get(outer);
        if (role && themeVars.has(outerVariable(role) ?? '')) return [];
      }

      // An independently declared state is covered only when its own setting restores its classic winner.
      if (stateSettings.some(({ hit, knob, value }) =>
        hit.file === rule.file &&
        hit.selector === rule.selector &&
        hit.property === rule.property &&
        hit.value === rule.value &&
        JSON.stringify(hit.conditions) === JSON.stringify(rule.conditions) &&
        paint(value, rule.selector, conditions, knob) === classicState,
      )) return [];
      return [`${rule.file} :: ${rule.selector} :: ${rule.property}`];
    });

    return { classic: compact(classic), paint, blockedStates, repeatsClassic };
  };
};
