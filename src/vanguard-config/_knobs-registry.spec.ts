import fs from 'node:fs';
import path from 'node:path';
import { compileString } from 'sass';
import { describe, expect, test } from 'vitest';
import {
  BASELINE,
  knobValue,
  LAYERS,
  REGISTRY,
  readRegistry,
  renderAll,
  switchSelectors,
} from '../../scripts/generate-vanguard-config.mjs';
import { DESIGN_LANGUAGE_BODY_ATTRIBUTE } from '../helpers/is-design-language';
import { compileScssFile, stripCssComments } from './_spec-scss';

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
  designLanguage: unknown;
  dark?: string;
  default?: string;
  /** Why a knob sets nothing in any look: a consumer override hook only (review 4.5). */
  consumerOnly?: string;
  /** A role only overlay looks set (G19): unset in classic and the design language, anchored in the registry. */
  overlayOnly?: string;
  source: {
    file: string;
    match?: string;
    /** Exact element-local fallback when the classic override needs a portable CSS value. */
    classicFallback?: string;
    omitDefault?: boolean;
  };
};

const root = path.resolve(__dirname, '../..');
type Registry = {
  switch: {
    element: 'html' | 'body';
    attribute: string;
    presence: 'designLanguage' | 'default' | 'classic' | null;
    absent?: 'designLanguage' | 'default' | 'classic' | null;
  };
  namespaces: Record<string, { strict: boolean; named: boolean; lookTokens?: string } | string>;
  componentScoped: Record<string, { setBy: string } | string>;
  components: Record<string, { propsType: string; module: string }>;
  knobs: Knob[];
};
const registry = readRegistry(root) as Registry;
const namespaces = Object.entries(registry.namespaces).filter(
  (e): e is [string, { strict: boolean; named: boolean; lookTokens?: string }] => !e[0].startsWith('$'),
);
const namespaceOf = (name: string) => namespaces.find(([prefix]) => name.startsWith(prefix));
const knobs = registry.knobs;
/** `classic: "unset"`: a token the classic look never declares (the design language's role and ground tokens). */
const UNSET = 'unset';
const scoped = Object.entries(registry.componentScoped).filter(
  (e): e is [string, { setBy: string }] => !e[0].startsWith('$'),
);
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

/** The role token prefix, joined at run time so the fixtures below mention no registered-looking name. */
const ROLE = `--vgk-role${'-'}`;
/** A read of a role token: CSS function names are case-insensitive (`VAR(`), custom property names are not. */
const DL_READ = new RegExp(`[vV][aA][rR]\\(\\s*(${ROLE}[\\w-]+)`, 'g');
/** The role token names a stylesheet text reads; CSS comments are removed first, also inside var() (R1-15 F3). */
const dlReads = (text: string): string[] => [...stripCssComments(text).matchAll(DL_READ)].map((m) => m[1]);

