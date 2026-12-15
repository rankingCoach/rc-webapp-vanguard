import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import {
  buildGraph,
  countByRule,
  manifestProblems,
  parseImports,
  readManifest,
  scanTiers,
  tieredFolders,
} from '../agentic-plans/base-library/tools/tier-boundary.mjs';

/**
 * Tier boundary gate (base-library plan 05 §2, BL-G4), in report mode for M0. The spec fails only when the manifest
 * (src/tiers.json) is incomplete or names something that does not exist, or when agentic-plans/base-library/baseline/tier-boundary.json
 * is not exactly what the script produces today (regenerate it with
 * `node agentic-plans/base-library/tools/tier-boundary.mjs --out agentic-plans/base-library/baseline/tier-boundary.json` in the commit that changes the code).
 * The violations themselves do not fail it yet: from M3, `node agentic-plans/base-library/tools/tier-boundary.mjs --check` fails on any entry
 * that is not in the baseline.
 */
const root = path.resolve(__dirname, '..');
const script = path.join(__dirname, '../agentic-plans/base-library/tools/tier-boundary.mjs');
const baselineFile = path.join(__dirname, '../agentic-plans/base-library/baseline/tier-boundary.json');

const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-tier-boundary-'));
const write = (rel: string, content: string) => {
  const file = path.join(fixtureRoot, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
};
afterAll(() => fs.rmSync(fixtureRoot, { recursive: true, force: true }));

const manifest = {
  version: 1,
  folders: {
    'primitives/core': { tier: 'engine' },
    'core/Btn': { tier: 'primitives' },
    'core/Dyn': { tier: 'primitives' },
    'core/Comp': { tier: 'core' },
    'core/Infra': { tier: 'core', infrastructure: true },
    'core/Rte': { tier: 'core', integration: ['lexical'] },
    'common/Block': { tier: 'common' },
  },
  shared: {
    'helpers/pure.ts': 'pure',
    'helpers/up.ts': 'pure',
    'services/host.service.ts': 'host',
  },
};

write('src/tiers.json', JSON.stringify(manifest));
write(
  'src/index.ts',
  [
    "export * from './core/Btn/Btn';",
    "export * from './core/Dyn/Dyn';",
    "export * from './core/Rte/Rte';",
    "export * from './primitives/core/engine';",
  ].join('\n'),
);
write('src/primitives/core/engine.ts', "import { Btn } from '../../core/Btn/Btn';\nexport const engine = Btn;\n");
write(
  'src/core/Btn/Btn.tsx',
  [
    "import React from 'react';",
    "import { useSpring } from 'react-spring';",
    "import type { Dict } from 'lodash';",
    "import { Comp } from '@vanguard/Comp/Comp';",
    "import { Infra } from '@vanguard/Infra/Infra';",
    "import { pure } from '@helpers/pure';",
    "import { up } from '@helpers/up';",
    "import { host } from '@services/host.service';",
    'export const Btn = { React, useSpring, Comp, Infra, pure, up, host } as unknown as Dict<unknown>;',
  ].join('\n'),
);
write('src/core/Dyn/Dyn.tsx', 'export const Dyn = (name: string) => import(name);\n');
write(
  'src/core/Comp/Comp.tsx',
  [
    "import { format } from 'date-fns';",
    "import { Block } from '@common/Block/Block';",
    'export const Comp = { format, Block };',
  ].join('\n'),
);
write('src/core/Infra/Infra.tsx', 'export const Infra = 1;\n');
write(
  'src/core/Rte/Rte.tsx',
  [
    "import { createEditor } from 'lexical';",
    "import { timings } from '../../test-utils/timings';",
    'export const Rte = { createEditor, timings };',
  ].join('\n'),
);
write(
  'src/common/Block/Block.tsx',
  [
    "import { Comp } from '@vanguard/Comp/Comp';",
    "import { host } from '@services/host.service';",
    "import { Plus } from 'lucide-react';",
    'export const Block = { Comp, host, Plus };',
  ].join('\n'),
);
write('src/helpers/pure.ts', "import { Subject } from 'rxjs';\nexport const pure = new Subject();\n");
write('src/helpers/up.ts', "import { Comp } from '@vanguard/Comp/Comp';\nexport const up = Comp;\n");
write('src/services/host.service.ts', 'export const host = (globalThis as { rc?: unknown }).rc;\n');
write('src/test-utils/timings.ts', 'export const timings = 0;\n');
// a story that imports anything: not reachable from an entry, so not production
write('src/core/Btn/Btn.stories.tsx', "import { Block } from '@common/Block/Block';\nexport default Block;\n");

describe('tier boundary scanner', () => {
  const found: string[] = scanTiers(fixtureRoot);

  test.each([
    'engine-up src/primitives/core/engine.ts -> src/core/Btn/Btn.tsx',
    'primitives-up src/core/Btn/Btn.tsx -> src/core/Comp/Comp.tsx',
    'core-up src/core/Comp/Comp.tsx -> src/common/Block/Block.tsx',
    'below-common core/Comp -> common/Block',
    'cycle common/Block <-> core/Comp (src/common/Block/Block.tsx / src/core/Comp/Comp.tsx)',
    'third-party core/Btn (primitives): react-spring',
    'third-party core/Btn (primitives): lodash (type)',
    'third-party core/Btn (primitives): rxjs via src/helpers/pure.ts',
    'host src/core/Btn/Btn.tsx -> src/services/host.service.ts',
    'shared-up src/helpers/up.ts -> src/core/Comp/Comp.tsx',
    'outside src/core/Rte/Rte.tsx -> src/test-utils/timings.ts',
    'unresolved src/core/Dyn/Dyn.tsx -> import(name)',
  ])('finds %s', (entry) => {
    expect(found).toContain(entry);
  });

  test('passes what the tiers allow', () => {
    // infrastructure from a primitive, date-fns in core, the integration package, anything in common, stories
    expect(found.filter((entry) => entry.includes('Infra'))).toEqual([]);
    expect(found.filter((entry) => /: (react|date-fns|lexical|lucide-react)( |$)/.test(entry))).toEqual([]);
    expect(found.filter((entry) => entry.startsWith('host src/common/'))).toEqual([]);
    expect(found.filter((entry) => entry.includes('stories'))).toEqual([]);
  });

  test('the counts add up', () => {
    const counts = countByRule(found);
    expect(Object.values(counts).reduce((sum: number, n) => sum + (n as number), 0)).toBe(found.length);
  });

  test('type-only imports are recognised', () => {
    const { imports } = parseImports(
      [
        "import type { A } from 'a';",
        "import { type B } from 'b';",
        "import { type C, D } from 'c';",
        "export type { E } from 'e';",
        "type F = import('f').F;",
        "import G from 'g';",
      ].join('\n'),
      'x.ts',
    );
    expect(Object.fromEntries(imports.map((i: { specifier: string; typeOnly: boolean }) => [i.specifier, i.typeOnly]))).toEqual({
      a: true,
      b: true,
      c: false,
      e: true,
      f: true,
      g: false,
    });
  });
});

describe('tier manifest problems', () => {
  test('a directory with no file in it is not a folder', () => {
    fs.mkdirSync(path.join(fixtureRoot, 'src/core/EmptyLeftover/nested'), { recursive: true });
    expect(tieredFolders(fixtureRoot)).not.toContain('core/EmptyLeftover');
  });

  test('the fixture manifest is complete', () => {
    expect(manifestProblems(fixtureRoot)).toEqual([]);
  });

  test('a missing entry, a stale entry, a missing class, a wrong tier and a pure file that reaches a host file', () => {
    const broken = structuredClone(manifest) as {
      folders: Record<string, { tier: string }>;
      shared: Record<string, string>;
    };
    delete broken.folders['core/Dyn'];
    broken.folders['core/Gone'] = { tier: 'core' };
    broken.folders['common/Block'] = { tier: 'base' };
    delete broken.shared['helpers/up.ts'];
    broken.shared['helpers/gone.ts'] = 'pure';
    // helpers/pure.ts stays `pure` but now imports the host service
    write('src/helpers/pure.ts', "import { host } from '@services/host.service';\nexport const pure = host;\n");
    try {
      expect(manifestProblems(fixtureRoot, broken)).toEqual([
        'no manifest entry: core/Dyn',
        'manifest names a missing folder: core/Gone',
        'no manifest class: helpers/up.ts',
        'manifest names a missing file: helpers/gone.ts',
        'unknown tier "base": common/Block',
        'pure file reaches a host file: helpers/pure.ts ~> services/host.service.ts',
      ]);
    } finally {
      write('src/helpers/pure.ts', "import { Subject } from 'rxjs';\nexport const pure = new Subject();\n");
    }
  });

  test('--check fails on an entry that is not in the baseline and passes on the full one', () => {
    const entries: string[] = scanTiers(fixtureRoot);
    const full = path.join(fixtureRoot, 'full.json');
    const short = path.join(fixtureRoot, 'short.json');
    fs.writeFileSync(full, JSON.stringify({ entries }));
    fs.writeFileSync(short, JSON.stringify({ entries: entries.slice(1) }));
    const run = (baseline: string) => {
      try {
        execFileSync(process.execPath, [script, '--root', fixtureRoot, '--check', baseline], { stdio: 'pipe' });
        return 0;
      } catch (error) {
        return (error as { status: number }).status;
      }
    };
    expect(run(full)).toBe(0);
    expect(run(short)).toBe(1);
  });
});

describe('src/tiers.json and the baseline', () => {
  const graph = buildGraph(root);
  const current: string[] = scanTiers(root, readManifest(root), graph);
  const baseline = JSON.parse(fs.readFileSync(baselineFile, 'utf8')) as { counts: Record<string, number>; entries: string[] };

  test('every folder under src/primitives, src/core and src/common has a tier, and every entry names a folder', () => {
    expect(manifestProblems(root, readManifest(root), graph)).toEqual([]);
    expect(Object.keys(readManifest(root).folders).sort()).toEqual(tieredFolders(root));
  });

  test('the baseline is exactly what the script reports today (regenerate it with --out)', () => {
    expect(current.filter((entry) => !baseline.entries.includes(entry))).toEqual([]);
    expect(baseline.entries.filter((entry) => !current.includes(entry))).toEqual([]);
    expect(baseline.counts).toEqual(countByRule(current));
  });

  test('the baseline is sorted and has no duplicates', () => {
    expect(baseline.entries).toEqual([...new Set(baseline.entries)].sort());
  });
});
