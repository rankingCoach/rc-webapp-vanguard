import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import postcss from 'postcss';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildHostTheme, FIRST_THRESHOLD, HOST_THEME_FILE } from './agent-theme.mjs';
import { packageFacts, themeFacts } from './agent-surface.mjs';

/**
 * The host theme template (docs/theme/host-theme.template.css, fast track F1c), written by
 * scripts/generate-agent-docs.mjs from the knobs registry and the built sheet. Checked here with an independent reader
 * (PostCSS, not the generator's own) and a small cascade of its own: every variable of the template is a role token
 * the built sheet declares on the same element with the same value, so the template unchanged paints nothing
 * differently, in light, dark and the system's dark.
 */
const root = resolve(__dirname, '..');
const sheetFile = join(root, 'dist', 'vanguard.css');

let sheet = '';
let template = '';
let theme: ReturnType<typeof themeFacts>;
let facts: ReturnType<typeof packageFacts>;

beforeAll(() => {
  expect(existsSync(sheetFile), 'dist/vanguard.css (pnpm run build-lib)').toBe(true);
  sheet = readFileSync(sheetFile, 'utf8');
  facts = packageFacts({});
  theme = themeFacts();
  template = buildHostTheme({ css: sheet, theme, facts }) as string;
});

type Decl = { prop: string; value: string; selector: string; layer: string | null; media: string[]; order: number; important: boolean };

/** Declarations of custom properties, with their selector (one per list item), innermost layer and media. */
const declarations = (css: string, from: number): Decl[] => {
  const out: Decl[] = [];
  let order = from;
  postcss.parse(css).walkDecls((d) => {
    if (!d.prop.startsWith('--') || d.parent?.type !== 'rule') return;
    const rule = d.parent as postcss.Rule;
    let layer: string | null = null;
    const media: string[] = [];
    for (let p: postcss.Node | undefined = rule.parent as postcss.Node | undefined; p && p.type !== 'root'; p = p.parent as postcss.Node | undefined) {
      if (p.type !== 'atrule') continue;
      const at = p as postcss.AtRule;
      if (at.name === 'layer' && layer === null) layer = at.params.trim();
      else if (at.name === 'media') media.push(at.params.replace(/\s+/g, ''));
      else if (/keyframes$/.test(at.name)) return;
    }
    order++;
    for (const selector of rule.selectors) out.push({ prop: d.prop, value: d.value.trim(), selector: selector.trim().replace(/=["']([^"']*)["']\]/g, '=$1]'), layer, media, order, important: Boolean(d.important) });
  });
  return out;
};

type Scenario = { name: string; scheme: string | null; prefersDark: boolean };
const SCENARIOS: Scenario[] = [
  { name: 'light', scheme: null, prefersDark: false },
  { name: 'dark', scheme: 'dark', prefersDark: false },
  { name: 'system, OS dark', scheme: 'system', prefersDark: true },
];

/**
 * Specificity of the selector when it matches the switch element (<body data-design-language="default">, the scheme
 * attribute on <html>) in the scenario, null when it does not. Only the forms that set custom properties on that
 * element are recognised; any other form naming the switch fails the spec, so a new form is looked at.
 */
const matches = (selector: string, sc: Scenario): [number, number, number] | null => {
  const sw = `${theme.switch.element}[${theme.switch.attribute}]`;
  const overlay = `${theme.switch.element}[${theme.switch.attribute}=${theme.defaultValue}]`;
  const tail = [overlay, sw].find((t) => selector.endsWith(t));
  if (!tail) return null;
  const pre = selector.slice(0, selector.length - tail.length);
  if (pre === '') return [0, 1, 1];
  const m = pre.match(/^(?::root|html)\[([\w-]+)=([\w-]+)\] $/);
  if (!m) {
    if (/[\s>+~]$/.test(pre)) return null; // a descendant of something else: not the switch element itself
    throw new Error(`unrecognised selector on the switch element: ${selector}`);
  }
  if (m[1] !== theme.scheme.attribute) throw new Error(`unrecognised condition: ${selector}`);
  return m[2] === sc.scheme ? [0, 2, 1] : null;
};

