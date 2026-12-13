/**
 * Codemod `subpath-imports` (5.0 gap G5): root imports of Vanguard become per-component subpath imports.
 *
 *   import { Select, type SelectProps, Text } from 'vanguard';
 *   →
 *   import { Select, type SelectProps } from '@rankingcoach/vanguard/Select';
 *   import { Text } from '@rankingcoach/vanguard/Text';
 *
 * The name → subpath map comes from `codemods/lib/subpath-plan.mjs` (the same plan
 * that writes `dist/subpaths/*`), checked against package.json `exports`. Names without a subpath (the
 * ambient-activity singletons, styles) stay on the root import and are reported. Named re-exports from the root and
 * named `vanguard/dist/…` imports move by the same name map. Namespace, default, side-effect, `export *` and
 * unrecognized dynamic imports of the root are reported and left untouched (manual: migration guide).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyEdits, DEFAULT_PACKAGE_NAMES, lineOf, parse, ts } from '../lib/common.mjs';
import { subpathPlan } from '../lib/subpath-plan.mjs';
import { projectedSubpath } from './dynamic-imports.mjs';
import { rewriteVitestMocks } from './mocks.mjs';
import { reportTsPathAliases, TSCONFIG } from './ts-paths.mjs';

const isRemovedStyleAlias = (specifier) => specifier === '@globalStyles' || specifier === '@globalStyles.module.scss';
const removedVanguardStyle =
  'VanguardStyle was removed from the app entry. Move the declarations to component CSS. WordPress keeps a deprecated 27-key subset.';

const STATEMENT = /export\s+(type\s+)?\{([^}]*)\}\s+from\s+'([^']+)';/g;

const specifierNames = (body) =>
  body
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((raw) => {
      const typeOnly = raw.startsWith('type ');
      const name = raw
        .replace(/^type\s+/, '')
        .split(/\s+as\s+/)
        .pop()
        .trim();
      return { name, typeOnly };
    });

const CODE_SUFFIXES = ['.ts', '.tsx', '/index.ts', '/index.tsx'];
const resolveModule = (base) => {
  for (const suffix of ['', ...CODE_SUFFIXES]) {
    const file = base + suffix;
    if (/\.tsx?$/.test(file) && fs.existsSync(file) && fs.statSync(file).isFile()) return file;
  }
  return null;
};
const escapeRe = (s) => s.replace(/[$]/g, '\\$');
const RE_EXPORT = /export\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"](\.[^'"]+)['"]/g;
const STAR_EXPORT = /export\s+\*\s+from\s*['"](\.[^'"]+)['"]/g;

/**
 * The file that declares `name`, following relative re-exports (`export { a as b } from`, `export * from`) from
 * `file`; null when the chain leaves relative paths or ends without a declaration (R1 review 16 F2: no guessing).
 */
const originOf = (file, name, seen = new Set()) => {
  if (!file || seen.has(`${file}#${name}`)) return null;
  seen.add(`${file}#${name}`);
  const source = fs.readFileSync(file, 'utf8');
  const declared = new RegExp(
    `export\\s+(?:declare\\s+)?(?:default\\s+)?(?:abstract\\s+)?(?:type|interface|const|let|var|function|class|enum)\\s+${escapeRe(name)}\\b`,
  );
  if (declared.test(source)) return file;
  for (const [, body, spec] of source.matchAll(RE_EXPORT)) {
    for (const raw of body.split(',').map((x) => x.trim().replace(/^type\s+/, '')).filter(Boolean)) {
      const [local, exported = local] = raw.split(/\s+as\s+/).map((x) => x.trim());
      if (exported === name) return originOf(resolveModule(path.resolve(path.dirname(file), spec)), local, seen);
    }
  }
  for (const [, spec] of source.matchAll(STAR_EXPORT)) {
    const hit = originOf(resolveModule(path.resolve(path.dirname(file), spec)), name, seen);
    if (hit) return hit;
  }
  return null;
};

/**
 * Exported name → subpath, from the Vanguard source tree at `vanguardRoot`.
 * Returns `{ map: Map<name, subpath>, ambiguous: Set<name>, rootOnly: Set<name>, deep: Map<'<src path>#<name>', subpath> }`;
 * `deep` keys a `vanguard/dist/types/<src path>` import by the file that declares the name (R1 review 16 F2).
 */
