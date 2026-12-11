import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { BASELINE, LAYERS, readRegistry, renderAll, switchSelectors } from '../../scripts/generate-vanguard-config.mjs';

/**
 * .vanguard knob registry gates (5.0, G3-CONFIG-ENGINE). Nothing visual or behavioural may change without a knob:
 * every knob has a classic (4.x) and a default value and is anchored in its source; every --vgk-* the code reads is
 * registered; no knob is dead; generated files are current; knobs are never removed silently.
 */
type Knob = {
  id: string;
  kind: 'token' | 'prop' | 'behaviour';
  var?: string;
  cobrand?: 'brand' | 'shape';
  component?: string;
  prop?: string;
  classic: unknown;
  default: unknown;
  source: { file: string; match?: string };
};

const root = path.resolve(__dirname, '../..');
type Registry = {
  switch: { element: 'html' | 'body'; attribute: string; presence: 'default' | 'classic' | null };
  namespaces: Record<string, { strict: boolean; named: boolean } | string>;
  components: Record<string, { propsType: string; module: string }>;
  knobs: Knob[];
};
const registry = readRegistry(root) as Registry;
const namespaces = Object.entries(registry.namespaces).filter(
  (e): e is [string, { strict: boolean; named: boolean }] => !e[0].startsWith('$'),
);
const namespaceOf = (name: string) => namespaces.find(([prefix]) => name.startsWith(prefix));
const knobs = registry.knobs;
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');
const kebab = (s: string) => s.replace(/\./g, '-').replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const GENERATED =
  /(knobs\.generated\.ts|vanguard-tokens(\.wordpress)?\.generated\.css|knobs\.registry\.json|_knobs-registry\.spec\.ts)$/;

