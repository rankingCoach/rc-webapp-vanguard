import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';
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

/** Does a selector list apply in the default look (attribute = the default value)? One applicable selector suffices. */
const appliesInDefault = (selector: string): boolean =>
  selector.split(',').some((one) => {
    if (one.includes(`:not([${ATTR}])`)) return false;
    for (const m of one.matchAll(new RegExp(`\\[${ATTR}=['"]?([\\w-]*)['"]?\\]`, 'g'))) {
      if (m[1] !== DEFAULT_VALUE) return false;
    }
    return true;
  });

type Sheet = { file: string; css: string };
/** A selector every element inherits from (document root, body, universal), so its custom properties reach all reads. */
const GLOBAL_SCOPE = /^(?::root|html|body|\*)(?:\[[^\]]*\]|:not\(\[[^\]]*\]\)|:where\([^)]*\))*$/;
const isGlobal = (selector: string) =>
  selector.split(',').some((one) => {
    const parts = one.trim().split(/\s+/);
    return parts.every((part) => GLOBAL_SCOPE.test(part));
  });

/** A definition: value + the file it is scoped to (null = global: root/body selector or @property). */
type Def = { value: string; file: string | null };
/** Custom property definitions in the default look. Element-scoped ones count only for reads in the same sheet. */
const definitionsOf = (sheets: Sheet[]): Map<string, Def[]> => {
  const defs = new Map<string, Def[]>();
  for (const { file, css } of sheets) {
    const add = (name: string, value: string, global: boolean) =>
      defs.set(name, [...(defs.get(name) ?? []), { value, file: global ? null : file }]);
    const ast = postcss.parse(stripCssComments(css));
    ast.walkAtRules('property', (rule) => {
      rule.walkDecls('initial-value', (decl) => add(rule.params.trim(), decl.value, true));
    });
    ast.walkDecls((decl) => {
      if (!decl.prop.startsWith('--')) return;
      const rule = decl.parent?.type === 'rule' ? (decl.parent as postcss.Rule) : null;
      if (rule && !appliesInDefault(rule.selector)) return;
      add(decl.prop, decl.value, !rule || isGlobal(rule.selector));
    });
  }
  return defs;
};

/** Undefined names a value ends in (empty = it resolves). `runtime`: names set inline by product code. */
const unresolved = (defs: Map<string, Def[]>, runtime: Set<string>) => {
  const memo = new Map<string, boolean>();
  const visible = (name: string, file: string) =>
    (defs.get(name) ?? []).filter((d) => d.file === null || d.file === file).map((d) => d.value);
  const defined = (name: string, file: string, stack: Set<string>): boolean => {
    if (runtime.has(name)) return true;
    const key = `${file}\u0000${name}`;
    if (memo.has(key)) return memo.get(key) as boolean;
    if (stack.has(name)) return false;
    const next = new Set([...stack, name]);
    const ok = visible(name, file).some((v) => missing(v, file, next).length === 0);
    if (!stack.size) memo.set(key, ok);
    return ok;
  };
  const missing = (value: string, file: string, stack: Set<string> = new Set()): string[] =>
    varCalls(value).flatMap(({ name, fallback }) => {
      if (defined(name, file, stack)) return [];
      if (fallback !== null) return missing(fallback, file, stack);
      // Defined only by values that end in host names: report those host names (the actionable root).
      const values = stack.has(name) ? [] : visible(name, file);
      if (!values.length) return [name];
      return values.flatMap((v) => missing(v, file, new Set([...stack, name])));
    });
  return missing;
};

/** Debt rows `<file> :: <--name>` with counts, for real properties in rules that apply in the default look. */
const debtOf = (sheets: Sheet[], defs: Map<string, Def[]>, runtime: Set<string>): Map<string, number> => {
  const missing = unresolved(defs, runtime);
  const rows = new Map<string, number>();
  for (const { file, css } of sheets) {
    postcss.parse(stripCssComments(css)).walkDecls((decl) => {
      if (decl.prop.startsWith('--')) return;
      const rule = decl.parent?.type === 'rule' ? (decl.parent as postcss.Rule) : null;
      if (!rule || !appliesInDefault(rule.selector)) return;
      for (const name of new Set(missing(decl.value, file))) {
        const key = `${file} :: ${name}`;
        rows.set(key, (rows.get(key) ?? 0) + 1);
      }
    });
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
        'src/a.scss :: --classic-only',
        'src/a.scss :: --host-a',
        'src/a.scss :: --host-d',
        'src/a.scss :: --host-only',
        'src/b.scss :: --local',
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

/** Host theme namespaces: product TS names them as colour keys and token props, never as definitions it owns. */
const HOST_NAME = /^--(?:fn-|button-|Paper-|[a-z]{1,2}\d|a2-\d)/;
/** Names product TypeScript sets at run time (inline style objects, setProperty), host theme names excluded. */
const runtimeNames = (): Set<string> => {
  const out = new Set<string>();
  for (const file of fs.readdirSync(path.join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' })) {
    if (!/\.tsx?$/.test(file) || /(^|\/)_|\.stories\.|\.story\.|\.spec\.|\.test\.|generated/.test(file)) continue;
    const text = fs.readFileSync(path.join(repoRoot, 'src', file), 'utf8');
    for (const m of text.matchAll(/(?:['"`](--[\w-]+)['"`]\s*[:\]]|setProperty\(\s*['"`](--[\w-]+))/g)) {
      const name = m[1] ?? m[2];
      if (!HOST_NAME.test(name)) out.add(name);
    }
  }
  return out;
};

let scan: { rows: Map<string, number>; sheets: number } | null = null;
const realScan = () => {
  if (scan) return scan;
  const tokens: Sheet = {
    file: 'src/vanguard-config/vanguard-tokens.generated.css',
    css: renderAll(readRegistry(repoRoot))['src/vanguard-config/vanguard-tokens.generated.css'] as string,
  };
  const sheets = [tokens, ...shippedSheets()];
  scan = { rows: debtOf(sheets, definitionsOf(sheets), runtimeNames()), sheets: sheets.length };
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
      const [file, name] = key.split(' :: ');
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
      `Static scan of ${sheets} stylesheets (generated tokens + every shipped SCSS under src). A row = a real property in a`,
      'rule that applies in the default look whose var() chain ends in a name nothing in Vanguard defines, with no',
      'fallback. Light and dark share the rows. Gate: src/vanguard-config/_hostless.spec.ts, debt list',
      'src/vanguard-config/hostless-debt.json (shrink-only).',
      '',
      `Totals: ${rows.size} (file, variable) rows, ${[...rows.values()].reduce((a, b) => a + b, 0)} reads, ${sorted.length} components, ${allNames.size} distinct variables.`,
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
