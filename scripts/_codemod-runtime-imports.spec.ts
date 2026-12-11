import fs from 'node:fs';
import { isBuiltin } from 'node:module';
import path from 'node:path';
import ts from 'typescript5';
import { expect, it } from 'vitest';

const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

function isPacked(file: string, patterns: string[]) {
  if (file.startsWith('../') || path.posix.isAbsolute(file)) return false;
  if (file === 'package.json') return true;
  let included = false;
  for (const entry of patterns) {
    const exclude = entry.startsWith('!');
    const pattern = (exclude ? entry.slice(1) : entry).replace(/^\.\//, '').replace(/\/$/, '');
    if (file.startsWith(`${pattern}/`) || path.posix.matchesGlob(file, pattern)) included = !exclude;
  }
  return included;
}

function importProblems(
  entries: string[],
  files: string[],
  dependencies: Record<string, string>,
  read: (file: string) => string | undefined,
) {
  const seen = new Set<string>();
  const problems: string[] = [];
  function visit(file: string, from?: string) {
    if (seen.has(file)) return;
    seen.add(file);
    if (!isPacked(file, files)) {
      problems.push(`${from ?? 'bin'}: ${file} is outside package.json files`);
      return;
    }
    const source = read(file);
    if (source === undefined) {
      problems.push(`${from ?? 'bin'}: ${file} does not exist`);
      return;
    }
    if (file.endsWith('.json')) return;
    // Include literal dynamic imports and require() as well as static ESM imports/re-exports.
    for (const { fileName: spec } of ts.preProcessFile(source, true, true).importedFiles) {
      if (isBuiltin(spec)) continue;
      if (spec.startsWith('./') || spec.startsWith('../')) {
        visit(path.posix.join(path.posix.dirname(file), spec), file);
        continue;
      }
      const name = spec.split('/').slice(0, spec.startsWith('@') ? 2 : 1).join('/');
      if (!Object.hasOwn(dependencies, name)) problems.push(`${file}: ${spec} requires a runtime dependency`);
    }
  }
  for (const entry of entries) visit(entry);
  return problems;
}

it('ships the codemod CLI import graph using only package dependencies', () => {
  const entries = Object.entries<string>(manifest.bin)
    .map(([name, entry]) => [name, path.posix.normalize(entry)])
    .filter(([name, entry]) => name.includes('codemod') || entry.startsWith('codemods/'))
    .map(([, entry]) => entry);
  expect(entries.length).toBeGreaterThan(0);
  expect(importProblems(entries, manifest.files, manifest.dependencies, (file) => {
    const fullPath = path.join(root, file);
    return fs.existsSync(fullPath) && fs.lstatSync(fullPath).isFile() ? fs.readFileSync(fullPath, 'utf8') : undefined;
  })).toEqual([]);
});

it('reports transitive unshipped files and undeclared packages', () => {
  const fixture = new Map([
    ['codemods/cli.mjs', "import('./command.mjs');"],
    ['codemods/command.mjs', "export { run } from './_private.spec.ts'; require('@scope/dep/cli'); import 'node:fs';"],
    ['codemods/_private.spec.ts', 'export function run() {}'],
  ]);
  expect(importProblems(
    ['codemods/cli.mjs'],
    ['codemods', '!codemods/**/_*.spec.ts'],
    {},
    (file) => fixture.get(file),
  )).toEqual([
    'codemods/command.mjs: codemods/_private.spec.ts is outside package.json files',
    'codemods/command.mjs: @scope/dep/cli requires a runtime dependency',
  ]);
});
