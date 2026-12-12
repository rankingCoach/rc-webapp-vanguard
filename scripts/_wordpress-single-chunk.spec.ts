import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript5';
import { describe, expect, test } from 'vitest';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'src') + path.sep;

// The WordPress bundle is one index.js: scripts/cleanup-wordpress-assets.js deletes every other chunk except the icon,
// QuoteMarks and loading ones. A dynamic import of a Vanguard module from code the WordPress entry reaches makes Rollup
// split the bundle, and the cleanup then deletes the chunk index.js imports. Package dynamic imports stay external.
const parsed = () =>
  ts.getParsedCommandLineOfConfigFile(path.join(root, 'tsconfig.dts.json'), {}, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
      throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
    },
  })!.options;

// Walks value imports only, as Rollup does: `import type` / `export type` edges and all-type specifier lists are skipped.
const sourceDynamicImports = () => {
  const options = parsed();
  const resolve = (text: string, from: string) => {
    const resolved = ts.resolveModuleName(text, from, options, ts.sys).resolvedModule;
    return resolved && path.resolve(resolved.resolvedFileName);
  };
  const isValueEdge = (node: ts.ImportDeclaration | ts.ExportDeclaration) => {
    if (ts.isExportDeclaration(node)) {
      if (node.isTypeOnly) return false;
      const clause = node.exportClause;
      return !clause || !ts.isNamedExports(clause) || clause.elements.some((element) => !element.isTypeOnly);
    }
    const clause = node.importClause;
    if (!clause) return true;
    if (clause.isTypeOnly) return false;
    if (clause.name) return true;
    const bindings = clause.namedBindings;
    return !bindings || ts.isNamespaceImport(bindings) || bindings.elements.some((element) => !element.isTypeOnly);
  };
  const seen = new Set<string>();
  const found: string[] = [];
  const queue = [path.join(root, 'src/index-wordpress.ts')];
  while (queue.length > 0) {
    const fileName = queue.pop()!;
    if (seen.has(fileName) || !fileName.startsWith(src) || fileName.endsWith('.d.ts') || !/\.tsx?$/.test(fileName)) continue;
    seen.add(fileName);
    const file = ts.createSourceFile(fileName, ts.sys.readFile(fileName)!, ts.ScriptTarget.Latest, true);
    const visit = (node: ts.Node) => {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && isValueEdge(node)) {
        const target = resolve((node.moduleSpecifier as ts.StringLiteral).text, fileName);
        if (target) queue.push(target);
      }
      if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        const [specifier] = node.arguments;
        const text = specifier && ts.isStringLiteralLike(specifier) ? specifier.text : specifier?.getText(file);
        const target = text && resolve(text, fileName);
        if (!target || target.startsWith(src)) found.push(`${path.relative(root, fileName)} -> ${text}`);
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
  }
  return { found, reached: seen.size };
};

describe('WordPress bundle', () => {
  test('code the WordPress entry reaches has no dynamic import of a Vanguard module', () => {
    const { found, reached } = sourceDynamicImports();
    expect(reached).toBeGreaterThan(100);
    expect(found).toEqual([]);
  });
});