export const buildExportMap = (vanguardRoot) => {
  const pkg = JSON.parse(fs.readFileSync(path.join(vanguardRoot, 'package.json'), 'utf8'));
  const exported = new Set(Object.keys(pkg.exports ?? {}));
  const map = new Map();
  const ambiguous = new Set();
  const deep = new Map();
  const src = path.join(vanguardRoot, 'src');
  for (const { name: sub, statements } of subpathPlan(vanguardRoot)) {
    if (!exported.has(`./${sub}`)) continue;
    for (const { body, mod } of statements) {
      for (const { name } of specifierNames(body)) {
        if (map.has(name) && map.get(name) !== sub) ambiguous.add(name);
        else map.set(name, sub);
      }
      for (const raw of body.split(',').map((x) => x.trim().replace(/^type\s+/, '')).filter(Boolean)) {
        const [local, as = local] = raw.split(/\s+as\s+/).map((x) => x.trim());
        if (local !== as) continue; // a renamed export is not the name the deep file declares
        const origin = originOf(resolveModule(path.resolve(src, mod)), local);
        if (origin) deep.set(`${path.relative(src, origin).split(path.sep).join('/').replace(/(\/index)?\.tsx?$/, '')}#${local}`, sub);
      }
    }
  }
  for (const name of ambiguous) map.delete(name);
  const rootOnly = new Set();
  const index = fs.readFileSync(path.join(vanguardRoot, 'src/index.ts'), 'utf8');
  for (const [, , body] of index.matchAll(STATEMENT)) {
    for (const { name } of specifierNames(body)) if (!map.has(name)) rootOnly.add(name);
  }
  for (const [, name] of index.matchAll(/export\s+(?:const|function|class)\s+(\w+)/g))
    if (!map.has(name)) rootOnly.add(name);
  return { map, ambiguous, rootOnly, deep };
};

/** The export map the build ships next to the codemods (`src/` is not in the package). */
export const DEFAULT_EXPORT_MAP_JSON = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'export-map.json');

