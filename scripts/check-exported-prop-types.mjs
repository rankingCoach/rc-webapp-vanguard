#!/usr/bin/env node
/**
 * Consumer prop-type contract gate (watchdog 2026-11-29, after rc-webapp's consumer tsc found narrowed StyledSVG props).
 * For every value export of the baseline package that is a React component, the baseline props type
 * (React.ComponentProps<typeof X>, which covers forwardRef/memo and erases generics) must stay assignable to head's,
 * and head's props must not gain a non-string index signature (e.g. `data-${string}`: it makes a consumer's own props
 * interface unassignable). Removed exports and baseline `any` exports fail unless allow-listed (owner-ordered changes).
 * `allow.changed` (A's spec 2026-12-04) allows one kind only: a per-prop "type not assignable" detail, matched
 * exactly by { prop, before, after } (typeToString without truncation). A component's narrowing is allowed only when
 * EVERY detail matches an entry; a removed prop, optional -> required, a new required prop, a new index signature and
 * "props not assignable" have no allow path. An entry the comparison does not produce is stale (a finding).
 *
 * Baseline: the published package pinned in agentic-plans/mui-upgrade-gates/baseline/exported-prop-types.json,
 * fetched with `npm pack` into a cache and verified by tarball sha256 (frozen; never re-pointed silently).
 *
 * Usage: node scripts/check-exported-prop-types.mjs [headTypesEntry]
 *   default head: <repo>/dist/types/index.d.ts (built). Exit 1 on any finding, 2 on setup errors.
 *   The WordPress gate supplies its own pinned entry and checks existing prop types in both directions. It includes
 *   exported props types and resolves the source entry with the project's path aliases (no build required).
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const ts = require(path.join(ROOT, 'node_modules/typescript5'));
// PROP_TYPES_CONFIG selects the gate; PROP_TYPES_BASELINE_ENTRY supplies fake declarations for self-tests.
const config = JSON.parse(
  fs.readFileSync(
    process.env.PROP_TYPES_CONFIG ?? path.join(ROOT, 'agentic-plans/mui-upgrade-gates/baseline/exported-prop-types.json'),
    'utf8',
  ),
);
const headEntry = path.resolve(process.argv[2] ?? path.join(ROOT, 'dist/types/index.d.ts'));
if (!fs.existsSync(headEntry)) {
  console.error(`missing head types entry: ${headEntry}`);
  process.exit(2);
}

const { package: pkg, version, sha256, entry = 'dist/types/index.d.ts' } = config.baseline;
const cache = path.join(os.tmpdir(), 'vanguard-prop-type-baseline', sha256);
const baselineEntry = process.env.PROP_TYPES_BASELINE_ENTRY ?? path.join(cache, 'package', entry);
if (!fs.existsSync(baselineEntry)) {
  fs.mkdirSync(cache, { recursive: true });
  const out = execFileSync(
    'npm',
    ['pack', `${pkg}@${version}`, '--registry=https://registry.npmjs.org', '--pack-destination', cache, '--silent'],
    { encoding: 'utf8' },
  ).trim();
  const tgz = path.join(cache, out.split('\n').pop());
  const digest = crypto.createHash('sha256').update(fs.readFileSync(tgz)).digest('hex');
  if (digest !== sha256) {
    console.error(`baseline sha256 mismatch: ${digest} (expected ${sha256})`);
    process.exit(2);
  }
  execFileSync('tar', ['-xzf', tgz, '-C', cache]);
}

const sourceConfigPath = config.sourceTsconfig && path.resolve(ROOT, config.sourceTsconfig);
const sourceOptions = sourceConfigPath
  ? ts.getParsedCommandLineOfConfigFile(sourceConfigPath, {}, {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
        throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
      },
    }).options
  : {};
const sourcePaths = Object.fromEntries(
  Object.entries(sourceOptions.paths ?? {}).map(([alias, targets]) => [
    alias,
    targets.map((target) => path.resolve(sourceOptions.baseUrl ?? path.dirname(sourceConfigPath), target)),
  ]),
);
const options = {
  ...sourceOptions,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  jsx: ts.JsxEmit.ReactJSX,
  strict: true,
  strictFunctionTypes: true,
  strictNullChecks: true,
  skipLibCheck: true,
  noEmit: true,
  baseUrl: '/',
  paths: {
    ...sourcePaths,
    BASELINE: [baselineEntry],
    HEAD: [headEntry],
    '*': [path.join(ROOT, 'node_modules/@types/*'), path.join(ROOT, 'node_modules/*')],
  },
  types: [],
};
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'vanguard-prop-types-'));

// Pass 1: value export names.
const namesFile = path.join(work, 'names.ts');
fs.writeFileSync(namesFile, "import * as Old from 'BASELINE';\nimport * as New from 'HEAD';\nexport { Old, New };\n");
let program = ts.createProgram([namesFile], options);
let checker = program.getTypeChecker();
const moduleExports = (sf, name) => {
  const imp = sf.statements.find((s) => ts.isImportDeclaration(s) && s.importClause.namedBindings.name.text === name);
  const mod = checker.getAliasedSymbol(checker.getSymbolAtLocation(imp.importClause.namedBindings.name));
  return new Map(
    checker.getExportsOfModule(mod).map((symbol) => [
      symbol.name,
      symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol,
    ]),
  );
};
const isValue = (symbol) => !!(symbol?.flags & ts.SymbolFlags.Value);
const isPropsType = (name, symbol) => config.strictProps && /Props$/.test(name) && !!(symbol?.flags & ts.SymbolFlags.Type);
const typeReference = (namespace, name, symbol) => {
  const arity = symbol.declarations?.find((declaration) => declaration.typeParameters?.length)?.typeParameters.length;
  return `${namespace}.${name}${arity ? `<${Array(arity).fill('any').join(', ')}>` : ''}`;
};
let sf = program.getSourceFile(namesFile);
const baselineExports = moduleExports(sf, 'Old');
const headExports = moduleExports(sf, 'New');
const baselineNames = [...baselineExports]
  .filter(([name, symbol]) => (isValue(symbol) && (config.strictProps || /^[A-Z]/.test(name))) || isPropsType(name, symbol))
  .map(([name]) => name);
const headNames = new Set(
  [...headExports]
    .filter(([name, symbol]) => isValue(symbol) || (!isValue(baselineExports.get(name)) && isPropsType(name, symbol)))
    .map(([name]) => name),
);

const changedAllow = config.allow.changed ?? {};
// allow.removedProps (5.0, D8: renamed props are removed, no aliases): { Component: [{ prop, reason }] }.
const removedPropsAllow = config.allow.removedProps ?? {};
for (const [n, entries] of Object.entries(removedPropsAllow)) {
  if (!Array.isArray(entries) || entries.some((e) => ['prop', 'reason'].some((k) => typeof e?.[k] !== 'string' || !e[k]))) {
    console.error(`allow.removedProps.${n}: expected [{ prop, reason }] with non-empty strings (setup error)`);
    process.exit(2);
  }
}
for (const [n, entries] of Object.entries(changedAllow)) {
  const bad =
    !Array.isArray(entries) ||
    entries.some((e) => ['prop', 'before', 'after', 'reason'].some((k) => typeof e?.[k] !== 'string' || !e[k]));
  if (bad) {
    console.error(`allow.changed.${n}: expected [{ prop, before, after, reason }] with non-empty strings (setup error)`);
    process.exit(2);
  }
}

// Pass 2: props aliases. For a component with allow.changed entries also OA_/NA_: its props without the allowed ones,
// so a fully matched component must still be assignable outside the allowed changes (A's review 2026-12-04).
const lines = [
  "import type React from 'react';",
  "import * as Old from 'BASELINE';",
  "import * as New from 'HEAD';",
  "type CP<C> = 0 extends 1 & C ? 'ANY' : C extends React.JSXElementConstructor<any> ? React.ComponentProps<C> : 'NOT';",
  // Distributive: a plain Omit over a union of props keeps only the common keys and erases the union.
  'type DOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;',
];
for (const n of baselineNames) {
  if (headNames.has(n)) {
    const oldSymbol = baselineExports.get(n);
    const typeOf = (namespace, symbol) =>
      isValue(oldSymbol) ? `CP<typeof ${namespace}.${n}>` : typeReference(namespace, n, symbol);
    lines.push(`export type O_${n} = ${typeOf('Old', oldSymbol)}; export type N_${n} = ${typeOf('New', headExports.get(n))};`);
  }
  if (headNames.has(n) && (changedAllow[n] || removedPropsAllow[n])) {
    const props = [...(changedAllow[n] ?? []), ...(removedPropsAllow[n] ?? [])].map((e) => JSON.stringify(e.prop));
    const keys = [...new Set(props)].join(' | ');
    lines.push(`export type OA_${n} = DOmit<O_${n}, ${keys}>; export type NA_${n} = DOmit<N_${n}, ${keys}>;`);
  }
}
const propsFile = path.join(work, 'props.ts');
fs.writeFileSync(propsFile, lines.join('\n'));
program = ts.createProgram([propsFile], options);
checker = program.getTypeChecker();
sf = program.getSourceFile(propsFile);
const setup = ts
  .getPreEmitDiagnostics(program, sf)
  .filter((d) => d.file && d.file.fileName === propsFile)
  .map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' '));
if (setup.length) {
  console.error(`probe does not compile (setup error):\n  ${setup.slice(0, 5).join('\n  ')}`);
  process.exit(2);
}
const alias = new Map();
for (const st of sf.statements) if (ts.isTypeAliasDeclaration(st)) alias.set(st.name.text, checker.getTypeAtLocation(st.name));
const typeText = (t) => checker.typeToString(t, undefined, ts.TypeFormatFlags.NoTruncation);
const changedKey = (n, d) => JSON.stringify([n, d.prop, d.before, d.after]);
const producedRemoved = new Set();
const producedChanged = new Set();
const renderDetail = (d) =>
  d.kind === 'type' ? `${d.prop}: ${d.before} -> ${d.after}` : d.kind === 'removed' ? `${d.prop}: removed` : d.text;
const literal = (t, s) => t.isStringLiteral() && t.value === s;
const variants = (t) => (t.isUnion() ? t.types : [t]);
// The checker encodes symbol-keyed members as __@name@id. They are never named JSX props.
const isNamedProp = (name) => name !== 'key' && !/^__@.+@\d+$/.test(name);
const extraIndex = (t) => checker.getIndexInfosOfType(t).filter((i) => !(i.keyType.flags & ts.TypeFlags.String));

const findings = [];
const allowed = [];
let compatible = 0;
for (const n of baselineNames) {
  if (!headNames.has(n)) {
    (config.allow.removed[n] ? allowed : findings).push(`${n}: export removed`);
    continue;
  }
  const op = alias.get(`O_${n}`);
  const np = alias.get(`N_${n}`);
  if (literal(op, 'NOT')) continue; // not a component in the baseline (enum, service, constant, class)
  if (literal(op, 'ANY')) {
    (config.allow.wasAny[n] ? allowed : findings).push(`${n}: baseline export was any (now typed)`);
    continue;
  }
  if (literal(np, 'NOT') || literal(np, 'ANY')) {
    findings.push(`${n}: head export is ${literal(np, 'ANY') ? 'any' : 'no longer a component'}`);
    continue;
  }
  const details = [];
  // A removed prop is a consumer break even when the props stay assignable (an optional prop removed keeps them
  // assignable, but JSX rejects the old attribute), so it is checked on its own.
  const removed = new Set();
  const headVariants = variants(np);
  for (const oldVariant of variants(op)) {
    // Match compatible variants by shape, including their discriminants, rather than by order in the union.
    const compatibleVariants = headVariants.filter((headVariant) => checker.isTypeAssignableTo(oldVariant, headVariant));
    const candidates = compatibleVariants.length ? compatibleVariants : headVariants;
    for (const { name } of checker.getPropertiesOfType(oldVariant)) {
      if (isNamedProp(name) && !candidates.some((headVariant) => checker.getPropertyOfType(headVariant, name))) {
        removed.add(name);
      }
    }
  }
  for (const prop of removed) details.push({ kind: 'removed', prop });
  const newIndex = extraIndex(np);
  if (newIndex.length && !extraIndex(op).length) {
    details.push({ text: `new index signature [${newIndex.map((i) => checker.typeToString(i.keyType)).join(', ')}]` });
  }
  const propsAssignable = checker.isTypeAssignableTo(op, np);
  if (!propsAssignable || config.strictProps) {
    for (const prop of checker.getPropertiesOfType(op)) {
      if (!isNamedProp(prop.name)) continue;
      const headProp = checker.getPropertyOfType(np, prop.name);
      if (!headProp) continue; // listed above
      const oldOptional = !!(prop.flags & ts.SymbolFlags.Optional);
      const newOptional = !!(headProp.flags & ts.SymbolFlags.Optional);
      if (oldOptional && !newOptional) details.push({ text: `${prop.name}: optional -> required` });
      if (config.strictProps && !oldOptional && newOptional) details.push({ text: `${prop.name}: required -> optional` });
      const ot = checker.getTypeOfSymbol(prop);
      const nt = checker.getTypeOfSymbol(headProp);
      const anyChanged = !!(ot.flags & ts.SymbolFlags.Any) !== !!(nt.flags & ts.SymbolFlags.Any);
      if (
        !checker.isTypeAssignableTo(ot, nt) ||
        (config.strictProps && (anyChanged || !checker.isTypeAssignableTo(nt, ot)))
      ) {
        details.push({ kind: 'type', prop: prop.name, before: typeText(ot), after: typeText(nt) });
      }
    }
    for (const prop of checker.getPropertiesOfType(np)) {
      if (isNamedProp(prop.name) && !(prop.flags & ts.SymbolFlags.Optional) && !checker.getPropertyOfType(op, prop.name)) {
        details.push({ text: `${prop.name}: new required prop` });
      }
    }
    if (!details.length && !propsAssignable) details.push({ text: 'props not assignable' });
    else if (!details.length && config.strictProps && !checker.isTypeAssignableTo(np, op)) {
      details.push({ text: 'props not mutually assignable' });
    }
  }
  const entries = changedAllow[n] ?? [];
  const removedEntries = removedPropsAllow[n] ?? [];
  const matches = (d) =>
    (d.kind === 'type' && entries.some((e) => e.prop === d.prop && e.before === d.before && e.after === d.after)) ||
    (d.kind === 'removed' && removedEntries.some((e) => e.prop === d.prop));
  for (const d of details) {
    if (d.kind === 'type' && matches(d)) producedChanged.add(changedKey(n, d));
    if (d.kind === 'removed' && matches(d)) producedRemoved.add(JSON.stringify([n, d.prop]));
  }
  const unmatched = details.filter((d) => !matches(d));
  if (!details.length) compatible += 1;
  else if (unmatched.length) findings.push(`${n}: ${unmatched.map(renderDetail).join('; ')}`);
  else if (!checker.isTypeAssignableTo(alias.get(`OA_${n}`), alias.get(`NA_${n}`))) {
    findings.push(`${n}: props not assignable outside the allowed changes`);
  } else for (const d of details) allowed.push(`${n}.${renderDetail(d)}`);
}
const staleAllow = [
  ...Object.keys(config.allow.removed).filter((n) => headNames.has(n)),
  ...Object.keys(config.allow.wasAny).filter((n) => !baselineNames.includes(n)),
];
for (const n of staleAllow) findings.push(`${n}: stale allow-list entry`);
for (const [n, entries] of Object.entries(removedPropsAllow)) {
  for (const e of entries) {
    if (!producedRemoved.has(JSON.stringify([n, e.prop]))) findings.push(`${n}.${e.prop}: stale allow-list entry (removed)`);
  }
}
for (const [n, entries] of Object.entries(changedAllow)) {
  for (const e of entries) {
    if (!producedChanged.has(changedKey(n, e))) {
      findings.push(`${n}.${e.prop}: stale allow-list entry (changed: ${e.before} -> ${e.after})`);
    }
  }
}

console.log(`baseline ${pkg}@${version} vs ${path.relative(ROOT, headEntry) || headEntry}`);
console.log(`components compatible: ${compatible}; allowed (owner-ordered): ${allowed.length}; findings: ${findings.length}`);
for (const a of allowed) console.log(`  allowed  ${a}`);
for (const f of findings) console.log(`  NARROWED ${f}`);
fs.rmSync(work, { recursive: true, force: true });
process.exit(findings.length ? 1 : 0);
