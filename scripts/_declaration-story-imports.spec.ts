import { readFileSync } from 'node:fs';
import { join, matchesGlob, relative, resolve } from 'node:path';
import ts from 'typescript5';
import { expect, test } from 'vitest';

const root = resolve(__dirname, '..');
const storyPath = /(?:^|\/)stories(?:\/|$)|\.(?:story|stories)(?:\.[cm]?[jt]sx?)?$/;
// what the package `files` filter leaves out (`!**/*.{spec,test,story,stories}.*`, `!**/_spec-*.*`, …): a declaration
// that imports such a module fails in the installed package (r1-review-24 F9)
const excludedGlobs: string[] = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  .files.filter((entry: string) => entry.startsWith('!'))
  .map((entry: string) => entry.slice(1));
const excludedFromPackage = (specifier: string) => {
  const path = specifier.replace(/^(?:\.\.?\/)+/, '');
  return [path, `${path}.d.ts`].some((candidate) => excludedGlobs.some((glob) => matchesGlob(candidate, glob)));
};

const storyImports = (source: string) =>
  ts.preProcessFile(source, true, true).importedFiles
    .map(({ fileName }) => fileName)
    .filter((name) => storyPath.test(name) || excludedFromPackage(name));

test('finds story dependencies in imports, re-exports, and import types', () => {
  expect(storyImports(`
    import type { Props } from './_Panel.stories';
    export { mock } from '@vanguard/Table/stories/_Table.default';
    export type Result = import('./stories/_State.ts').State;
    const load = () => import('./Example.story.tsx');
    // export { hidden } from './_Comment.stories';
    const example = './_String.stories';
    import type { TableDataProps } from './Table';
  `)).toEqual([
    './_Panel.stories',
    '@vanguard/Table/stories/_Table.default',
    './stories/_State.ts',
    './Example.story.tsx',
  ]);
});

// r1-review-24 F9: any module the package `files` filter leaves out, not just stories
test('finds imports of test-only modules the package files filter excludes', () => {
  expect(storyImports(`
    export type Row = import('./_Table.spec').RowFixture;
    import { fixture } from '../_test/_spec-fixture';
    export { helper } from './_Grid.test.tsx';
    import type { Spec } from './spec-utils';
    import { special } from './specialist';
  `)).toEqual(['./_Table.spec', '../_test/_spec-fixture', './_Grid.test.tsx']);
});

test('library and declaration sources have no story-only imports', () => {
  const sources = new Set<string>();
  for (const config of ['tsconfig.lib.json', 'tsconfig.dts.json']) {
    const parsed = ts.getParsedCommandLineOfConfigFile(join(root, config), {}, {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
        throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
      },
    });
    if (!parsed) throw new Error(`Could not read ${config}`);
    for (const file of parsed.fileNames) sources.add(file);
  }

  const findings = [...sources].sort().flatMap((file) => {
    const name = relative(root, file).split('\\').join('/');
    if (!name.startsWith('src/') || storyPath.test(name) || excludedFromPackage(name)) return [];
    return storyImports(readFileSync(file, 'utf8')).map((dependency) => `${name} -> ${dependency}`);
  });
  expect(findings).toEqual([]);
});
