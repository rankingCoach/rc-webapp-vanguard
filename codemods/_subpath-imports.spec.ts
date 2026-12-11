import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createReport } from './lib/common.mjs';
import { buildExportMap, createTransform } from './subpath-imports/index.mjs';

const root = path.resolve(__dirname, '..');
const exportMap = buildExportMap(root);
const run = (input: string, options = {}) => {
  const report = createReport('subpath-imports');
  const output = createTransform(exportMap, options)('/x/file.tsx', input, report);
  return { output, report };
};

describe('subpath-imports: export map', () => {
  it('comes from src/index.ts + package.json exports, values and types alike', () => {
    expect(exportMap.map.get('Select')).toBe('Select');
    expect(exportMap.map.get('SelectProps')).toBe('Select');
    expect(exportMap.map.get('Text')).toBe('Text');
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    for (const sub of new Set(exportMap.map.values())) expect(pkg.exports[`./${sub}`], sub).toBeDefined();
  });

  it('knows root exports without a subpath (hooks, helpers)', () => {
    expect(exportMap.map.has('useFormConfig')).toBe(false);
    expect(exportMap.rootOnly.has('useFormConfig')).toBe(true);
  });
});

describe('subpath-imports: transform (input → output)', () => {
  const cases: [string, string, string][] = [
    [
      'splits a root import per subpath, keeping order of first appearance',
      `import { Select, Text, SelectProps } from 'vanguard';`,
      `import { Select, SelectProps } from '@rankingcoach/vanguard/Select';\nimport { Text } from '@rankingcoach/vanguard/Text';`,
    ],
    [
      'keeps `import type` declarations type-only',
      `import type { SelectProps, TextProps } from 'vanguard';`,
      `import type { SelectProps } from '@rankingcoach/vanguard/Select';\nimport type { TextProps } from '@rankingcoach/vanguard/Text';`,
    ],
    [
      'keeps inline `type` specifiers and aliases',
      `import { type SelectProps, Select as VSelect } from 'vanguard';`,
      `import { type SelectProps, Select as VSelect } from '@rankingcoach/vanguard/Select';`,
    ],
    [
      'handles @rankingcoach/vanguard and double quotes',
      `import { Text } from "@rankingcoach/vanguard";`,
      `import { Text } from "@rankingcoach/vanguard/Text";`,
    ],
    [
      'leaves names without a subpath on the root import',
      `import { Text, useFormConfig } from 'vanguard';`,
      `import { Text } from '@rankingcoach/vanguard/Text';\nimport { useFormConfig } from 'vanguard';`,
    ],
    [
      'keeps comments above the statement',
      `// header\nimport { Text } from 'vanguard';\nconst a = 1;`,
      `// header\nimport { Text } from '@rankingcoach/vanguard/Text';\nconst a = 1;`,
    ],
    [
      'leaves subpath imports alone',
      `import { Text } from '@rankingcoach/vanguard/Text';`,
      `import { Text } from '@rankingcoach/vanguard/Text';`,
    ],
  ];
  it.each(cases)('%s', (_, input, expected) => {
    expect(run(input).output).toBe(expected);
  });

  it('honours --to', () => {
    expect(run(`import { Text } from 'vanguard';`, { to: 'vanguard' }).output).toBe(
      `import { Text } from 'vanguard/Text';`,
    );
  });

  it('is idempotent', () => {
    const once = run(`import { Select, Text, useFormConfig } from 'vanguard';`).output;
    expect(run(once).output).toBe(once);
  });

  it('lists what it cannot rewrite and leaves it untouched', () => {
    const input = [
      `import * as V from 'vanguard';`,
      `import 'vanguard';`,
      `export { Text } from 'vanguard';`,
      `import { X } from 'vanguard/dist/types/core/X/X';`,
      `const m = import('vanguard');`,
      `import { useFormConfig } from 'vanguard';`,
    ].join('\n');
    const { output, report } = run(input);
    expect(output).toBe(input);
    expect(report.skipped.map((s: { reason: string }) => s.reason).sort()).toEqual([
      'deep-dist-import',
      'dynamic-import-of-root',
      'name-without-subpath',
      'namespace-import',
      're-export-from-root',
      'side-effect-import',
    ]);
  });

  it('counts statements and specifiers', () => {
    const { report } = run(
      `import { Select, Text, SelectProps } from 'vanguard';\nimport type { TextProps } from 'vanguard';`,
    );
    expect(report.counts).toEqual({
      'statements-rewritten': 2,
      'specifiers-moved': 4,
      'subpath-imports-emitted': 3,
      'type-only-statements': 1,
    });
  });
});
