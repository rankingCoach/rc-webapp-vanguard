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
const run = (
  head: string,
  removedProps: Record<string, { prop: string; reason: string }[]>,
  fullType = false,
  strictProps = false,
  name = 'Comp',
) => {
  fs.writeFileSync(path.join(dir, 'head.d.ts'), dts(head, fullType, name));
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
