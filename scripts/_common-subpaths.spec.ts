import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
// @ts-expect-error plain ESM script, no declarations
import { commonSubpathPlan, exportStatements, rootIndexClashes, wordpressDrift } from './common-subpaths.mjs';
// @ts-expect-error plain ESM script, no declarations
import { subpathPlan } from '../codemods/lib/subpath-plan.mjs';
import counts from './entry-counts.json' with { type: 'json' };

/**
 * 5.0 export wiring for `common` (scripts/common-subpaths.mjs): one `./common/<Name>` subpath per component directory,
 * common/core name clashes subpath-only, the WordPress entry frozen at its 4.0 export statements, counts in one file.
 */
const root = path.resolve(__dirname, '..');
type Item = { name: string; subpath: string; entries: string[]; scss: string | null; clashesWithCore: boolean };
const plan: Item[] = commonSubpathPlan(root);

describe('common subpaths', () => {
  test('one ./common/<Name> subpath per src/common component directory, counted in entry-counts.json', () => {
    expect(plan.length).toBe(counts.commonSubpaths);
    for (const { name, subpath, entries, scss } of plan) {
      expect(subpath).toBe(scss ? `./common/${name}/${path.basename(scss)}` : `./common/${name}`);
      for (const file of [...entries, ...(scss ? [scss] : [])]) expect(fs.existsSync(path.join(root, file)), file).toBe(true);
    }
  });

  test('every src/common directory gets a subpath: component, multi-module folder or scss-only', () => {
    const dirs = fs.readdirSync(path.join(root, 'src/common'), { withFileTypes: true }).filter((d) => d.isDirectory());
    expect(plan.map((item) => item.name)).toEqual(dirs.map((d) => d.name).sort((a, b) => a.localeCompare(b)));
    const byName = Object.fromEntries(plan.map((item) => [item.name, item]));
    expect(byName.FileDrop.entries).toContain('src/common/FileDrop/use-file-drop-zone.ts');
    expect(byName['upselling-triggers'].entries).toContain('src/common/upselling-triggers/AdsUpsell/AdsUpsell.tsx');
    expect(byName.LiteralModalHeader).toMatchObject({ entries: [], scss: 'src/common/LiteralModalHeader/LiteralModalHeader.module.scss' });
    expect(plan.flatMap((item) => item.entries).filter((file) => /(^|\/)_|\.(spec|stories)\./.test(file))).toEqual([]);
  });

  test('the root index exports the environment and the ambient-activity singletons (one module instance)', () => {
    const index = fs.readFileSync(path.join(root, 'src/index.ts'), 'utf8');
    for (const name of [
      'VanguardEnvironmentProvider',
      'useVanguardEnvironment',
      'useIsVanguardEnvironmentProvided',
      'useIsFeatureEnabled',
      'DEFAULT_VANGUARD_ENVIRONMENT',
      'installAmbientActivity',
      'isAmbientActive',
      'subscribeAmbientActivity',
      'onAmbientActive',
      'reportAmbientRunningTurn',
      'isAmbientScrolling',
      'AMBIENT_IDLE_AFTER_MS',
      'AMBIENT_SCROLL_SETTLE_MS',
      'useAmbientActive',
      'useReportAmbientRunningTurn',
    ]) {
      expect(index, name).toMatch(new RegExp(`\\b${name}\\b`));
    }
  });

  test('a common directory named like a core one is never re-exported from the root index', () => {
    expect(plan.filter((item) => item.clashesWithCore).map((item) => item.name)).toContain('PageSection');
    expect(rootIndexClashes(root)).toEqual([]);
  });

  test('the logo editor common subpath includes the editor and its modal', () => {
    const logo = plan.find((item) => item.name === 'BusinessLogoSquareEditor');
    expect(logo?.entries).toEqual([
      'src/common/BusinessLogoSquareEditor/BusinessLogoSquareEditor.tsx',
      'src/common/BusinessLogoSquareEditor/BusinessLogoSquareEditorModal.tsx',
    ]);
  });

  test('the hooks subpath exports the currency formatter', () => {
    const rootPlan: { name: string; values: string[] }[] = subpathPlan(root);
    expect(rootPlan.find((entry) => entry.name === 'hooks')?.values).toContain('useFormatNumberWithCurrency');
  });

  test('the legacy Select change type is public only through WordPress', () => {
    for (const file of ['src/index.ts', 'src/core/Select/index.ts']) {
      const statements = exportStatements(fs.readFileSync(path.join(root, file), 'utf8')) as string[];
      expect(statements.filter((statement) => /\bSelectOnChange\b/.test(statement)), file).toEqual([]);
    }

    const wordpress = exportStatements(fs.readFileSync(path.join(root, 'src/index-wordpress.ts'), 'utf8')) as string[];
    expect(wordpress.join(' ')).toMatch(/\bSelectOnChange\b/);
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
