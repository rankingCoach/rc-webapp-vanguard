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

const IMPORT_PATTERNS = [
  /\b(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g,
  /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g,
  /\bimport\(\s*`([^`$]+)`\s*\)/g,
  /\brequire\(\s*['"]([^'"]+)['"]\s*\)/g,
  /\brequire\(\s*`([^`$]+)`\s*\)/g,
  /\bvi\.mock\(\s*['"]([^'"]+)['"]/g,
];

const stripComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');

export const importsOf = (source) => {
  const code = stripComments(source);
  const found = [];
  for (const pattern of IMPORT_PATTERNS) {
    for (const match of code.matchAll(pattern)) found.push(match[1]);
  }
  return [...new Set(found)];
};

/** import()/require() calls whose target is not a plain literal (a variable, an interpolated template): unknown reach. */
export const dynamicImportsOf = (source) => {
  const found = [];
  for (const [, kind, argument] of stripComments(source).matchAll(/\b(import|require)\(\s*([^)]*?)\s*\)/g)) {
    if (/^(['"])[^'"]*\1$/.test(argument) || /^`[^`$]*`$/.test(argument)) continue;
    found.push(`${kind}(${argument})`);
  }
  return [...new Set(found)];
};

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
    const source = fs.readFileSync(file, 'utf8');
    for (const specifier of importsOf(source)) {
      if (TRANSITIVE_PACKAGES.some((pattern) => pattern.test(specifier))) {
        result = specifier;
        break;
      }
    }
    if (!result) {
      for (const specifier of importsOf(source)) {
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
    const specifiers = importsOf(source);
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
    for (const dynamic of dynamicImportsOf(source)) entries.add(`${rel} -> ${dynamic}`);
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
