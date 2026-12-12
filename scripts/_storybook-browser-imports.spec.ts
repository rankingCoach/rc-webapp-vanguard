import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript5';
import { expect, test } from 'vitest';

const root = path.resolve(__dirname, '..');
const browserSetup = path.join(root, '.storybook/vitest.setup.ts');
const moduleName = 'vitest/browser';

function staticImports(file: string, text = fs.readFileSync(file, 'utf8')) {
  const script = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);
  const imports: string[] = [];
  for (const statement of script.statements) {
    if (ts.isImportDeclaration(statement)) {
      const clause = statement.importClause;
      const named = clause?.namedBindings;
      const onlyTypes = named && ts.isNamedImports(named) && named.elements.length > 0 &&
        named.elements.every((item) => item.isTypeOnly);
      if (clause?.isTypeOnly || (!clause?.name && onlyTypes)) continue;
      if (ts.isStringLiteralLike(statement.moduleSpecifier)) imports.push(statement.moduleSpecifier.text);
    } else if (ts.isExportDeclaration(statement) && !statement.isTypeOnly && statement.moduleSpecifier &&
      ts.isStringLiteralLike(statement.moduleSpecifier)) {
      const named = statement.exportClause;
      if (named && ts.isNamedExports(named) && named.elements.length > 0 &&
        named.elements.every((item) => item.isTypeOnly)) continue;
      imports.push(statement.moduleSpecifier.text);
    } else if (ts.isImportEqualsDeclaration(statement) && !statement.isTypeOnly &&
      ts.isExternalModuleReference(statement.moduleReference) &&
      statement.moduleReference.expression && ts.isStringLiteralLike(statement.moduleReference.expression)) {
      imports.push(statement.moduleReference.expression.text);
    }
  }
  function visitEager(node: ts.Node) {
    if (ts.isFunctionLike(node)) return;
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) {
      imports.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visitEager);
  }
  visitEager(script);
  return imports;
}

test('finds static and eager imports while allowing erased and lazy imports', () => {
  expect(staticImports('story.tsx', `
    import type { page } from 'type-only';
    import { type Tester } from 'named-type-only';
    export { run } from './sibling';
    import browser = require('cjs-browser');
    const eager = import('eager-browser');
    export const withPlay = { play: async () => { await import('lazy-browser'); } };
  `)).toEqual(['./sibling', 'cjs-browser', 'eager-browser']);
});

test('standalone Storybook can load CSF without a static Vitest Browser Mode import', () => {
  const configFile = path.join(root, 'tsconfig.lib.json');
  const config = ts.readConfigFile(configFile, ts.sys.readFile);
  expect(config.error).toBeUndefined();
  const options = ts.parseJsonConfigFileContent(config.config, ts.sys, root).options;
  const resolutionCache = ts.createModuleResolutionCache(root, (name) => name, options);
  const edges = new Map<string, string[]>();

  function dependencies(file: string) {
    const cached = edges.get(file);
    if (cached) return cached;
    const imports = staticImports(file).flatMap((specifier) => {
      if (specifier === moduleName) return [moduleName];
      const result = ts.resolveModuleName(specifier, file, options, ts.sys, resolutionCache).resolvedModule;
      const local = result?.resolvedFileName;
      return local?.startsWith(root + path.sep) && !local.includes(`${path.sep}node_modules${path.sep}`) ? [local] : [];
    });
    edges.set(file, imports);
    return imports;
  }

  const violations: string[] = [];
  for (const entry of fs.globSync('src/**/_*.stories.tsx', { cwd: root }).sort()) {
    const visited = new Set([browserSetup]);
    function visit(file: string, chain: string[]) {
      if (visited.has(file)) return;
      visited.add(file);
      const next = [...chain, path.relative(root, file)];
      for (const dependency of dependencies(file)) {
        if (dependency === moduleName) violations.push([...next, moduleName].join(' → '));
        else visit(dependency, next);
      }
    }
    visit(path.join(root, entry), []);
  }
  expect(violations).toEqual([]);
}, 30_000);
