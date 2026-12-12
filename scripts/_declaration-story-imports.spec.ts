import { readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import ts from 'typescript5';
import { expect, test } from 'vitest';

const root = resolve(__dirname, '..');
const storyPath = /(?:^|\/)stories(?:\/|$)|\.(?:story|stories)(?:\.[cm]?[jt]sx?)?$/;

const storyImports = (source: string) =>
  ts.preProcessFile(source, true, true).importedFiles
    .map(({ fileName }) => fileName)
    .filter((name) => storyPath.test(name));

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
    if (!name.startsWith('src/') || storyPath.test(name)) return [];
    return storyImports(readFileSync(file, 'utf8')).map((dependency) => `${name} -> ${dependency}`);
  });
  expect(findings).toEqual([]);
});