const mediaHolds = (media: string[], sc: Scenario) =>
  media.every((m) => {
    if (m === '(prefers-color-scheme:dark)') return sc.prefersDark;
    throw new Error(`unrecognised media on the switch element: ${m}`);
  });

/** Value of every role token on the switch element: layers in statement order, unlayered last; specificity; order. */
const resolveTokens = (decls: Decl[], layerOrder: string[], sc: Scenario) => {
  const rank = (layer: string | null) => (layer === null ? layerOrder.length : layerOrder.indexOf(layer));
  const roles = new Set(theme.roles.map((r) => r.var));
  const win = new Map<string, Decl & { spec: [number, number, number] }>();
  for (const d of decls) {
    if (!roles.has(d.prop)) continue;
    const spec = matches(d.selector, sc);
    if (!spec || !mediaHolds(d.media, sc)) continue;
    expect(d.important, `${d.prop} !important`).toBe(false);
    expect(rank(d.layer), `${d.prop} in an unknown layer ${d.layer}`).toBeGreaterThanOrEqual(0);
    const prev = win.get(d.prop);
    const cmp = prev
      ? rank(d.layer) - rank(prev.layer) || spec[0] - prev.spec[0] || spec[1] - prev.spec[1] || spec[2] - prev.spec[2] || d.order - prev.order
      : 1;
    if (cmp > 0) win.set(d.prop, { ...d, spec });
  }
  return win;
};

const layerStatement = (css: string) => {
  let statement: string[] | null = null;
  postcss.parse(css).walkAtRules('layer', (at) => {
    if (statement === null && !at.nodes) statement = at.params.split(',').map((s) => s.trim());
  });
  return statement as string[] | null;
};

