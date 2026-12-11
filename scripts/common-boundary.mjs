#!/usr/bin/env node
/**
 * The `common` boundary (5.0, D3): lists every import under src/common/** that reaches a store, the generated SDK or
 * swagger models, a router, moment or rc-webapp, directly or through a Vanguard module that hides such a read.
 * Biome has no import-restriction rule for this, so the check is a script; scripts/_common-boundary.spec.ts holds it
 * against scripts/common-boundary-baseline.json.
 *
 * Entries:
 *   `<file> -> <specifier>`               a forbidden import in the common file itself
 *   `<file> -> import(<expression>)`      an import()/require() whose target is not a literal: fails closed
 *   `<file> uses <identifier>`            a store hook called without an import we can see (useSelector/useDispatch)
 *   `<file> ~> <package> via <specifier>` a Vanguard module the file imports reaches a forbidden package (the
 *                                         test harness under src/test-utils is not followed)
 *
 * Usage: node scripts/common-boundary.mjs [root]   prints the entries, one per line
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

/** Packages and paths that never enter `common`. */
const FORBIDDEN_SPECIFIERS = [
  /^react-redux$/,
  /^redux(\/|$)/,
  /^redux-[\w-]+$/,
  /^@reduxjs\//,
  /^moment(\/|$)/,
  /^react-router(-dom)?(\/|$)/,
  /^@tanstack\/react-router(\/|$)/,
  /^@mgamadeus\//,
  /(^|\/)swagger(\/|$)/,
  /^@models\//,
  /^@stores\//,
  /^@redux-stores\//,
  /^@slices\//,
  /^@data-services\//,
  /^@src\//,
  /^@components\//,
  /^@widgets\//,
  /^vanguard(\/|$)/,
  /^@rankingcoach\/vanguard(\/|$)/,
  // Vanguard modules that read or write the consumer store, or route, behind a harmless name
  /^@custom-hooks\/use-app-dispatch$/,
  /^@custom-hooks\/jwt-hooks\//,
  /^@custom-hooks\/use-bind-query-param-to-redux-state/,
  /^@helpers\/redux-common$/,
  /^@services\/navigation\.service$/,
];

/** Vanguard source paths (relative to src/, no extension) that are the same things reached by a relative import. */
const FORBIDDEN_SOURCE_PATHS = [
  /^stores\//,
  /^components\//,
  /^global\.slice$/,
  /^rootReducer$/,
  /^main\.store$/,
  /^custom-hooks\/use-app-dispatch$/,
  /^custom-hooks\/jwt-hooks\//,
  /^custom-hooks\/use-bind-query-param-to-redux-state/,
  /^helpers\/redux-common$/,
  /^services\/navigation\.service$/,
];

/** Packages that make a module a hidden store or router read when reached transitively. */
const TRANSITIVE_PACKAGES = [
  /^react-redux$/,
  /^redux$/,
  /^@reduxjs\//,
  /^moment(\/|$)/,
  /^react-router(-dom)?$/,
  /^@tanstack\/react-router$/,
  // The SDK, swagger models and rc-webapp, re-exported through a Vanguard barrel (R1 finding 2)
  /^@mgamadeus\//,
  /(^|\/)swagger(\/|$)/,
  /^@models\//,
  /^@data-services\//,
  /^@src\//,
  /^@components\//,
  /^@widgets\//,
];

const STORE_IDENTIFIERS = ['useSelector', 'useDispatch'];

const ALIASES = {
  '@vanguard': 'src/core',
  '@common': 'src/common',
  '@helpers': 'src/helpers',
  '@custom-hooks': 'src/custom-hooks',
  '@services': 'src/services',
  '@stores': 'src/stores',
  '@config': 'config',
  '@styles': 'src/styles',
  '@globalStyles': 'src/styles/general.module.tsx',
  '@test-utils': 'src/test-utils',
};

const stripComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');

// Parsed, not pattern-matched (R1 review 7): every import form the TypeScript grammar allows, whatever the spacing.
// `typescript5` is the repo's TS 5 devDependency alias (the codemods load it the same way); this script never ships.
const ts = createRequire(import.meta.url)('typescript5');

const scriptKindOf = (fileName) =>
  fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : fileName.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JSX;

const literalText = (node) =>
  node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) ? node.text : null;

const isViMock = (callee) =>
  ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression) && callee.expression.text === 'vi' && callee.name.text === 'mock';

/**
 * Static specifiers (import/export … from, import type, `import('x')` types, import = require, literal import()/require()
 * including no-substitution templates, vi.mock) and the import()/require() calls whose target is not a literal (a
 * variable, an interpolated template): those have an unknown reach and count as violations (fail closed).
 */