const sourceFiles = (dir: string): string[] =>
  fs
    .readdirSync(path.join(root, dir), { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.(s?css|tsx?)$/.test(f))
    .map((f) => path.join(dir, f))
    .filter((f) => !GENERATED.test(f));

describe('knob registry', () => {
  test('ids and CSS variables are unique', () => {
    const ids = knobs.map((k) => k.id);
    expect(new Set(ids).size).toBe(ids.length);
    const vars = knobs.filter((k) => k.var).map((k) => k.var);
    expect(new Set(vars).size).toBe(vars.length);
  });

  test.each(knobs.map((k) => [k.id, k] as const))('%s: complete (kind, classic, default, source)', (_id, k) => {
    expect(k.id).toMatch(/^[a-z][a-zA-Z]*\.[a-z][a-zA-Z]*$/);
    expect(['token', 'prop', 'behaviour']).toContain(k.kind);
    expect(k.classic, 'classic (the 4.x value)').not.toBeUndefined();
    expect(k.default, 'default (the default-skin value)').not.toBeUndefined();
    expect(k.classic).not.toBeNull();
    expect(k.default).not.toBeNull();
    expect(typeof k.default).toBe(typeof k.classic);
    expect(fs.existsSync(path.join(root, k.source.file)), k.source.file).toBe(true);
  });

  test.each(knobs.filter((k) => k.kind === 'token').map((k) => [k.id, k] as const))(
    '%s: token reads var(<knob>, <classic>) in its source, in a registered namespace',
    (_id, k) => {
      const ns = namespaceOf(k.var!);
      expect(ns, `${k.var} must start with one of ${namespaces.map(([p]) => p)}`).toBeDefined();
      // named namespaces (--vgk-) derive the name from the id; others (--dl-) keep the existing name
      if (ns![1].named) expect(k.var).toBe(`${ns![0]}${kebab(k.id)}`);
      expect(read(k.source.file)).toContain(`var(${k.var}, ${k.classic})`);
      if (k.default !== k.classic) expect(String(k.default), 'default must be plain CSS').not.toMatch(/#\{|\$/);
      if (k.cobrand) expect(['brand', 'shape']).toContain(k.cobrand);
    },
  );

  test.each(knobs.filter((k) => k.kind === 'prop').map((k) => [k.id, k] as const))(
    '%s: prop knob names a registered component and anchors the in-code default (= default column)',
    (_id, k) => {
      expect(registry.components[k.component!], k.component).toBeDefined();
      expect(k.source.match).toBeTruthy();
      expect(read(k.source.file)).toContain(k.source.match);
      expect(k.source.match).toContain(String(k.default));
    },
  );

  test.each(knobs.filter((k) => k.kind === 'behaviour').map((k) => [k.id, k] as const))(
    '%s: behaviour knob is read where its source says',
    (_id, k) => {
      expect(read(k.source.file)).toContain(k.source.match ?? `useVanguardBehaviour('${k.id}')`);
      expect(k.source.match).toContain(`'${k.id}'`);
    },
  );

  test('every mention of a strict namespace (--vgk-*) in src is a registered token knob', () => {
    const registered = new Set(knobs.map((k) => k.var).filter(Boolean));
    const unregistered: string[] = [];
    for (const [prefix] of namespaces.filter(([, ns]) => ns.strict)) {
      const pattern = new RegExp(`${prefix.replace(/-/g, '\\-')}[a-z0-9-]+`, 'g');
      for (const file of sourceFiles('src')) {
        for (const [name] of read(file).matchAll(pattern)) {
          if (!registered.has(name)) unregistered.push(`${name} (${file})`);
        }
      }
    }
    expect(unregistered).toEqual([]);
  });

  test('every token knob is read somewhere (no dead knob)', () => {
    const all = sourceFiles('src').map(read).join('\n');
    const dead = knobs.filter((k) => k.kind === 'token' && !all.includes(`var(${k.var},`)).map((k) => k.id);
    expect(dead).toEqual([]);
  });

  test('generated files are current (node scripts/generate-vanguard-config.mjs)', () => {
    for (const [rel, content] of Object.entries(renderAll(registry) as Record<string, string>)) {
      expect(read(rel), rel).toBe(content);
    }
  });

  test('generated CSS: layer order statement before any layer block, no !important', () => {
    for (const rel of [
      'src/vanguard-config/vanguard-tokens.generated.css',
      'src/vanguard-config/vanguard-tokens.wordpress.generated.css',
    ]) {
      const css = read(rel)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .trim();
      expect(css.startsWith(LAYERS), rel).toBe(true);
      expect(css).not.toContain('!important');
    }
  });

  test('the switch is one generated constant that matches the registry', () => {
    expect(read('src/vanguard-config/knobs.generated.ts')).toContain(
      `export const VANGUARD_PRESET_SWITCH = { element: '${registry.switch.element}', attribute: '${registry.switch.attribute}', presence: ${registry.switch.presence === null ? 'null' : `'${registry.switch.presence}'`} } as const;`,
    );
  });

  test('knob-removal baseline: no shipped id disappears; every id is in the baseline', () => {
    const baseline = JSON.parse(read(BASELINE)) as { ids: string[]; removed: Record<string, string> };
    const ids = new Set(knobs.map((k) => k.id));
    const missing = baseline.ids.filter((id) => !ids.has(id) && !baseline.removed[id]);
    expect(missing, 'removed knobs need an owner decision in knobs.baseline.json `removed`').toEqual([]);
    const unlisted = [...ids].filter((id) => !baseline.ids.includes(id));
    expect(unlisted, 'run node scripts/generate-vanguard-config.mjs --baseline').toEqual([]);
  });
});

/** The engine must take the team's switch and token names (D9) without code changes: registry edits only. */
describe('generator, driven by the design-language switch and --dl-* tokens', () => {
  const withDl = (): Registry => ({
    ...structuredClone(registry),
    switch: { element: 'body', attribute: 'data-design-language', presence: 'default' },
    knobs: [
      ...structuredClone(registry.knobs),
      {
        id: 'button.controlRadius',
        kind: 'token',
        var: '--dl-ctl-radius',
        classic: 'var(--buttons-border-radius, #{$x0_5})',
        default: 'var(--buttons-border-radius, 999px)',
        source: { file: 'src/core/Button/Button.module.scss' },
      },
    ],
  });

  test('selectors: body[data-design-language] turns the default look on, in both bundles', () => {
    const sw = withDl().switch;
    expect(switchSelectors(sw, false)).toEqual({ scope: 'body', defaults: 'body[data-design-language]' });
    expect(switchSelectors(sw, true)).toEqual({ scope: 'body', defaults: 'body[data-design-language]' });
    expect(switchSelectors({ ...sw, presence: 'classic' }, false).defaults).toBe('body:not([data-design-language])');
  });

  test('a --dl-* token knob keeps its name and is declared only under the switch, in the defaults layer', () => {
    const out = renderAll(withDl()) as Record<string, string>;
    for (const rel of [
      'src/vanguard-config/vanguard-tokens.generated.css',
      'src/vanguard-config/vanguard-tokens.wordpress.generated.css',
    ]) {
      const css = out[rel];
      expect(css).toContain(
        '@layer vanguard.defaults {\n  body[data-design-language] {\n    --dl-ctl-radius: var(--buttons-border-radius, 999px);',
      );
      expect(css).not.toContain('vanguard.preset {');
    }
    expect(out['src/vanguard-config/knobs.generated.ts']).toContain(
      "element: 'body', attribute: 'data-design-language', presence: 'default'",
    );
    expect(out['src/vanguard-config/knobs.generated.ts']).toContain("'button.controlRadius': '--dl-ctl-radius'");
  });

  test('value mode (today): library default unless classic; WordPress classic unless default', () => {
    expect(switchSelectors(registry.switch, false)).toEqual({
      scope: ':root',
      defaults: ':root',
      classicReset: ":root[data-vg-preset='classic']",
    });
    expect(switchSelectors(registry.switch, true)).toEqual({
      scope: ':root',
      defaults: ":root[data-vg-preset='default']",
      classicReset: null,
    });
  });
});