/** Build step: writes the export map as JSON (`node codemods/cli.mjs export-map <vanguardRoot> --out <file>`). */
export const writeExportMap = (vanguardRoot, file = DEFAULT_EXPORT_MAP_JSON) => {
  const { map, ambiguous, rootOnly, deep } = buildExportMap(vanguardRoot);
  const json = { map: Object.fromEntries(map), ambiguous: [...ambiguous], rootOnly: [...rootOnly], deep: Object.fromEntries(deep) };
  fs.writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`);
};

/** From the source when `src/index.ts` is there (this repo), otherwise from the shipped JSON (a consumer install). */
export const loadExportMap = (vanguardRoot, file = DEFAULT_EXPORT_MAP_JSON) => {
  if (fs.existsSync(path.join(vanguardRoot, 'src/index.ts'))) return buildExportMap(vanguardRoot);
  if (!fs.existsSync(file)) throw new Error(`no src/index.ts in ${vanguardRoot} and no export-map JSON at ${file}`);
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  return {
    map: new Map(Object.entries(json.map)),
    ambiguous: new Set(json.ambiguous),
    rootOnly: new Set(json.rootOnly),
    deep: new Map(Object.entries(json.deep ?? {})),
  };
};

const isRoot = (spec, packageNames) => packageNames.includes(spec);

// Coverage C2 rows 4/5: reachable only through `./dist/*` in 4.0 and not exported in 5.0 (CHANGELOG, Exports).
const NOT_EXPORTED_IN_5 = /\b(AIAssistantPanel|AutocompleteWithAnchor)\b/;
// Coverage C2 row 6: left the default bundle with no type of the same shape; the replacement a person writes.
const REMOVED_TYPES = { SelectOnChange: "NonNullable<SelectProps['onValueChange']>" };

/**
 * @param {{ map: Map<string,string>, ambiguous: Set<string> }} exportMap
 * @param {{ packageNames?: string[], to?: string }} options `to`: prefix of the emitted subpath imports
 *   (default `@rankingcoach/vanguard`; a TS `paths` alias like `vanguard/*` that maps onto files does not
 *   read package.json `exports`, so it cannot resolve `vanguard/Select`).
 */
export const createTransform =
  (exportMap, { packageNames = DEFAULT_PACKAGE_NAMES, to = '@rankingcoach/vanguard' } = {}) =>
  (file, text, report) => {
    if (!text.includes('@globalStyles') && !packageNames.some((p) => text.includes(p))) return text;
    if (TSCONFIG.test(path.basename(file))) {
      reportTsPathAliases(file, text, report, packageNames);
      return text;
    }
    const sf = parse(file, text);
    const edits = [];
    if (rewriteVitestMocks(sf, { edits, report, packageNames, to, exportMap })) return text;
    const visit = (node) => {
      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
        const spec = node.moduleSpecifier.text;
        const line = lineOf(text, node.getStart(sf));
        if (isRemovedStyleAlias(spec))
          report.skip(file, line, 'removed-utility-styles', `${spec} was removed from Vanguard. Move the declarations to component CSS if this alias points to Vanguard.`);
        else if (isRoot(spec, packageNames)) handleImport(node, line);
        else if (packageNames.some((p) => spec.startsWith(`${p}/dist/`))) handleDeepImport(node, line, spec);
      } else if (
        ts.isExportDeclaration(node) &&
        node.moduleSpecifier &&
        ts.isStringLiteral(node.moduleSpecifier) &&
        isDeep(node.moduleSpecifier.text)
      ) {
        // G5: `export { A } from '<pkg>/dist/types/<src path>'` moves like a deep import; anything else is reported.
        const line = lineOf(text, node.getStart(sf));
        const spec = node.moduleSpecifier.text;
        const elements = node.exportClause && ts.isNamedExports(node.exportClause) ? node.exportClause.elements : [];
        const subOf = deepSubOf(spec);
        if (!spec.includes('/dist/types/') || !elements.some(subOf)) skipDeep(line, spec, 'deep-dist-import', elements);
        else rewriteNamed(node, line, elements, node.isTypeOnly ? 'export type' : 'export', 'deep-dist-import', subOf);
      } else if (ts.isModuleDeclaration(node) && ts.isStringLiteral(node.name) && isDeep(node.name.text)) {
        // An ambient `declare module '<pkg>/dist/…'` types a path the closed exports no longer resolve (G5).
        skipDeep(lineOf(text, node.getStart(sf)), node.name.text, 'deep-dist-declaration');
      } else if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        if (isRoot(node.moduleSpecifier.text, packageNames)) {
          const line = lineOf(text, node.getStart(sf));
          // `export { A } from root` moves like an import; `export * from root` cannot (the names are unknown).
          if (node.exportClause && ts.isNamedExports(node.exportClause))
            rewriteNamed(node, line, node.exportClause.elements, node.isTypeOnly ? 'export type' : 'export');
          else report.skip(file, line, 're-export-from-root');
        }
      } else if (
        ts.isCallExpression(node) &&
        node.expression.kind === ts.SyntaxKind.ImportKeyword &&
        node.arguments[0] &&
        ts.isStringLiteral(node.arguments[0]) &&
        isRoot(node.arguments[0].text, packageNames)
      ) {
        const subpath = projectedSubpath(node, exportMap);
        const spec = node.arguments[0];
        if (subpath) {
          const start = spec.getStart(sf);
          const quote = text[start];
          edits.push({ start, end: spec.end, text: `${quote}${to}/${subpath}${quote}` });
          report.count('dynamic-import-subpath');
        } else {
          report.skip(file, lineOf(text, node.getStart(sf)), 'dynamic-import-of-root', 'identify the exports read from the root module');
        }
      } else if (
        ts.isCallExpression(node) &&
        node.expression.kind === ts.SyntaxKind.ImportKeyword &&
        node.arguments[0] &&
        ts.isStringLiteral(node.arguments[0]) &&
        isDeep(node.arguments[0].text)
      ) {
        skipDeep(lineOf(text, node.getStart(sf)), node.arguments[0].text, 'deep-dist-import');
      }
      ts.forEachChild(node, visit);
    };

    const handleImport = (node, line) => {
      const clause = node.importClause;
      if (!clause) return report.skip(file, line, 'side-effect-import');
      if (clause.name) return report.skip(file, line, 'default-import');
      if (!clause.namedBindings || ts.isNamespaceImport(clause.namedBindings))
        return report.skip(file, line, 'namespace-import');
      rewriteNamed(node, line, clause.namedBindings.elements, clause.isTypeOnly ? 'import type' : 'import');
    };

    // A deep specifier that stays: a component 5.0 does not export, a removed type, or the generic reason.
    const skipDeep = (line, spec, reason, elements = []) => {
      const gone = NOT_EXPORTED_IN_5.exec(spec);
      if (gone) return report.skip(file, line, 'not-exported-in-5', gone[1]);
      const names = elements.map((el) => (el.propertyName ?? el.name).text);
      if (names.length && names.every((name) => Object.hasOwn(REMOVED_TYPES, name)))
        for (const name of names) report.skip(file, line, 'removed-type', `${name}: ${REMOVED_TYPES[name]}`);
      else report.skip(file, line, reason, spec);
    };

    // `vanguard/dist/types/<src path>` (W3 spike): a name moves only when the subpath exports it from that very file
    // (R1 review 16 F2: keyed by source path + name); anything else stays and is reported for a person.
    const isDeep = (spec) => packageNames.some((p) => spec.startsWith(`${p}/dist/`));
    const deepSubOf = (spec) => {
      const srcPath = spec.replace(/^.*?\/dist\/types\//, '').replace(/(\/index)?(\.d)?(\.tsx?|\.js)?$/, '');
      return (el) => exportMap.deep?.get(`${srcPath}#${(el.propertyName ?? el.name).text}`);
    };
    const handleDeepImport = (node, line, spec) => {
      const clause = node.importClause;
      const elements =
        clause && !clause.name && clause.namedBindings && ts.isNamedImports(clause.namedBindings)
          ? clause.namedBindings.elements
          : [];
      const subOf = deepSubOf(spec);
      if (!spec.includes('/dist/types/') || !elements.some(subOf)) return skipDeep(line, spec, 'deep-dist-import', elements);
      rewriteNamed(node, line, elements, clause.isTypeOnly ? 'import type' : 'import', 'deep-dist-import', subOf);
    };

    const rewriteNamed = (node, line, elements, kw, residualReason, subOf = (el) => exportMap.map.get((el.propertyName ?? el.name).text)) => {
      const quote = text[node.moduleSpecifier.getStart(sf)];
      const groups = new Map();
      const residual = [];
      for (const el of elements) {
        const imported = (el.propertyName ?? el.name).text;
        const specText = el.getText(sf);
        if (imported === 'VanguardStyle') {
          residual.push(specText);
          report.skip(file, line, 'removed-utility-styles', removedVanguardStyle);
          continue;
        }
        const sub = subOf(el);
        if (sub) groups.set(sub, [...(groups.get(sub) ?? []), specText]);
        else {
          residual.push(specText);
          if (Object.hasOwn(REMOVED_TYPES, imported))
            report.skip(file, line, 'removed-type', `${imported}: ${REMOVED_TYPES[imported]}`);
          else
            report.skip(
              file,
              line,
              residualReason ?? (exportMap.ambiguous.has(imported) ? 'name-in-several-subpaths' : 'name-without-subpath'),
              imported,
            );
        }
      }
      if (groups.size === 0) return;
      const out = [...groups].map(([sub, specs]) => `${kw} { ${specs.join(', ')} } from ${quote}${to}/${sub}${quote};`);
      if (residual.length)
        out.push(`${kw} { ${residual.join(', ')} } from ${quote}${node.moduleSpecifier.text}${quote};`);
      edits.push({ start: node.getStart(sf), end: node.getEnd(), text: out.join('\n') });
      report.count('statements-rewritten');
      report.count(
        'specifiers-moved',
        [...groups.values()].reduce((n, s) => n + s.length, 0),
      );
      report.count('subpath-imports-emitted', groups.size);
      if (kw.endsWith(' type')) report.count('type-only-statements');
    };

    visit(sf);
    return edits.length ? applyEdits(text, edits) : text;
  };
