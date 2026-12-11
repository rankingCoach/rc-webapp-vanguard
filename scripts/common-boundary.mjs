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

/**
 * Vanguard's own ambient modules under src/stores (g1-foundations section 7): `rcWindow` is `window`, PublicWidgetData is
 * the widget token singleton that core Modal reads. Neither is the consumer store: a Vanguard module may use them (a
 * transitive edge is allowed), a common file may not import them itself (the direct edge rule still applies).
 */
const VANGUARD_AMBIENT_MODULES = ['stores/window.store', 'stores/public-widgets-data.store'];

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

/**
 * Path aliases = tsconfig.json `compilerOptions.paths` of the scanned root (the same table Vite and tsc use), so an alias
 * the build knows is never invisible here (R1 review 8: `@redux-stores`). A root without a tsconfig (spec fixtures) uses
 * DEFAULT_PATHS, which the spec holds equal to this repo's tsconfig.
 */
export const DEFAULT_PATHS = {
  '@common/*': ['./src/common', './src/common/*'],
  '@test-utils/test-utils': ['./test-utils/test-utils'],
  '@test-utils/*': ['./src/test-utils', './src/test-utils/*'],
  '@services/*': ['./src/services', './src/services/*'],
  '@stores/*': ['./src/stores', './src/stores/*'],
  '@redux-stores/*': ['./src/stores', './src/stores/*'],
  '@helpers/*': ['./src/helpers', './src/helpers/*'],
  '@vanguard/*': ['./src/core', './src/core/*'],
  '@config/*': ['./config', './config/*'],
  '@custom-hooks/*': ['./src/custom-hooks', './src/custom-hooks/*'],
  '@styles/*': ['./src/styles', './src/styles/*'],
  '@globalStyles.module.scss': ['./src/styles/general.module.scss'],
  '@globalStyles': ['./src/styles/general.module.tsx'],
};

export const pathsOf = (root) => {
  const file = path.join(root, 'tsconfig.json');
  if (!fs.existsSync(file)) return DEFAULT_PATHS;
  return ts.readConfigFile(file, ts.sys.readFile).config?.compilerOptions?.paths ?? DEFAULT_PATHS;
};

/** Candidate base paths (no extension) for an aliased specifier, or null when no alias matches (a package). */
const aliasBases = (root, specifier) => {
  const paths = pathsOf(root);
  for (const key of Object.keys(paths).sort((x, y) => y.length - x.length)) {
    if (key.endsWith('/*')) {
      const prefix = key.slice(0, -2);
      if (specifier === prefix) return paths[key].filter((t) => !t.includes('*')).map((t) => path.join(root, t));
      if (specifier.startsWith(`${prefix}/`)) {
        const rest = specifier.slice(prefix.length + 1);
        return paths[key].filter((t) => t.includes('*')).map((t) => path.join(root, t.replace('*', rest)));
      }
    } else if (specifier === key) {
      return paths[key].map((t) => path.join(root, t));
    }
  }
  return null;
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

/** Every JS/TS module extension Node, Vite and tsc accept. Files with any other extension are assets. */
const CODE_EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'];
const CODE_FILE = /\.(tsx?|mts|cts|jsx?|mjs|cjs)$/;
const CANDIDATE_SUFFIXES = ['', ...CODE_EXTENSIONS, ...CODE_EXTENSIONS.map((extension) => `/index${extension}`)];

/**
 * Where an internal specifier (relative, or matching a tsconfig alias) points:
 * `{ file }` a code module; `{ asset: true }` a non-code file (scss, svg, json, `?url` …) or a file that exists with a
 * non-code extension; `{ unresolved: true }` nothing found (fails closed). Packages (no alias, not relative) → null.
 */
const resolveInternal = (root, fromFile, specifier) => {
  const bare = specifier.replace(/\?.*$/, '');
  const bases = bare.startsWith('.') ? [path.resolve(path.dirname(fromFile), bare)] : aliasBases(root, bare);
  if (!bases) return null;
  for (const base of bases) {
    for (const suffix of CANDIDATE_SUFFIXES) {
      const candidate = base + suffix;
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return CODE_FILE.test(candidate) && !candidate.endsWith('.d.ts') ? { file: candidate } : { asset: true };
      }
    }
  }
  return path.extname(bare) && !CODE_FILE.test(bare) ? { asset: true } : { unresolved: true };
};

