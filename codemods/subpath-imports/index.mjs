/**
 * Codemod `subpath-imports` (5.0 gap G5): root imports of Vanguard become per-component subpath imports.
 *
 *   import { Select, type SelectProps, Text } from 'vanguard';
 *   →
 *   import { Select, type SelectProps } from '@rankingcoach/vanguard/Select';
 *   import { Text } from '@rankingcoach/vanguard/Text';
 *
 * The name → subpath map is not hand-written: it is `scripts/build-subpaths.mjs#subpathPlan` (the same plan
 * that writes `dist/subpaths/*`), checked against package.json `exports`. Names without a subpath (the
 * ambient-activity singletons, styles) stay on the root import and are reported. Named re-exports from the root and
 * named `vanguard/dist/…` imports move by the same name map. Namespace, default, side-effect, `export *` and
 * dynamic imports of the root are reported and left untouched (manual: migration guide).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { subpathPlan } from '../../scripts/build-subpaths.mjs';
import { applyEdits, DEFAULT_PACKAGE_NAMES, lineOf, parse, ts } from '../lib/common.mjs';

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

/**
 * Exported name → subpath, from the Vanguard source tree at `vanguardRoot`.
 * Returns `{ map: Map<name, subpath>, ambiguous: Set<name>, rootOnly: Set<name> }`.
 */
export const buildExportMap = (vanguardRoot) => {
  const pkg = JSON.parse(fs.readFileSync(path.join(vanguardRoot, 'package.json'), 'utf8'));
  const exported = new Set(Object.keys(pkg.exports ?? {}));
  const map = new Map();
  const ambiguous = new Set();
  for (const { name: sub, statements } of subpathPlan(vanguardRoot)) {
    if (!exported.has(`./${sub}`)) continue;
    for (const { body } of statements) {
      for (const { name } of specifierNames(body)) {
        if (map.has(name) && map.get(name) !== sub) ambiguous.add(name);
        else map.set(name, sub);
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
  return { map, ambiguous, rootOnly };
};

/** The export map the build ships next to the codemods (`src/` is not in the package). */
export const DEFAULT_EXPORT_MAP_JSON = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'export-map.json');

/** Build step: writes the export map as JSON (`node codemods/cli.mjs export-map <vanguardRoot> --out <file>`). */
export const writeExportMap = (vanguardRoot, file = DEFAULT_EXPORT_MAP_JSON) => {
  const { map, ambiguous, rootOnly } = buildExportMap(vanguardRoot);
  fs.writeFileSync(
    file,
    `${JSON.stringify({ map: Object.fromEntries(map), ambiguous: [...ambiguous], rootOnly: [...rootOnly] }, null, 2)}\n`,
  );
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
  };
};

const isRoot = (spec, packageNames) => packageNames.includes(spec);

/**
 * @param {{ map: Map<string,string>, ambiguous: Set<string> }} exportMap
 * @param {{ packageNames?: string[], to?: string }} options `to`: prefix of the emitted subpath imports
 *   (default `@rankingcoach/vanguard`; a TS `paths` alias like `vanguard/*` that maps onto files does not
 *   read package.json `exports`, so it cannot resolve `vanguard/Select`).
 */
export const createTransform =
  (exportMap, { packageNames = DEFAULT_PACKAGE_NAMES, to = '@rankingcoach/vanguard' } = {}) =>
  (file, text, report) => {
    if (!packageNames.some((p) => text.includes(p))) return text;
    const sf = parse(file, text);
    const edits = [];
    const visit = (node) => {
      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
        const spec = node.moduleSpecifier.text;
        const line = lineOf(text, node.getStart(sf));
        if (isRoot(spec, packageNames)) handleImport(node, line);
        else if (packageNames.some((p) => spec.startsWith(`${p}/dist/`))) handleDeepImport(node, line, spec);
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
        report.skip(file, lineOf(text, node.getStart(sf)), 'dynamic-import-of-root');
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

    // `vanguard/dist/types/…` (W3 spike): its names move by the same name map; with none mappable it stays a skip.
    const handleDeepImport = (node, line, spec) => {
      const clause = node.importClause;
      const elements = clause && !clause.name && clause.namedBindings && ts.isNamedImports(clause.namedBindings)
        ? clause.namedBindings.elements
        : [];
      const mappable = elements.some((el) => exportMap.map.has((el.propertyName ?? el.name).text));
      if (!mappable) return report.skip(file, line, 'deep-dist-import', spec);
      rewriteNamed(node, line, elements, clause.isTypeOnly ? 'import type' : 'import', 'deep-dist-import');
    };

    const rewriteNamed = (node, line, elements, kw, residualReason) => {
      const quote = text[node.moduleSpecifier.getStart(sf)];
      const groups = new Map();
      const residual = [];
      for (const el of elements) {
        const imported = (el.propertyName ?? el.name).text;
        const specText = el.getText(sf);
        const sub = exportMap.map.get(imported);
        if (sub) groups.set(sub, [...(groups.get(sub) ?? []), specText]);
        else {
          residual.push(specText);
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
