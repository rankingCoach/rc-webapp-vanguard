import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
// @ts-expect-error plain ESM script, no declarations
import { commonSubpathPlan, exportStatements, rootIndexClashes, wordpressDrift } from './common-subpaths.mjs';
import counts from './entry-counts.json' with { type: 'json' };

/**
 * 5.0 export wiring for `common` (scripts/common-subpaths.mjs): one `./common/<Name>` subpath per component directory,
 * common/core name clashes subpath-only, the WordPress entry frozen at its 4.0 export statements, counts in one file.
 */
const root = path.resolve(__dirname, '..');
type Item = { name: string; subpath: string; entry: string; clashesWithCore: boolean };
const plan: Item[] = commonSubpathPlan(root);

describe('common subpaths', () => {
  test('one ./common/<Name> subpath per src/common component directory, counted in entry-counts.json', () => {
    expect(plan.length).toBe(counts.commonSubpaths);
    for (const { name, subpath, entry } of plan) {
      expect(subpath).toBe(`./common/${name}`);
      expect(fs.existsSync(path.join(root, entry)), entry).toBe(true);
    }
  });

  test('a common directory named like a core one is never re-exported from the root index', () => {
    expect(plan.filter((item) => item.clashesWithCore).map((item) => item.name)).toContain('PageSection');
    expect(rootIndexClashes(root)).toEqual([]);
  });

  test('the WordPress entry keeps exactly its 4.0 export statements', () => {
    expect(wordpressDrift(root)).toEqual({ added: [], removed: [] });
  });

  test('export statements are read without comments and with whitespace collapsed', () => {
    expect(exportStatements("// x\nexport {\n  A,\n  B } from './a';\n/* y */export * from './b';\nconst c = 1;")).toEqual([
      "export { A, B } from './a'",
      "export * from './b'",
    ]);
  });
});