const sourcePathOf = (root, file) =>
  path
    .relative(path.join(root, 'src'), file)
    .split(path.sep)
    .join('/')
    .replace(/(\/index)?\.(tsx?|mts|cts|jsx?|mjs|cjs)$/, '');

const isForbiddenSpecifier = (specifier) => FORBIDDEN_SPECIFIERS.some((pattern) => pattern.test(specifier));

/**
 * One rule for every import edge, direct or transitive: forbidden by name (FORBIDDEN_SPECIFIERS, TRANSITIVE_PACKAGES),
 * by where it resolves (FORBIDDEN_SOURCE_PATHS, whatever alias or relative path led there) or unresolvable.
 */
const edgeViolation = (root, specifier, target) => {
  if (isForbiddenSpecifier(specifier) || TRANSITIVE_PACKAGES.some((pattern) => pattern.test(specifier))) return specifier;
  if (target?.unresolved) return `unresolved ${specifier}`;
  if (target?.file && FORBIDDEN_SOURCE_PATHS.some((pattern) => pattern.test(sourcePathOf(root, target.file)))) return specifier;
  return null;
};

const isCommonFile = (file) => file.includes(`${path.sep}src${path.sep}common${path.sep}`);
// The story/spec harness (src/test-utils) builds a Redux store for the form binding: test tooling, not a read.
const isHarness = (file) => file.includes(`${path.sep}test-utils${path.sep}`);

/** First violating edge a module reaches through Vanguard-internal imports (common files excluded), or null. */
const makeReach = (root) => {
  const memo = new Map();
  const reach = (file, seen) => {
    if (memo.has(file)) return memo.get(file);
    if (seen.has(file)) return null;
    seen.add(file);
    let result = null;
    const { specifiers, dynamic } = analyseImports(fs.readFileSync(file, 'utf8'), file);
    const targets = specifiers.map((specifier) => [specifier, resolveInternal(root, file, specifier)]);
    for (const [specifier, target] of targets) {
      if (target?.file && VANGUARD_AMBIENT_MODULES.includes(sourcePathOf(root, target.file))) continue;
      result = edgeViolation(root, specifier, target);
      if (result) break;
    }
    // A helper that imports a non-literal target can reach anything (R1 review 7): fail closed.
    if (!result && dynamic.length) result = dynamic[0];
    if (!result) {
      for (const [, target] of targets) {
        if (target?.file && !isCommonFile(target.file) && !isHarness(target.file)) {
          result = reach(target.file, seen);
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
    else if (CODE_FILE.test(entry.name) && !entry.name.endsWith('.d.ts')) out.push(full);
  }
  return out;
};

/** Every boundary violation under <root>/src/common, sorted. */
export const scanCommon = (rootArg) => {
  // Absolute, so the path tests below (src/common, test-utils) see a leading separator.
  const root = path.resolve(rootArg);
  const reach = makeReach(root);
  const entries = new Set();
  for (const file of listFiles(path.join(root, 'src', 'common'))) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    const source = fs.readFileSync(file, 'utf8');
    const { specifiers, dynamic } = analyseImports(source, file);
    for (const specifier of specifiers) {
      const target = resolveInternal(root, file, specifier);
      const violation = edgeViolation(root, specifier, target);
      if (violation) {
        entries.add(`${rel} -> ${violation}`);
        continue;
      }
      if (target?.file && !isHarness(target.file) && !isCommonFile(target.file)) {
        const hit = reach(target.file);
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
