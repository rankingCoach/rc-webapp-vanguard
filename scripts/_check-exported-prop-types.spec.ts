import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * Prop-type gate self-test (5.0 controlled-prop renames, watchdog 2026-12-11): a removed prop fails unless it is listed
 * in allow.removedProps; a listed prop that is not removed is a stale entry. Small fake baseline/head .d.ts, run through
 * the real script with PROP_TYPES_CONFIG / PROP_TYPES_BASELINE_ENTRY (no npm pack, no build).
 */
const script = path.join(__dirname, 'check-exported-prop-types.mjs');
let dir: string;
const dts = (props: string, fullType = false, name = 'Comp') =>
  `import type React from 'react';\nexport declare const ${name}: (props: ${fullType ? props : `{ ${props} }`}) => React.ReactElement;\n`;
type RemovedProps = Record<string, { prop: string; reason: string }[]>;
const run = (head: string, removedProps: RemovedProps, fullType = false, strictProps = false, name = 'Comp') =>
  runDeclarations(dts(head, fullType, name), removedProps, strictProps);

const runDeclarations = (head: string, removedProps: RemovedProps = {}, strictProps = true) => {
  fs.writeFileSync(path.join(dir, 'head.d.ts'), head);
  const config = {
    baseline: { package: 'x', version: '0', sha256: 'x' },
    allow: { removed: {}, wasAny: {}, removedProps },
    strictProps,
  };
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(config));
  const r = spawnSync('node', [script, path.join(dir, 'head.d.ts')], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PROP_TYPES_CONFIG: path.join(dir, 'config.json'),
      PROP_TYPES_BASELINE_ENTRY: path.join(dir, 'baseline.d.ts'),
    },
  });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-prop-types-'));
  fs.writeFileSync(path.join(dir, 'baseline.d.ts'), dts('a?: string; onClose?: () => void'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('check-exported-prop-types: removed props', () => {
  it('an unlisted removed optional prop fails (it is a consumer break: JSX rejects the old attribute)', () => {
    const r = run('a?: string; onOpenChange?: (open: boolean) => void', {});
    expect(r.code).toBe(1);
    expect(r.out).toContain('NARROWED Comp: onClose: removed');
  });

  it('a removed prop listed in allow.removedProps passes and is reported as allowed', () => {
    const r = run('a?: string; onOpenChange?: (open: boolean) => void', {
      Comp: [{ prop: 'onClose', reason: 'D8: renamed to onOpenChange' }],
    });
    expect(r.out).toContain('allowed  Comp.onClose: removed');
    expect(r.code).toBe(0);
  });

  it.each([
    "{ kind: 'a' } | { kind: 'b' }",
    "{ kind: 'a' } | { kind: 'b'; legacy?: string }",
  ])('reports an optional prop removed from one branch with head %s', (head) => {
    fs.writeFileSync(path.join(dir, 'baseline.d.ts'), dts("{ kind: 'a'; legacy?: string } | { kind: 'b' }", true));
    const r = run(head, {}, true);
    expect(r.code).toBe(1);
    expect(r.out).toContain('NARROWED Comp: legacy: removed');
  });

  it('accepts an allow-listed removal on a union branch while preserving both discriminants', () => {
    fs.writeFileSync(path.join(dir, 'baseline.d.ts'), dts("{ kind: 'b' } | { kind: 'a'; legacy?: string }", true));
    const r = run("{ kind: 'a' } | { kind: 'b' }", { Comp: [{ prop: 'legacy', reason: 'D8' }] }, true);
    expect(r.code).toBe(0);
    expect(r.out).toContain('allowed  Comp.legacy: removed');
  });

  it('a listed prop that is still there is a stale entry', () => {
    const r = run('a?: string; onClose?: () => void', { Comp: [{ prop: 'onClose', reason: 'D8' }] });
    expect(r.code).toBe(1);
    expect(r.out).toContain('Comp.onClose: stale allow-list entry (removed)');
  });

  it('an allowed removal does not hide another removal on the same component', () => {
    const r = run('onOpenChange?: (open: boolean) => void', { Comp: [{ prop: 'onClose', reason: 'D8' }] });
    expect(r.code).toBe(1);
    expect(r.out).toContain('NARROWED Comp: a: removed');
  });
});

it('checks lower-case components and widened props in strict mode', () => {
  fs.writeFileSync(path.join(dir, 'baseline.d.ts'), dts('legacy?: string; width?: number', false, 'widget'));
  const r = run('width?: number | string', {}, false, true, 'widget');
  expect(r.code).toBe(1);
  expect(r.out).toContain('widget: legacy: removed');
  expect(r.out).toContain('width: number | undefined -> string | number | undefined');
});

it('rejects a retyped prop confined to one branch of a union in strict mode', () => {
  fs.writeFileSync(
    path.join(dir, 'baseline.d.ts'),
    dts("{ kind: 'first'; width?: number } | { kind: 'second' }", true),
  );
  const r = run("{ kind: 'first'; width?: number | string } | { kind: 'second' }", {}, true, true);
  expect(r.code).toBe(1);
  expect(r.out).toContain('NARROWED Comp:');
});

describe('WordPress prop type fidelity', () => {
  it('rejects widening a generic array property to any[]', () => {
    fs.writeFileSync(path.join(dir, 'baseline.d.ts'), 'export interface FixtureProps<T extends string> { options?: T[] }');
    const r = runDeclarations('export interface FixtureProps<T extends string> { options?: any[] }');
    expect(r.code).toBe(1);
    expect(r.out).toContain('NARROWED FixtureProps: options:');
  });

  it('rejects moving a component prop to the wrong generic parameter', () => {
    const component = (item: string) =>
      "import type React from 'react'; export declare function Fixture<T, U>(props: { options?: " +
      item +
      "[]; selected?: U }): React.ReactElement;";
    fs.writeFileSync(path.join(dir, 'baseline.d.ts'), component('T'));
    const r = runDeclarations(component('U'));
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain('NARROWED Fixture: options:');
  });

  it('rejects changing the default generic argument', () => {
    fs.writeFileSync(path.join(dir, 'baseline.d.ts'), 'export type FixtureProps<T = string> = { options?: T[] };');
    const r = runDeclarations('export type FixtureProps<U = number> = { options?: U[] };');
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain('generic parameters');
  });

  it('rejects a changed private generic constraint even when props do not reference the parameter', () => {
    fs.writeFileSync(
      path.join(dir, 'baseline.d.ts'),
      'type Constraint = { id: string }; export type FixtureProps<T extends Constraint> = { label?: string };',
    );
    const r = runDeclarations(
      'type Constraint = { id: string | number }; export type FixtureProps<U extends Constraint> = { label?: string };',
    );
    expect(r.code).toBe(1);
    expect(r.out).toContain('generic parameters');
  });

  it('accepts a structurally equivalent private constraint and renamed type parameter', () => {
    fs.writeFileSync(
      path.join(dir, 'baseline.d.ts'),
      'type Constraint = { id: string }; export interface FixtureProps<T extends Constraint> { options?: T[] }',
    );
    const r = runDeclarations(
      'interface Equivalent { id: string }; export interface FixtureProps<U extends Equivalent> { options?: U[]; hint?: string }',
    );
    expect(r.code, r.out).toBe(0);
  });

  it.each([
    ['removed', 'export interface FixtureProps { label?: string }', '__@audit@42: removed'],
    ['retyped', 'export interface FixtureProps { label?: string; "__@audit@42"?: any }', '__@audit@42:'],
  ])('reports a %s literal string-keyed prop that resembles a compiler symbol', (_change, head, detail) => {
    fs.writeFileSync(path.join(dir, 'baseline.d.ts'), 'export interface FixtureProps { label?: string; "__@audit@42"?: string }');
    const r = runDeclarations(head);
    expect(r.code).toBe(1);
    expect(r.out).toContain('NARROWED FixtureProps: ' + detail);
  });

  it('ignores a real unique symbol key when it is removed', () => {
    fs.writeFileSync(
      path.join(dir, 'baseline.d.ts'),
      'declare const audit: unique symbol; export interface FixtureProps { label?: string; [audit]?: boolean }',
    );
    const r = runDeclarations('declare const audit: unique symbol; export interface FixtureProps { label?: string }');
    expect(r.code, r.out).toBe(0);
  });
});

describe('the real allow list (agentic-plans/mui-upgrade-gates/baseline/exported-prop-types.json)', () => {
  const real = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../agentic-plans/mui-upgrade-gates/baseline/exported-prop-types.json'), 'utf8'),
  );

  it('allows exactly two removed root exports: FormControl and VanguardStyle (D38: WordPress only)', () => {
    expect(Object.keys(real.allow.removed).sort()).toEqual(['FormControl', 'VanguardStyle']);
    expect(real.allow.removed.VanguardStyle).toMatch(/D38/);
    expect(real.allow.removed.VanguardStyle).toMatch(/WordPress/);
  });
});

describe('check-exported-prop-types: allow.renamedProps (exact required pair)', () => {
  type Renamed = Record<string, { from: string; to: string; reason: string }[]>;
  const runRenamed = (baseline: string, head: string, renamedProps: Renamed, removedProps: RemovedProps) => {
    fs.writeFileSync(path.join(dir, 'baseline.d.ts'), dts(baseline));
    fs.writeFileSync(path.join(dir, 'head.d.ts'), dts(head));
    const config = { baseline: { package: 'x', version: '0', sha256: 'x' }, allow: { removed: {}, wasAny: {}, removedProps, renamedProps } };
    fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(config));
    const r = spawnSync('node', [script, path.join(dir, 'head.d.ts')], {
      encoding: 'utf8',
      env: { ...process.env, PROP_TYPES_CONFIG: path.join(dir, 'config.json'), PROP_TYPES_BASELINE_ENTRY: path.join(dir, 'baseline.d.ts') },
    });
    return { code: r.status, out: `${r.stdout}${r.stderr}` };
  };
  const removedIsOpen = { Comp: [{ prop: 'isOpen', reason: 'D8' }] };
  const rename = { Comp: [{ from: 'isOpen', to: 'open', reason: 'D8 (5.0): renamed to open' }] };

  it('without the pair, the replacement is a new required prop', () => {
    const r = runRenamed('isOpen: boolean; a?: string', 'open: boolean; a?: string', {}, removedIsOpen);
    expect(r.code).toBe(1);
    expect(r.out).toContain('NARROWED Comp: open: new required prop');
  });

  it('the exact pair with the same required type passes and is reported as allowed', () => {
    const r = runRenamed('isOpen: boolean; a?: string', 'open: boolean; a?: string', rename, removedIsOpen);
    expect(r.out).toContain('allowed  Comp.isOpen -> open: renamed (boolean)');
    expect(r.code, r.out).toBe(0);
  });

  it('a pair whose types differ fails', () => {
    const r = runRenamed('isOpen: boolean; a?: string', 'open: string; a?: string', rename, removedIsOpen);
    expect(r.code).toBe(1);
    expect(r.out).toContain('NARROWED Comp: open: renamed from isOpen with another type (boolean -> string)');
  });

  // Review 71b: `any` is mutually assignable with everything, so it needs the gate's TypeFlags.Any parity guard.
  it.each(['any', 'unknown', 'never'])('a pair from boolean to %s fails', (type) => {
    const r = runRenamed('isOpen: boolean; a?: string', `open: ${type}; a?: string`, rename, removedIsOpen);
    expect(r.code).toBe(1);
    expect(r.out).toContain(`NARROWED Comp: open: renamed from isOpen with another type (boolean -> ${type})`);
  });

  it('a pair that changes required to optional fails', () => {
    const r = runRenamed('isOpen: boolean; a?: string', 'open?: boolean; a?: string', rename, removedIsOpen);
    expect(r.code).toBe(1);
    expect(r.out).toContain('Comp.isOpen -> open: stale allow-list entry (renamed)');
  });

  it('a pair the comparison does not produce is stale', () => {
    const r = runRenamed('isOpen: boolean; a?: string', 'isOpen: boolean; a?: string', rename, {});
    expect(r.code).toBe(1);
    expect(r.out).toContain('Comp.isOpen -> open: stale allow-list entry (renamed)');
  });

  it('the other residual props are still checked', () => {
    const r = runRenamed('isOpen: boolean; a?: string', 'open: boolean; a?: number', rename, removedIsOpen);
    expect(r.code).toBe(1);
  });
});

describe('the real renamedProps list', () => {
  const real = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../agentic-plans/mui-upgrade-gates/baseline/exported-prop-types.json'), 'utf8'),
  );
  it('holds exactly Collapse and DropdownMenu isOpen -> open (D8)', () => {
    const pairs = Object.entries(real.allow.renamedProps ?? {}).flatMap(([n, es]) =>
      (es as { from: string; to: string }[]).map((e) => `${n}.${e.from}->${e.to}`),
    );
    expect(pairs.sort()).toEqual(['Collapse.isOpen->open', 'DropdownMenu.isOpen->open']);
  });
});