describe('knob registry', () => {
  test('ids and CSS variables are unique', () => {
    const ids = knobs.map((k) => k.id);
    expect(new Set(ids).size).toBe(ids.length);
    const vars = knobs.filter((k) => k.var).map((k) => k.var);
    expect(new Set(vars).size).toBe(vars.length);
  });

  test('the pre-RC knob migration names match the public registry', () => {
    const guide = read('codemods/knob-id-migration.md');
    const rows = [...guide.matchAll(/^\| `([^`]+)` \| `([^`]+)` \| `([^`]+)` \| `([^`]+)` \|$/gm)];
    expect(rows).toHaveLength(64);
    expect(new Set(rows.map(([, oldId]) => oldId)).size).toBe(rows.length);
    const byId = new Map(knobs.map((knob) => [knob.id, knob.var]));
    const vars = new Set(byId.values());
    for (const [, oldId, id, oldVar, cssVar] of rows) {
      expect(byId.get(id), id).toBe(cssVar);
      expect(byId.has(oldId), oldId).toBe(false);
      expect(vars.has(oldVar), oldVar).toBe(false);
    }
  });

  test('the removed design-language tokens: table of 140 rows matches the registry and the baseline', () => {
    const rows = read('codemods/dl-token-migration.md')
      .split('\n')
      .map((line) =>
        line
          .split('|')
          .slice(1, -1)
          .map((c) => c.trim().replace(/^`|`$/g, '')),
      )
      .filter((cells) => cells.length === 4 && cells[0].startsWith(`--${'dl'}-`));
    expect(rows).toHaveLength(140);
    expect(new Set(rows.map(([oldVar]) => oldVar)).size).toBe(rows.length);
    const byId = new Map(knobs.map((knob) => [knob.id, knob.var]));
    const vars = new Set(byId.values());
    const baseline = JSON.parse(read('src/vanguard-config/knobs.baseline.json')) as { removed: Record<string, string> };
    for (const [oldVar, oldId, newVar, newId] of rows) {
      expect(vars.has(oldVar), oldVar).toBe(false);
      if (oldId !== 'no id') {
        expect(byId.has(oldId), oldId).toBe(false);
        expect(baseline.removed[oldId], oldId).toBeTruthy();
      }
      if (newVar.startsWith('--vgk-')) expect(byId.get(newId), newId).toBe(newVar);
    }
  });

  test.each(knobs.map((k) => [k.id, k] as const))('%s: complete (kind, classic, default, source)', (_id, k) => {
    expect(k.id).toMatch(/^[a-z][a-zA-Z0-9]*\.[a-z][a-zA-Z0-9]*$/);
    expect(['token', 'prop', 'behaviour']).toContain(k.kind);
    expect(k.classic, 'classic (the 4.x value, or unset)').not.toBeUndefined();
    expect(k.designLanguage, 'default (the default-skin value)').not.toBeUndefined();
    expect(k.classic).not.toBeNull();
    expect(k.designLanguage).not.toBeNull();
    expect(typeof k.designLanguage).toBe(typeof k.classic);
    expect(fs.existsSync(path.join(root, k.source.file)), k.source.file).toBe(true);
  });

  test.each(knobs.filter((k) => k.kind === 'token').map((k) => [k.id, k] as const))(
    '%s: token anchored in its source fallback, or its declaration when classic is unset',
    (_id, k) => {
      const ns = namespaceOf(k.var!);
      expect(ns, `${k.var} must start with one of ${namespaces.map(([p]) => p)}`).toBeDefined();
      // named namespaces (--vgk-) derive the name from the id; others keep their name; a look-token
      // namespace also fixes the id's prefix (`role.*`, `ground.*`)
      if (ns![1].named) expect(k.var).toBe(`--vgk-${kebab(k.id)}`);
      if (ns![1].named && ns![1].lookTokens) expect(k.id.startsWith(`${ns![1].lookTokens}.`), k.id).toBe(true);
      if (k.overlayOnly !== undefined) {
        // no Sass declaration: the registry overlay column is its only source
        expect(k.source.file).toBe(REGISTRY);
        expect([k.classic, k.designLanguage, typeof k.default]).toEqual([UNSET, UNSET, 'string']);
      } else if (k.classic === UNSET) {
        expect(ns![1].lookTokens, 'only look-token namespaces may be unset in classic').toBeTruthy();
        if (k.source.file === REGISTRY) expect(ns![1].lookTokens, `${k.var} is a look token`).toBeTruthy();
        else expect(read(k.source.file)).toContain(k.source.match ?? `${k.var}:`);
      } else {
        const { classicFallback } = k.source;
        if (classicFallback !== undefined) {
          expect(k.classic, 'the classic override must be portable CSS').toEqual(expect.any(String));
          expect(k.classic).not.toMatch(/\bvar\s*\(|#\{/i);
        }
        expect(read(k.source.file)).toContain(`var(${k.var}, ${classicFallback ?? k.classic})`);
      }
      if (k.designLanguage !== k.classic)
        expect(String(k.designLanguage), 'default must be plain CSS').not.toMatch(/#\{|\$/);
      if (k.cobrand) expect(['brand', 'shape']).toContain(k.cobrand);
    },
  );

  test.each(knobs.filter((k) => k.kind === 'prop').map((k) => [k.id, k] as const))(
    '%s: prop knob names a registered component and anchors the in-code default (= default column)',
    (_id, k) => {
      expect(registry.components[k.component!], k.component).toBeDefined();
      expect(k.source.match).toBeTruthy();
      expect(read(k.source.file)).toContain(k.source.match);
      expect(k.source.match).toContain(String(k.designLanguage));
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

  // Unset-classic tokens (role and ground) are the look's vocabulary: read by component DL branches as they are ported, and by
  // consumers through the same body attribute. Every other token must be read with its classic fallback.
  test('every token knob with a classic value is read somewhere (no dead knob)', () => {
    const all = sourceFiles('src').map(read).join('\n');
    const dead = knobs
      .filter((k) => k.kind === 'token' && k.classic !== UNSET && !all.includes(`var(${k.var},`))
      .map((k) => k.id);
    expect(dead).toEqual([]);
  });

  test('every var(--vgk-role-*) read in src is a registered knob with a default value, or component-scoped and set in src', () => {
    const registered = new Map(knobs.filter((k) => k.kind === 'token').map((k) => [k.var!, k]));
    const allowed = new Map(scoped);
    const problems: string[] = [];
    const used = new Set<string>();
    for (const file of sourceFiles('src')) {
      for (const name of dlReads(read(file))) {
        used.add(name);
        const knob = registered.get(name);
        if (knob) {
          if (knob.designLanguage === UNSET) problems.push(`${name} (${file}): registered without a default value`);
          continue;
        }
        const entry = allowed.get(name);
        if (!entry) problems.push(`${name} (${file}): neither a knob nor component-scoped`);
        else if (!entry.setBy.startsWith('src/') || !read(entry.setBy).includes(`${name}:`))
          problems.push(`${name} (${file}): component-scoped, but ${entry.setBy} (not in src or not setting it)`);
      }
    }
    expect(problems).toEqual([]);
    expect(used.size).toBeGreaterThan(0);
  });

  test('every component-scoped variable is set by its setBy file and read in src', () => {
    const all = sourceFiles('src').map(read).join('\n');
    const problems = scoped
      .filter(
        ([name, { setBy }]) =>
          !setBy.startsWith('src/') || !read(setBy).includes(`${name}:`) || !all.includes(`var(${name}`),
      )
      .map(([name, { setBy }]) => `${name} (${setBy})`);
    expect(problems).toEqual([]);
    expect(scoped.length).toBe(7);
  });

  test('the same holds on the compiled CSS of every stylesheet in src (Sass interpolation, comments) (R1-10 F6)', () => {
    const registered = new Map(knobs.filter((k) => k.kind === 'token').map((k) => [k.var!, k]));
    const allowed = new Set(scoped.map(([name]) => name));
    const entries = sourceFiles('src').filter((f) => f.endsWith('.scss') && !path.basename(f).startsWith('_'));
    const problems: string[] = [];
    const notCompiled: string[] = [];
    for (const file of entries) {
      let css: string;
      try {
        css = compileScssFile(file);
      } catch {
        notCompiled.push(file);
        continue;
      }
      for (const name of dlReads(css)) {
        const knob = registered.get(name);
        if (knob ? knob.designLanguage === UNSET : !allowed.has(name)) problems.push(`${name} (${file}, compiled)`);
      }
    }
    expect(problems).toEqual([]);
    expect(notCompiled).toEqual([]);
    expect(entries.length).toBeGreaterThan(300);
  });

  test('a quoted /* or */ in plain CSS opens no comment: the read between them is seen (R1-17 F5)', () => {
    expect(dlReads(`.a { content: '/*'; } .b { color: var(${ROLE}r1-a); } .c { content: "*/"; }`)).toEqual([
      `${ROLE}r1-a`,
    ]);
  });

  test('a comment inside var() hides no read (R1-15 F3)', () => {
    expect(dlReads(`.a { color: VAR(/* note */ ${ROLE}r1-a, red); top: var( /**/${ROLE}r1-b); }`)).toEqual([
      `${ROLE}r1-a`,
      `${ROLE}r1-b`,
    ]);
  });

  test('the role read pattern sees every spelling of var() (R1-12 F7)', () => {
    const sample = `.a { color: VAR(${ROLE}r1-a); top: Var( ${ROLE}r1-b); left: var(${ROLE}r1-c, 1px); }`;
    expect([...sample.matchAll(DL_READ)].map((m) => m[1])).toEqual([`${ROLE}r1-a`, `${ROLE}r1-b`, `${ROLE}r1-c`]);
  });

  test('component-scoped variables are not also knobs', () => {
    const vars = new Set(knobs.map((k) => k.var));
    expect(scoped.map(([name]) => name).filter((name) => vars.has(name))).toEqual([]);
  });

  test('the ground knobs equal the declarations of the `cloud-ground` mixin (src/styles/_design-language.scss)', () => {
    const css = compileString(
      '@import "design-language";\nbody[data-design-language] {\n  @include cloud-ground;\n}\n',
      { loadPaths: [path.join(root, 'src/styles')], logger: { warn: () => {} } },
    ).css;
    const declared = [...css.matchAll(/^\s*(--vgk-ground-[a-z0-9-]+):\s*([^;]+);/gm)].map(
      (m) => [m[1], m[2].trim()] as const,
    );
    const knobbed = knobs
      .filter((k) => k.var?.startsWith('--vgk-ground-') && k.source.file === 'src/styles/_design-language.scss')
      .map((k) => [k.var, knobValue(k)]);
    expect(knobbed).toEqual(declared);
    expect(knobbed.length).toBe(13);
  });

  test('the colour aliases of the role knobs read the host theme first (registry values)', () => {
    // The computed colour alias is invalid when the RGB token is absent, so the subsequent fallback can pair by scheme.
    const declarations = new Map(
      knobs.filter((k) => k.id.startsWith('role.') && k.overlayOnly === undefined).map((k) => [k.var, knobValue(k)]),
    );
    const resellerReads = [
      ['accent', '--p500-rgb', ['--vgk-role-accent-soft', '--vgk-role-sh-cta', '--vgk-role-ring']],
      ['warn', '--w500-rgb', ['--vgk-role-warn-soft']],
      ['ok', '--s500-rgb', ['--vgk-role-ok-soft']],
      ['neutral', '--n500-rgb', ['--vgk-role-neutral-soft']],
      ['err', '--e500-rgb', ['--vgk-role-err-soft']],
      [
        'shadow',
        '--fn-shadow-rgb',
        [
          '--vgk-role-sh-card',
          '--vgk-role-sh-ctl',
          '--vgk-role-sh-ctl-hov',
          '--vgk-role-sh-field',
          '--vgk-role-sh-pop',
        ],
      ],
    ] as const;
    for (const [prefix, theme, paintRoles] of resellerReads) {
      const alias = `${ROLE}${prefix}-theme-color`;
      expect(declarations.get(alias)).toBe(`rgb(var(${theme}))`);
      for (const name of paintRoles) {
        expect(declarations.get(name), name).toContain(`color-mix(in srgb, var(${alias}, var(`);
      }
    }
  });

  test('the switch is the design-language attribute of src/helpers/is-design-language.ts and _design-language.scss', () => {
    expect(registry.switch.attribute).toBe(DESIGN_LANGUAGE_BODY_ATTRIBUTE);
    const selector = switchSelectors(registry.switch, false).defaults;
    expect(read('src/styles/_design-language.scss')).toContain(`$design-language-selector: "${selector}";`);
  });

  test('portable classic restores do not emit an unchanged design-language fallback', () => {
    const source = knobs.find((knob) => knob.id === 'infoBox.minHeight')!;
    const restored = {
      ...source,
      classic: 'auto',
      designLanguage: '24px',
      source: { ...source.source, classicFallback: '24px', omitDefault: true },
    };
    const generated = (token: Knob) => {
      const files = renderAll({ ...registry, knobs: [token] });
      return [
        files['src/vanguard-config/vanguard-tokens.generated.css'],
        files['src/vanguard-config/vanguard-tokens.wordpress.generated.css'],
      ];
    };

    for (const css of generated(restored)) {
      expect(css).not.toContain(`${source.var}: 24px;`);
      expect(css).toContain(`${source.var}: 0px;`);
    }
    for (const css of generated({ ...restored, designLanguage: '32px' })) {
      expect(css).toContain(`${source.var}: 32px;`);
      expect(css).toContain(`${source.var}: 0px;`);
    }
    for (const css of generated({ ...restored, dark: '32px' })) {
      expect(css).toContain(`${source.var}: light-dark(24px, 32px);`);
    }
  });

  test('an unverified element fallback keeps the inherited declaration', () => {
    const source = knobs.find((knob) => knob.id === 'infoBox.minHeight')!;
    const token = {
      ...source,
      classic: 'auto',
      designLanguage: '24px',
      source: { ...source.source, classicFallback: '24px' },
    };
    const files = renderAll({ ...registry, knobs: [token] });
    for (const suffix of ['', '.wordpress']) {
      expect(files[`src/vanguard-config/vanguard-tokens${suffix}.generated.css`]).toContain(`${source.var}: 24px;`);
    }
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
      const css = stripCssComments(read(rel)).trim();
      expect(css.startsWith(LAYERS), rel).toBe(true);
      expect(css).not.toContain('!important');
    }
  });

  test('the switch is one generated constant that matches the registry', () => {
    expect(read('src/vanguard-config/knobs.generated.ts')).toContain(
      `export const VANGUARD_PRESET_SWITCH = { element: '${registry.switch.element}', attribute: '${registry.switch.attribute}', presence: ${registry.switch.presence === null ? 'null' : `'${registry.switch.presence}'`}, absent: ${registry.switch.absent ? `'${registry.switch.absent}'` : 'null'}, values: {`,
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

describe('switch selectors', () => {
  test('presence mode (the design language): body[data-design-language] turns the default look on, both bundles', () => {
    expect(switchSelectors(registry.switch, false)).toEqual({ scope: 'body', defaults: 'body[data-design-language]' });
    expect(switchSelectors(registry.switch, true)).toEqual({ scope: 'body', defaults: 'body[data-design-language]' });
    expect(switchSelectors({ ...registry.switch, presence: 'classic' }, false).defaults).toBe(
      'body:not([data-design-language])',
    );
  });

  test('value mode: library default unless classic; WordPress classic unless default', () => {
    const sw = { element: 'html', attribute: 'data-vg-preset', presence: null } as const;
    expect(switchSelectors(sw, false)).toEqual({
      scope: ':root',
      defaults: ':root',
      classicReset: ":root[data-vg-preset='classic']",
    });
    expect(switchSelectors(sw, true)).toEqual({
      scope: ':root',
      defaults: ":root[data-vg-preset='default']",
      classicReset: null,
    });
  });

  test('generated token CSS: the 99 role tokens (+ 4 overlay-only roles) and 13 ground knobs only under the switch, in the defaults layer, no preset layer', () => {
    for (const rel of [
      'src/vanguard-config/vanguard-tokens.generated.css',
      'src/vanguard-config/vanguard-tokens.wordpress.generated.css',
    ]) {
      const css = read(rel);
      expect(css).toContain('@layer vanguard.defaults {\n  body[data-design-language] {\n    --vgk-role-accent: ');
      // distinct names: a channel pair also declares its dark triplet in a scheme-scoped rule
      expect(new Set(css.match(/^ {4}--vgk-role-[\w-]+/gm)).size).toBe(103);
      expect(new Set(css.match(/^ {4}--vgk-ground-[\w-]+/gm)).size).toBe(13);
      expect(css).not.toContain('vanguard.preset {');
    }
  });
});

describe('consumer-only knobs (review 4.5): marked, and the marker stays true', () => {
  const MARKED = ['field.hoverBorderColor', 'field.disabledBorderColor', 'field.smallHeight', 'field.focusRingColor'];
  const all = (readRegistry(root) as unknown as { knobs: Knob[] }).knobs;
  test('the review 4.5 rows carry a consumerOnly reason (a sentence)', () => {
    for (const id of MARKED) expect(all.find((k) => k.id === id)?.consumerOnly, id).toMatch(/^\S.{19,}$/);
  });
  test('a consumerOnly row sets nothing in any look: default = classic, no dark, no overlay value', () => {
    const stale = all
      .filter((k) => k.consumerOnly !== undefined)
      .filter(
        (k) =>
          JSON.stringify(k.designLanguage) !== JSON.stringify(k.classic) ||
          k.dark !== undefined ||
          k.default !== undefined,
      )
      .map((k) => k.id);
    expect(stale).toEqual([]);
  });
});
