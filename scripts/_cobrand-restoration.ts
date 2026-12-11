import postcss from 'postcss';
import registry from '../src/vanguard-config/knobs.registry.json';
import {
  type Sheet,
  conditionsCanOverlap,
  findCobrandOverrides,
  linePart,
  readDeclarations,
  sameElement,
  themeVars,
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
    const aliases = declarations.filter(
      (decl) => decl.selector !== defaultRoot && decl.property.startsWith('--') && appliesToElement(decl),
    );

    const paint = (setting?: string) => {
      const values = inConfig(defaults, knob, setting);
      for (const alias of aliases) values.set(alias.property, alias.value);
      const value = substituteCssValue(hit.value, values);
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

    return { classic: compact(classic), paint };
  };
};