export const analyseImports = (source, fileName = 'module.tsx') => {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, false, scriptKindOf(fileName));
  const specifiers = new Set();
  const dynamic = new Set();
  const visit = (node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
      const text = literalText(node.moduleSpecifier);
      if (text) specifiers.add(text);
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      const text = literalText(node.moduleReference.expression);
      if (text) specifiers.add(text);
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      const text = literalText(node.argument.literal);
      if (text) specifiers.add(text);
    } else if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const kind =
        callee.kind === ts.SyntaxKind.ImportKeyword
          ? 'import'
          : ts.isIdentifier(callee) && callee.text === 'require'
            ? 'require'
            : isViMock(callee)
              ? 'vi.mock'
              : null;
      if (kind) {
        const text = literalText(node.arguments[0]);
        if (text) specifiers.add(text);
        else if (kind !== 'vi.mock') dynamic.add(`${kind}(${node.arguments.map((arg) => arg.getText(file)).join(', ')})`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return { specifiers: [...specifiers], dynamic: [...dynamic] };
};

export const importsOf = (source, fileName) => analyseImports(source, fileName).specifiers;

/** import()/require() calls whose target is not a literal: unknown reach. */
export const dynamicImportsOf = (source, fileName) => analyseImports(source, fileName).dynamic;

const EXTENSIONS = ['', '.ts', '.tsx', '.js', '.mjs', '/index.ts', '/index.tsx', '/index.js'];

/** Resolves a Vanguard-internal specifier to a source file, or null for packages and assets. */
const resolveInternal = (root, fromFile, specifier) => {
  let base;
  if (specifier.startsWith('.')) {
    base = path.resolve(path.dirname(fromFile), specifier);
  } else {
    const alias = Object.keys(ALIASES)
      .sort((a, b) => b.length - a.length)
      .find((key) => specifier === key || specifier.startsWith(`${key}/`));
    if (!alias) return null;
    base = path.join(root, ALIASES[alias], specifier.slice(alias.length));
  }
  for (const extension of EXTENSIONS) {
    const candidate = base + extension;
    if (/\.(tsx?|m?js)$/.test(candidate) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
};

const sourcePathOf = (root, file) =>
  path
    .relative(path.join(root, 'src'), file)
    .split(path.sep)
    .join('/')
    .replace(/(\/index)?\.(tsx?|m?js)$/, '');

const isForbiddenSpecifier = (specifier) => FORBIDDEN_SPECIFIERS.some((pattern) => pattern.test(specifier));

/** First forbidden package a module reaches through Vanguard-internal imports, or null. Memoised per root. */
const makeReach = (root) => {
  const memo = new Map();
  const reach = (file, seen) => {
    if (memo.has(file)) return memo.get(file);
    if (seen.has(file)) return null;
    seen.add(file);
    let result = null;
    const { specifiers, dynamic } = analyseImports(fs.readFileSync(file, 'utf8'), file);
    result = specifiers.find((specifier) => TRANSITIVE_PACKAGES.some((pattern) => pattern.test(specifier))) ?? null;
    // A helper that imports a non-literal target can reach anything (R1 review 7): fail closed.
    if (!result && dynamic.length) result = dynamic[0];
    if (!result) {
      for (const specifier of specifiers) {
        const next = resolveInternal(root, file, specifier);
        if (next && !next.includes(`${path.sep}common${path.sep}`)) {
          result = reach(next, seen);
          if (result) break;
        }
      }
    }
    memo.set(file, result);
    return result;
  };
  return (file) => reach(file, new Set());
};

const listFiles = (dir) => {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full));
    else if (/\.(tsx?|m?js)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) out.push(full);
  }
  return out;
};

/** Every boundary violation under <root>/src/common, sorted. */
export const scanCommon = (root) => {
  const reach = makeReach(root);
  const entries = new Set();
  for (const file of listFiles(path.join(root, 'src', 'common'))) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    const source = fs.readFileSync(file, 'utf8');
    const { specifiers, dynamic } = analyseImports(source, file);
    for (const specifier of specifiers) {
      const resolved = resolveInternal(root, file, specifier);
      const relativeHit =
        specifier.startsWith('.') &&
        resolved &&
        FORBIDDEN_SOURCE_PATHS.some((pattern) => pattern.test(sourcePathOf(root, resolved)));
      if (isForbiddenSpecifier(specifier) || relativeHit) {
        entries.add(`${rel} -> ${specifier}`);
        continue;
      }
      // The story/spec harness (src/test-utils) builds a Redux store for the form binding: test tooling, not a read.
      const harness = resolved?.includes(`${path.sep}test-utils${path.sep}`);
      if (resolved && !harness && !resolved.includes(`${path.sep}common${path.sep}`)) {
        const hit = reach(resolved);
        if (hit) entries.add(`${rel} ~> ${hit} via ${specifier}`);
      }
    }
    for (const call of dynamic) entries.add(`${rel} -> ${call}`);
    const code = stripComments(source);
    for (const identifier of STORE_IDENTIFIERS) {
      if (new RegExp(`\\b${identifier}\\s*\\(`).test(code)) entries.add(`${rel} uses ${identifier}`);
    }
  }
  return [...entries].sort();
};

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
  for (const entry of scanCommon(root)) console.log(entry);
}