describe('host theme template', () => {
  it('is written by the generator into docs/theme/', () => {
    expect(HOST_THEME_FILE).toBe('docs/theme/host-theme.template.css');
    expect(template).toBeTruthy();
  });

  it('parses, starts with the layer statement of the sheets and declares only in @layer vanguard.config', () => {
    const tree = postcss.parse(template);
    const nodes = tree.nodes.filter((n) => n.type !== 'comment');
    expect(nodes[0]).toMatchObject({ type: 'atrule', name: 'layer' });
    const statement = (nodes[0] as postcss.AtRule).params.split(',').map((s) => s.trim());
    const layered = facts.sheets.layered ? layerStatement(readFileSync(facts.sheets.layered.path, 'utf8')) : null;
    expect(statement).toEqual(layered ?? facts.sheets.flat?.layers);
    expect(statement).toContain('vanguard.config');
    expect(nodes.slice(1).map((n) => (n as postcss.AtRule).params)).toEqual(['vanguard.config']);
    const decls = declarations(template, 0);
    expect(decls.every((d) => d.layer === 'vanguard.config')).toBe(true);
    expect(template).not.toMatch(/!important\s*;/);
  });

  it('sets every role token of the registry, and nothing else, on the switch element', () => {
    const roles = theme.roles.map((r) => r.var).sort();
    const decls = declarations(template, 0);
    expect([...new Set(decls.map((d) => d.prop))].sort()).toEqual(roles);
    const light = decls.filter((d) => d.selector === `${theme.switch.element}[${theme.switch.attribute}]` && d.media.length === 0);
    expect(light.map((d) => d.prop).sort()).toEqual(roles);
  });

  it('every variable is declared by the built sheet on the same element with the same value: no paint changes', () => {
    const layerOrder = layerStatement(template) as string[];
    const sheetDecls = declarations(sheet, 0);
    const withTemplate = [...sheetDecls, ...declarations(template, sheetDecls.length + 1)];
    let compared = 0;
    for (const sc of SCENARIOS) {
      const before = resolveTokens(sheetDecls, layerOrder, sc);
      const after = resolveTokens(withTemplate, layerOrder, sc);
      expect(before.size, sc.name).toBe(theme.roles.length);
      for (const r of theme.roles) {
        expect(after.get(r.var)?.layer, `${sc.name} ${r.var} comes from the template`).toBe('vanguard.config');
        expect(after.get(r.var)?.value, `${sc.name} ${r.var}`).toBe(before.get(r.var)?.value);
        compared++;
      }
    }
    expect(compared).toBe(theme.roles.length * SCENARIOS.length);
  });

  it('names the tokens to set first (no role token in their value, many variables derive from them) and the two notes', () => {
    const head = template.slice(0, template.indexOf('*/'));
    const first = [...head.matchAll(/^ \* {3}(--vgk-(?:role|ground)-[\w-]+) \((\d+)\)$/gm)];
    expect(first.length).toBeGreaterThan(0);
    for (const [, v, n] of first) {
      expect(theme.roles.map((r) => r.var), v).toContain(v);
      expect(Number(n)).toBeGreaterThanOrEqual(FIRST_THRESHOLD);
      expect(template.match(new RegExp(`\\n    ${v}: ([^;]*);`))?.[1], v).not.toMatch(/var\(--vgk-(?:role|ground)-/);
    }
    expect(head).toMatch(/light-dark\(\)/);
    expect(head).toMatch(/Lightning CSS/);
    expect(head).toMatch(/color-scheme: light/);
    expect(head).toMatch(/--text-typeface/);
    expect(head).toContain(`${facts.name} ${facts.version}`);
  });

  it('is deterministic', () => {
    expect(buildHostTheme({ css: sheet, theme, facts })).toBe(template);
  });

  it('fails with the reason when the sheet or the registry lacks what it needs (review R-F1 finding 8)', () => {
    expect(() => buildHostTheme({ css: sheet.replace(/vanguard\.config/g, 'vanguard.other'), theme, facts: { ...facts, sheets: { flat: { ...facts.sheets.flat, layers: ['vanguard.defaults'] } } } })).toThrow(/vanguard\.config/);
    expect(() => buildHostTheme({ css: sheet, theme: { ...theme, defaultValue: undefined }, facts })).toThrow(/default value/);
    expect(() => buildHostTheme({ css: '', theme, facts })).toThrow(/unconditioned rule/);
  });

  it('names the collision lists in its header when the build has them', () => {
    const counts = { bare: 1, other: 2, rootVars: 3 };
    const head = (buildHostTheme({ css: sheet, theme, facts: { ...facts, collisions: { file: 'docs/theme/host-collisions.md', counts } } }) as string).split('*/')[0];
    expect(head).toContain('docs/theme/host-collisions.md');
  });
});

describe('theme tokens: dark values (review R-F4 finding 10)', () => {
  it('a role has a dark value in the facts exactly when the default look changes it in dark (registry defaultDarkFixed respected)', () => {
    const layerOrder = layerStatement(template) as string[];
    const decls = declarations(sheet, 0);
    const light = resolveTokens(decls, layerOrder, SCENARIOS[0]);
    const dark = resolveTokens(decls, layerOrder, SCENARIOS[1]);
    const wrong: string[] = [];
    for (const r of theme.roles) {
      const l = light.get(r.var)?.value ?? '';
      const switches = l.includes('light-dark(') || dark.get(r.var)?.value !== l;
      if (Boolean(r.dark) !== switches) wrong.push(`${r.var}: facts dark ${r.dark ?? 'none'}, sheet light ${l}, dark ${dark.get(r.var)?.value}`);
    }
    expect(wrong).toEqual([]);
    expect(theme.roles.find((r) => r.var === '--vgk-role-pop-shadow-color')?.dark ?? null).toBeNull();
  });
});
