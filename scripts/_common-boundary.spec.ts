import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
// @ts-expect-error plain ESM script, no declarations
import { DEFAULT_PATHS, pathsOf, scanCommon } from './common-boundary.mjs';

/**
 * The `common` boundary (5.0, D3): Vanguard `src/common/**` imports nothing from a store, the generated SDK or swagger
 * models, a router, moment or rc-webapp, directly or through a Vanguard module that hides such a read. Today's
 * violations are the baseline (scripts/common-boundary-baseline.json): a new one fails, and a baseline entry that no
 * longer violates fails too, so the baseline only shrinks. Remove the line in the commit that fixes it.
 */
const root = path.resolve(__dirname, '..');
const baselineFile = path.join(__dirname, 'common-boundary-baseline.json');

const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-common-boundary-'));
const write = (rel: string, content: string) => {
  const file = path.join(fixtureRoot, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
};
afterAll(() => fs.rmSync(fixtureRoot, { recursive: true, force: true }));

describe('common boundary scanner', () => {
  write('src/helpers/clean.ts', "export const clean = 1;\n");
  write('src/helpers/hidden.ts', "import { useSelector } from 'react-redux';\nexport const hidden = useSelector;\n");
  write('src/custom-hooks/deep.ts', "import { hidden } from '@helpers/hidden';\nexport const deep = hidden;\n");
  write('src/stores/window.store.ts', 'export const rcWindow = {};\n');
  write(
    'src/common/Bad/Bad.tsx',
    [
      "import { connect } from 'react-redux';",
      "import { createSlice } from '@reduxjs/toolkit';",
      "import moment from 'moment/moment';",
      "import { Link } from '@tanstack/react-router';",
      "import type { Review } from '@models/swagger/App/Review';",
      "import { reputationStore } from '@stores/swagger/client/ReputationStore';",
      "import { rcWindow } from '../../stores/window.store';",
      "import { useAppDispatch } from '@custom-hooks/use-app-dispatch';",
      "import { MainRootState } from '@src/app/main.store';",
      "import { deep } from '@custom-hooks/deep';",
      "import { clean } from '@helpers/clean';",
      "const lazy = () => import('react-router-dom');",
      'export const Bad = () => useDispatch();',
    ].join('\n'),
  );
  write('src/common/Good/Good.tsx', "import { clean } from '@helpers/clean';\nexport const Good = () => clean;\n");

  const found: string[] = scanCommon(fixtureRoot);

  test.each([
    'src/common/Bad/Bad.tsx -> react-redux',
    'src/common/Bad/Bad.tsx -> @reduxjs/toolkit',
    'src/common/Bad/Bad.tsx -> moment/moment',
    'src/common/Bad/Bad.tsx -> @tanstack/react-router',
    'src/common/Bad/Bad.tsx -> @models/swagger/App/Review',
    'src/common/Bad/Bad.tsx -> @stores/swagger/client/ReputationStore',
    'src/common/Bad/Bad.tsx -> ../../stores/window.store',
    'src/common/Bad/Bad.tsx -> @custom-hooks/use-app-dispatch',
    'src/common/Bad/Bad.tsx -> @src/app/main.store',
    'src/common/Bad/Bad.tsx -> react-router-dom',
    'src/common/Bad/Bad.tsx uses useDispatch',
    'src/common/Bad/Bad.tsx ~> react-redux via @custom-hooks/deep',
  ])('finds %s', (entry) => {
    expect(found).toContain(entry);
  });

  test('passes clean files and clean helpers', () => {
    expect(found.filter((entry) => entry.includes('Good'))).toEqual([]);
    expect(found.filter((entry) => entry.includes('@helpers/clean'))).toEqual([]);
  });
});

describe('common boundary scanner: dynamic and re-export forms (R1 finding 2)', () => {
  write('src/helpers/sdk-barrel.ts', "export { Account } from '@mgamadeus/sdk';\n");
  write('src/helpers/sdk-star.ts', "export * from '@models/swagger/App/Review';\n");
  write(
    'src/common/Holes/Holes.tsx',
    [
      "import { Account } from '@helpers/sdk-barrel';",
      "import { Review } from '@helpers/sdk-star';",
      "export * from 'react-redux';",
      'const loadStore = () => import(`@stores/redux-base.store`);',
      'const loadMoment = () => require(`moment`);',
      "const legacy = () => require('@reduxjs/toolkit');",
      'const byName = (name: string) => import(name);',
      'const byTemplate = (name: string) => import(`@stores/${name}`);',
      'const byRequire = (name: string) => require(name);',
      'export const Holes = { Account, Review, loadStore, loadMoment, legacy, byName, byTemplate, byRequire };',
    ].join('\n'),
  );
  write('src/common/Lazy/Lazy.tsx', "export const Lazy = () => import('./LazyPart');\n");
  write('src/common/Lazy/LazyPart.tsx', 'export const LazyPart = 1;\n');

  const found: string[] = scanCommon(fixtureRoot);

  test.each([
    'src/common/Holes/Holes.tsx ~> @mgamadeus/sdk via @helpers/sdk-barrel',
    'src/common/Holes/Holes.tsx ~> @models/swagger/App/Review via @helpers/sdk-star',
    'src/common/Holes/Holes.tsx -> react-redux',
    'src/common/Holes/Holes.tsx -> @stores/redux-base.store',
    'src/common/Holes/Holes.tsx -> moment',
    'src/common/Holes/Holes.tsx -> @reduxjs/toolkit',
    'src/common/Holes/Holes.tsx -> import(name)',
    'src/common/Holes/Holes.tsx -> import(`@stores/${name}`)',
    'src/common/Holes/Holes.tsx -> require(name)',
  ])('finds %s', (entry) => {
    expect(found).toContain(entry);
  });

  test('a literal lazy import of a clean file passes', () => {
    expect(found.filter((entry) => entry.includes('Lazy'))).toEqual([]);
  });
});

describe('common boundary scanner: parsed imports (R1 review 7 finding 1)', () => {
  write('src/helpers/deferred.ts', "const specifier = '@stores/redux-base.store';\nexport const load = () => import(specifier);\n");
  write(
    'src/common/Spaced/Spaced.tsx',
    [
      "import { load } from '@helpers/deferred';",
      "const loadStore = () => import ('@stores/redux-base.store');",
      "const loadRouter = () => import /* chunk */ (`react-router-dom`);",
      'export const Spaced = { load, loadStore, loadRouter };',
    ].join('\n'),
  );

  const found: string[] = scanCommon(fixtureRoot);

  test.each([
    'src/common/Spaced/Spaced.tsx -> @stores/redux-base.store',
    'src/common/Spaced/Spaced.tsx -> react-router-dom',
    'src/common/Spaced/Spaced.tsx ~> import(specifier) via @helpers/deferred',
  ])('finds %s', (entry) => {
    expect(found).toContain(entry);
  });
});

describe('common boundary scanner: resolution model (R1 review 8 finding 1)', () => {
  write('src/stores/redux-base.store.ts', 'export const baseStore = 1;\n');
  write('src/services/navigation.service.ts', 'export const navigationService = { go: () => {} };\n');
  write('src/helpers/store-barrel.ts', "export { baseStore } from '@redux-stores/redux-base.store';\n");
  write('src/helpers/navigation.ts', "export { navigationService } from '@services/navigation.service';\n");
  write(
    'src/common/Reexports/Reexports.tsx',
    [
      "import { baseStore } from '@helpers/store-barrel';",
      "import { navigationService } from '@helpers/navigation';",
      "import { gone } from '@helpers/does-not-exist';",
      'export const Reexports = { baseStore, navigationService, gone };',
    ].join('\n'),
  );
  write('src/common/Mts/loader.mts', "export const load = () => import('@stores/redux-base.store');\n");

  const found: string[] = scanCommon(fixtureRoot);

  test.each([
    'src/common/Reexports/Reexports.tsx ~> @redux-stores/redux-base.store via @helpers/store-barrel',
    'src/common/Reexports/Reexports.tsx ~> @services/navigation.service via @helpers/navigation',
    'src/common/Reexports/Reexports.tsx -> unresolved @helpers/does-not-exist',
    'src/common/Mts/loader.mts -> @stores/redux-base.store',
  ])('finds %s', (entry) => {
    expect(found).toContain(entry);
  });
});

describe('src/common against the baseline', () => {
  const current: string[] = scanCommon(root);
  const baseline: string[] = JSON.parse(fs.readFileSync(baselineFile, 'utf8'));

  test('no new violation', () => {
    expect(current.filter((entry) => !baseline.includes(entry))).toEqual([]);
  });

  test('every baseline entry still violates (remove fixed ones)', () => {
    expect(baseline.filter((entry) => !current.includes(entry))).toEqual([]);
  });

  test('the fixture alias table is the tsconfig paths table', () => {
    expect(DEFAULT_PATHS).toEqual(pathsOf(root));
  });

  test('the baseline is sorted and has no duplicates', () => {
    expect(baseline).toEqual([...new Set(baseline)].sort());
  });
});
