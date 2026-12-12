import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript5';
import { describe, expect, test } from 'vitest';

import { packedDistProblem } from '../.github/scripts/verify-packed-declarations.mjs';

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
const sourceDynamicImports = (entry = path.join(root, 'src/index-wordpress.ts'), srcDir = src, options = parsed()) => {
  const resolve = (text: string, from: string) => {
    // allowJs: resolve .js/.mjs modules as Rollup does (R32 F8)
    const resolved = ts.resolveModuleName(text, from, { ...options, allowJs: true }, ts.sys).resolvedModule;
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
  const queue = [entry];
  while (queue.length > 0) {
    const fileName = queue.pop()!;
    if (seen.has(fileName) || !fileName.startsWith(srcDir) || fileName.endsWith('.d.ts') || !/\.(tsx?|mts|cts|jsx?|mjs|cjs)$/.test(fileName)) continue;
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
        if (!target || target.startsWith(srcDir)) found.push(`${path.relative(srcDir, fileName)} -> ${text}`);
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

  // R32 F8: the walk follows resolved JavaScript and MTS modules too, not only .ts/.tsx
  test.each(['mjs', 'mts', 'js'])('a dynamic import behind a .%s bridge is found', (extension) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-wp-chunk-'));
    const fixture = fs.realpathSync(dir) + path.sep;
    fs.writeFileSync(path.join(fixture, 'entry.ts'), `export { bridge } from './bridge.${extension === 'mts' ? 'mjs' : extension}';\n`);
    fs.writeFileSync(
      path.join(fixture, `bridge.${extension}`),
      "export const bridge = () => import('./LocalWidget.tsx');\n",
    );
    fs.writeFileSync(path.join(fixture, 'LocalWidget.tsx'), 'export const LocalWidget = () => null;\n');
    try {
      const options = { ...parsed(), allowJs: true, allowImportingTsExtensions: true };
      expect(sourceDynamicImports(path.join(fixture, 'entry.ts'), fixture, options).found).toEqual([
        `bridge.${extension} -> ./LocalWidget.tsx`,
      ]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

// R32 F8: the emitted set, not only the source graph. Mirrors scripts/cleanup-wordpress-assets.js: index.js plus the
// icon, QuoteMarks and loading chunks are kept; every module they import must be among the kept files.
const KEPT_CHUNK = /^(index\.js|(icon-|QuoteMarks-).*\.mjs|loading-[^-]+\.mjs)$/i;
export const wordpressChunkProblems = (dir: string) => {
  const files = fs.readdirSync(dir).filter((name) => /\.(m?js)$/.test(name));
  const problems = files.filter((name) => !KEPT_CHUNK.test(name)).map((name) => `unexpected chunk ${name}`);
  for (const name of files) {
    const code = fs.readFileSync(path.join(dir, name), 'utf8');
    for (const [, specifier] of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)["'](\.\/[^"']+)["']/g)) {
      if (!fs.existsSync(path.join(dir, specifier))) problems.push(`${name} imports missing ${specifier}`);
    }
  }
  return problems;
};

describe('built WordPress bundle', () => {
  test('a missing chunk import or an extra chunk is reported', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-wp-dist-'));
    try {
      fs.writeFileSync(path.join(dir, 'index.js'), 'import { a } from "./index-wordpress-AbC.mjs";\nimport("./icon-add-x.mjs");\n');
      fs.writeFileSync(path.join(dir, 'icon-add-x.mjs'), 'export default 1;\n');
      fs.writeFileSync(path.join(dir, 'TableBody-x.mjs'), 'export default 1;\n');
      expect(wordpressChunkProblems(dir)).toEqual([
        'unexpected chunk TableBody-x.mjs',
        'index.js imports missing ./index-wordpress-AbC.mjs',
      ]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  const required = process.env.VG_PACKED_DECLARATIONS_REQUIRED === '1';
  test.skipIf(!required && Boolean(packedDistProblem()))('dist-wordpress is one index.js plus the kept lazy chunks', () => {
    expect(wordpressChunkProblems(path.join(root, 'dist-wordpress'))).toEqual([]);
  });
});
