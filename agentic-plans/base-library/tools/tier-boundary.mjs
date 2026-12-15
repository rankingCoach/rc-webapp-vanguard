#!/usr/bin/env node
/**
 * Tier boundary gate (base-library plan 05 §2, gate BL-G4). Reads the tier manifest `src/tiers.json` and the import
 * graph of the production files under `src/`, and lists every import that crosses a tier the wrong way.
 *
 * ── The manifest (`src/tiers.json`) ────────────────────────────────────────────────────────────────────────────────
 *   {
 *     "version": 1,
 *     "folders": {                          one entry per direct child folder of src/primitives, src/core, src/common
 *       "<root>/<Name>": {
 *         "tier": "engine" | "primitives" | "core" | "common",
 *         "infrastructure": true,           optional, tier core only: providers, services and internals that every
 *                                           tier may import (plan 05 §1 "Infrastructure")
 *         "integration": ["<package>", …],  optional: the third-party packages this folder may import beyond its
 *                                           tier's list (plan 03 §7 policy; plan 05 §1 "integration")
 *         "note": "…"                       optional: why, when the tier is a judgement (see BL/tiers-review.md)
 *       }
 *     },
 *     "shared": {                           one entry per production code file of the shared roots
 *       "<root>/<path with extension>": "pure" | "host"
 *     }
 *   }
 *   Tiers, lowest first: engine < primitives < core < common. `pure` shared files may be imported from any tier;
 *   `host` files know rankingCoach (translation, window.store, URL rewriting, services, the asset map) and may be
 *   imported only from `common` (later: from `src/rc`, or through a capability, plan 03 §3).
 *   Later milestones generate from this file: the lean entries `@rankingcoach/vanguard/primitives/<Name>` and
 *   `…/core/<Name>` (every folder whose tier is `primitives` or `core`, infrastructure excluded), the import-cost
 *   cases of plan 02 and the theme contract of plan 04. Keep the format additive.
 *
 * ── Rules (entry prefix) ──────────────────────────────────────────────────────────────────────────────────────────
 *   engine-up       an engine file imports a tiered folder above the engine
 *   primitives-up   a primitive imports a core folder that is not infrastructure, or a common folder
 *   core-up         a core folder imports a common folder
 *   below-common    a folder below common imports a common folder (one entry per folder, its common targets listed)
 *   cycle           two tiered folders import each other (one entry per pair; the first importing file each way)
 *   third-party     a package the folder's tier may not import (engine and primitives: react, react-dom, imask,
 *                   react-imask; core adds date-fns; `integration` adds its own; common is not limited), imported by
 *                   the folder itself or reached through the shared files it imports (`… via <shared file>`)
 *   host            a folder below common imports a `host` shared file
 *   shared-up       a `pure` shared file imports a tiered folder other than the engine or infrastructure (so it is not
 *                   tier-neutral)
 *   outside         a folder below common imports a src/ module outside the tiered and shared roots (test harness,
 *                   app loaders)
 *   unresolved      an internal specifier resolves to nothing, or an import()/require() has a non-literal target
 *   An edge that imports only types still counts and carries the suffix ` (type)`. Production files are the modules
 *   reachable from the build entries (`entryFilesOf`); stories, specs, fixtures and unexported folders are not.
 *   Cycles are two-way pairs of folders; longer loops are not listed.
 *
 * Manifest problems (`manifestProblems`, always fatal): a tiered folder without an entry, an entry for a folder that
 * does not exist, a production shared file without a class, a class for a file that does not exist, an unknown tier
 * or class, an engine entry outside src/primitives, infrastructure outside tier core, a `pure` file whose value
 * imports reach a `host` file through other shared files.
 *
 * Usage:
 *   node agentic-plans/base-library/tools/tier-boundary.mjs [--root <dir>] [--out <file.json>] [--check [baseline.json]] [--list]
 *     Prints a table of violations per rule and exits 1 on a manifest problem. --out writes the baseline format
 *     { counts, entries }; --list prints every entry; --check (binding from M3) also exits 1 on any entry that is not in
 *     the baseline (default agentic-plans/base-library/baseline/tier-boundary.json) and reports entries that no longer occur.
 *   Regenerate the baseline: node agentic-plans/base-library/tools/tier-boundary.mjs --out agentic-plans/base-library/baseline/tier-boundary.json
 * The spec (scripts/_tier-boundary.spec.ts) holds the manifest complete and the baseline exactly reproducible.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { pathsOf } from '../../../scripts/common-boundary.mjs';
import { commonEntries } from '../../../scripts/common-subpaths.mjs';

const ts = createRequire(import.meta.url)('typescript5');

export const TIERS = ['engine', 'primitives', 'core', 'common'];
/** Direct children of these folders are tiered units. */
export const TIERED_ROOTS = ['primitives', 'core', 'common'];
/** Every production code file of these folders has a `pure` / `host` class (`../config` is <root>/config). */
export const SHARED_ROOTS = ['helpers', 'custom-hooks', 'services', 'stores', 'vanguard-config', 'styles', '../config'];
const sharedRootOf = (srcRel) => SHARED_ROOTS.find((sharedRoot) => srcRel.startsWith(`${sharedRoot}/`));

/** Third-party packages each tier may import (plan 03 §7 policy). `common` is not limited. */
export const ALLOWED_PACKAGES = {
  engine: ['react', 'react-dom', 'imask', 'react-imask'],
  primitives: ['react', 'react-dom', 'imask', 'react-imask'],
  core: ['react', 'react-dom', 'imask', 'react-imask', 'date-fns'],
};

const CODE_FILE = /\.(tsx?|mts|cts|jsx?|mjs|cjs)$/;
const CODE_EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'];
const CANDIDATE_SUFFIXES = ['', ...CODE_EXTENSIONS, ...CODE_EXTENSIONS.map((extension) => `/index${extension}`)];

const toPosix = (p) => p.split(path.sep).join('/');

const scriptKindOf = (fileName) =>
  fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : fileName.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JSX;
const literalText = (node) =>
  node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) ? node.text : null;

/**
 * Every import of a module, with whether it brings only types: `{ specifier, typeOnly }[]`, plus the import()/require()
 * calls whose target is not a literal (`dynamic`). Same import forms as common-boundary.mjs `analyseImports`.
 */
export const parseImports = (source, fileName = 'module.tsx') => {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, false, scriptKindOf(fileName));
  const found = new Map();
  const dynamic = [];
  const add = (specifier, typeOnly) => {
    if (!specifier) return;
    found.set(specifier, (found.get(specifier) ?? true) && typeOnly);
  };
  const visit = (node) => {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      const typeOnly =
        !!clause &&
        (clause.isTypeOnly ||
          (!clause.name &&
            !!clause.namedBindings &&
            ts.isNamedImports(clause.namedBindings) &&
            clause.namedBindings.elements.length > 0 &&
            clause.namedBindings.elements.every((element) => element.isTypeOnly)));
      add(literalText(node.moduleSpecifier), typeOnly);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      const typeOnly =
        node.isTypeOnly ||
        (!!node.exportClause &&
          ts.isNamedExports(node.exportClause) &&
          node.exportClause.elements.length > 0 &&
          node.exportClause.elements.every((element) => element.isTypeOnly));
      add(literalText(node.moduleSpecifier), typeOnly);
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      add(literalText(node.moduleReference.expression), node.isTypeOnly);
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      add(literalText(node.argument.literal), true);
    } else if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const kind =
        callee.kind === ts.SyntaxKind.ImportKeyword
          ? 'import'
          : ts.isIdentifier(callee) && callee.text === 'require'
            ? 'require'
            : null;
      if (kind) {
        const text = literalText(node.arguments[0]);
        if (text) add(text, false);
        else dynamic.push(`${kind}(${node.arguments.map((arg) => arg.getText(file)).join(', ')})`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return { imports: [...found].map(([specifier, typeOnly]) => ({ specifier, typeOnly })), dynamic };
};

const aliasBases = (root, paths, specifier) => {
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

/** `@scope/name/x` → `@scope/name`, `name/x` → `name`; `node:` built-ins → null. */
export const packageOf = (specifier) => {
  if (specifier.startsWith('node:')) return null;
  const parts = specifier.split('/');
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
};

/**
 * Where a specifier points: `{ file }` (absolute) for a code module, `{ asset: true }`, `{ unresolved: true }`, or
 * `{ package }` for a third-party import.
 */
const resolveSpecifier = (root, paths, fromFile, specifier) => {
  const bare = specifier.replace(/\?.*$/, '');
  const bases = bare.startsWith('.') ? [path.resolve(path.dirname(fromFile), bare)] : aliasBases(root, paths, bare);
  if (!bases) {
    const name = packageOf(bare);
    return name ? { package: name } : { builtin: true };
  }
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

/** The library build's entry modules (vite.config.lib.ts, vite.config.wordpress.ts), src-relative. */
export const entryFilesOf = (rootArg) => {
  const root = path.resolve(rootArg);
  const out = ['index.ts', 'index-wordpress.ts'].filter((file) => fs.existsSync(path.join(root, 'src', file)));
  for (const file of Object.values(commonEntries(root))) out.push(file.replace(/^src\//, ''));
  return [...new Set(out)].sort();
};

/**
 * The import graph of the production files: every module under <root>/src reachable from the build entries
 * (`entryFilesOf`) through static imports, re-exports, type imports and literal import()/require(). Stories, specs,
 * fixtures and the test harness are therefore out unless shipped code imports them.
 *   Map<srcRel, { internal: [{ target: srcRel, specifier, typeOnly }], packages: [{ name, specifier, typeOnly }],
 *                 unresolved: [string] }>
 * srcRel is the path relative to src/, posix, with extension.
 */
export const buildGraph = (rootArg, entries = entryFilesOf(rootArg)) => {
  const root = path.resolve(rootArg);
  const src = path.join(root, 'src');
  const paths = pathsOf(root);
  const files = new Map();
  const queue = [...entries];
  while (queue.length) {
    const srcRel = queue.shift();
    if (files.has(srcRel)) continue;
    const full = path.join(src, srcRel);
    const { imports, dynamic } = parseImports(fs.readFileSync(full, 'utf8'), full);
    const node = { internal: [], packages: [], unresolved: [...dynamic] };
    for (const { specifier, typeOnly } of imports) {
      const target = resolveSpecifier(root, paths, full, specifier);
      if (target.file) {
        const rel = toPosix(path.relative(src, target.file));
        // <root>/config is part of the graph (API keys, breakpoints); nothing else outside src/ is
        if (rel.startsWith('..') && !rel.startsWith('../config/')) continue;
        node.internal.push({ target: rel, specifier, typeOnly });
        if (!files.has(rel)) queue.push(rel);
      } else if (target.package) node.packages.push({ name: target.package, specifier, typeOnly });
      else if (target.unresolved) node.unresolved.push(specifier);
    }
    files.set(srcRel, node);
  }
  return files;
};

/**
 * The unit a src-relative file belongs to: its folder for the tiered roots (`core/Button`, `primitives/react`), the
 * file itself for the shared roots (`helpers/x.ts`, `../config/apiKeys.ts`), else `src:<path>` (outside the model).
 */
export const unitOf = (srcRel) => {
  const parts = srcRel.split('/');
  if (TIERED_ROOTS.includes(parts[0]) && parts.length > 2) return `${parts[0]}/${parts[1]}`;
  if (sharedRootOf(srcRel)) return srcRel;
  return `src:${srcRel}`;
};

/** True when the directory holds at least one file, at any depth. */
const holdsAFile = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).some((entry) =>
    entry.isDirectory() ? holdsAFile(path.join(dir, entry.name)) : true,
  );

/**
 * Direct child folders of the tiered roots, as `<root>/<Name>`. A directory with no file in it is not a folder: git
 * does not track it, so it exists in one checkout and not in a fresh one (an empty `src/core/ChromaSquare` was left in
 * the main checkout; the gate on the packed archive runs in a fresh worktree).
 */
export const tieredFolders = (rootArg) => {
  const src = path.join(path.resolve(rootArg), 'src');
  const out = [];
  for (const tieredRoot of TIERED_ROOTS) {
    const dir = path.join(src, tieredRoot);
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory() && holdsAFile(path.join(dir, entry.name))) out.push(`${tieredRoot}/${entry.name}`);
    }
  }
  return out.sort();
};

/** Production code files of the shared roots (reachable from the build entries), src-relative. */
export const sharedFiles = (graph) => [...graph.keys()].filter((srcRel) => sharedRootOf(srcRel)).sort();

export const readManifest = (rootArg) =>
  JSON.parse(fs.readFileSync(path.join(path.resolve(rootArg), 'src', 'tiers.json'), 'utf8'));

/** Manifest completeness: folders and shared files missing from it, and entries that name nothing. */
export const manifestProblems = (rootArg, manifest = readManifest(rootArg), graph = buildGraph(rootArg)) => {
  const src = path.join(path.resolve(rootArg), 'src');
  const folders = tieredFolders(rootArg);
  const files = sharedFiles(graph);
  const named = Object.keys(manifest.folders ?? {});
  const namedShared = Object.keys(manifest.shared ?? {});
  const problems = [];
  for (const folder of folders) if (!named.includes(folder)) problems.push(`no manifest entry: ${folder}`);
  for (const folder of named) if (!folders.includes(folder)) problems.push(`manifest names a missing folder: ${folder}`);
  for (const file of files) if (!namedShared.includes(file)) problems.push(`no manifest class: ${file}`);
  // A class for a file the entries do not reach (yet) is allowed; a class for a file that does not exist is not.
  for (const file of namedShared) if (!fs.existsSync(path.join(src, file))) problems.push(`manifest names a missing file: ${file}`);
  for (const [folder, entry] of Object.entries(manifest.folders ?? {})) {
    if (!TIERS.includes(entry.tier)) problems.push(`unknown tier "${entry.tier}": ${folder}`);
    if (folder.startsWith('primitives/') && entry.tier !== 'engine') problems.push(`src/primitives is the engine: ${folder}`);
    if (entry.tier === 'engine' && !folder.startsWith('primitives/')) problems.push(`engine outside src/primitives: ${folder}`);
    if (entry.infrastructure && entry.tier !== 'core') problems.push(`infrastructure must be tier core: ${folder}`);
  }
  for (const [file, cls] of Object.entries(manifest.shared ?? {})) {
    if (cls !== 'pure' && cls !== 'host') problems.push(`unknown class "${cls}": ${file}`);
  }
  // A `pure` file must not reach a `host` file through other shared files (value imports): it would carry the host in.
  const reachHost = hostReach(graph, manifest.shared ?? {});
  for (const file of files) {
    if (manifest.shared?.[file] !== 'pure') continue;
    const hit = reachHost(file);
    if (hit) problems.push(`pure file reaches a host file: ${file} ~> ${hit}`);
  }
  return problems;
};

/** For a shared file: the first `host` shared file its value imports reach through other shared files, or null. */
const hostReach = (graph, shared) => (start) => {
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length) {
    const srcRel = queue.shift();
    for (const edge of graph.get(srcRel)?.internal ?? []) {
      if (edge.typeOnly || !shared[edge.target] || seen.has(edge.target)) continue;
      if (shared[edge.target] === 'host') return edge.target;
      seen.add(edge.target);
      queue.push(edge.target);
    }
  }
  return null;
};

const rank = (tier) => TIERS.indexOf(tier);

/** Every violation, as sorted strings. See the rule list at the top of this file. */
export const scanTiers = (rootArg, manifest = readManifest(rootArg), graph = buildGraph(rootArg)) => {
  const folders = manifest.folders ?? {};
  const shared = manifest.shared ?? {};
  const entries = new Set();
  const tierOfUnit = (unit) => folders[unit]?.tier;
  const suffix = (typeOnly) => (typeOnly ? ' (type)' : '');

  // (from folder, to folder) → the importing file named in a cycle entry: the first file with a value import, else the
  // first with a type import
  const folderEdges = new Map();
  const noteFolderEdge = (from, to, file, typeOnly) => {
    const key = `${from}\u0000${to}`;
    const previous = folderEdges.get(key);
    const better =
      !previous || (previous.typeOnly && !typeOnly) || (previous.typeOnly === typeOnly && file < previous.file);
    if (better) folderEdges.set(key, { file, typeOnly });
  };

  // third-party packages a shared file reaches through value imports of shared files (a full walk per file, cached)
  const packageMemo = new Map();
  const packagesOf = (start) => {
    if (packageMemo.has(start)) return packageMemo.get(start);
    const out = new Set();
    const seen = new Set();
    const stack = [start];
    while (stack.length) {
      const srcRel = stack.pop();
      if (seen.has(srcRel)) continue;
      seen.add(srcRel);
      const node = graph.get(srcRel);
      for (const p of node?.packages ?? []) if (!p.typeOnly) out.add(p.name);
      for (const edge of node?.internal ?? []) if (!edge.typeOnly && shared[edge.target]) stack.push(edge.target);
    }
    packageMemo.set(start, out);
    return out;
  };
  const viaPackages = new Map();

  for (const [srcRel, node] of graph) {
    const unit = unitOf(srcRel);
    const tier = tierOfUnit(unit);
    const file = `src/${srcRel}`;

    // shared-up: a `pure` shared file that imports a tiered folder other than the engine and infrastructure
    if (shared[srcRel] === 'pure') {
      for (const edge of node.internal) {
        const targetUnit = unitOf(edge.target);
        const targetTier = tierOfUnit(targetUnit);
        if (targetTier && targetTier !== 'engine' && !folders[targetUnit]?.infrastructure) {
          entries.add(`shared-up ${file} -> src/${edge.target}${suffix(edge.typeOnly)}`);
        }
      }
    }

    if (!tier) continue;
    const entry = folders[unit];

    for (const call of node.unresolved) entries.add(`unresolved ${file} -> ${call}`);

    const allowed = new Set([...(ALLOWED_PACKAGES[tier] ?? []), ...(entry.integration ?? [])]);
    if (tier !== 'common') {
      for (const { name, typeOnly } of node.packages) {
        if (!allowed.has(name)) entries.add(`third-party ${unit} (${tier}): ${name}${suffix(typeOnly)}`);
      }
      // packages a shared file brings in (value imports through shared files): one entry per folder and package,
      // naming the first shared file (in sort order) that the folder imports and that reaches it
      for (const edge of node.internal) {
        if (edge.typeOnly || !shared[edge.target]) continue;
        for (const name of packagesOf(edge.target)) {
          if (allowed.has(name)) continue;
          const key = `${unit}\u0000${name}`;
          const via = `src/${edge.target}`;
          if (!viaPackages.has(key) || via < viaPackages.get(key).via) viaPackages.set(key, { unit, tier, name, via });
        }
      }
    }

    for (const edge of node.internal) {
      const targetUnit = unitOf(edge.target);
      const targetTier = tierOfUnit(targetUnit);
      const target = `src/${edge.target}`;
      const tail = `${suffix(edge.typeOnly)}`;
      if (targetUnit !== unit && targetTier) {
        noteFolderEdge(unit, targetUnit, file, edge.typeOnly);
        const up = rank(targetTier) > rank(tier);
        const targetInfra = !!folders[targetUnit]?.infrastructure;
        if (tier === 'engine' && up) entries.add(`engine-up ${file} -> ${target}${tail}`);
        if (tier === 'primitives' && up && !(targetTier === 'core' && targetInfra)) {
          entries.add(`primitives-up ${file} -> ${target}${tail}`);
        }
        if (tier === 'core' && targetTier === 'common') entries.add(`core-up ${file} -> ${target}${tail}`);
      }
      if (tier !== 'common') {
        if (shared[edge.target] === 'host') entries.add(`host ${file} -> ${target}${tail}`);
        if (targetUnit.startsWith('src:')) entries.add(`outside ${file} -> ${target}${tail}`);
      }
    }
  }

  for (const { unit, tier, name, via } of viaPackages.values()) entries.add(`third-party ${unit} (${tier}): ${name} via ${via}`);

  // below-common: folder-level summary (one entry per folder below common that imports a common folder)
  const belowCommon = new Map();
  for (const [key] of folderEdges) {
    const [from, to] = key.split('\u0000');
    if (tierOfUnit(from) !== 'common' && tierOfUnit(to) === 'common') {
      if (!belowCommon.has(from)) belowCommon.set(from, new Set());
      belowCommon.get(from).add(to);
    }
  }
  for (const [from, targets] of belowCommon) entries.add(`below-common ${from} -> ${[...targets].sort().join(', ')}`);

  for (const [key, forward] of folderEdges) {
    const [a, b] = key.split('\u0000');
    if (a >= b) continue;
    const backward = folderEdges.get(`${b}\u0000${a}`);
    if (!backward) continue;
    const typeOnly = forward.typeOnly || backward.typeOnly;
    entries.add(`cycle ${a} <-> ${b} (${forward.file} / ${backward.file})${typeOnly ? ' (type)' : ''}`);
  }

  return [...entries].sort();
};

export const RULES = [
  'engine-up',
  'primitives-up',
  'core-up',
  'below-common',
  'cycle',
  'third-party',
  'host',
  'shared-up',
  'outside',
  'unresolved',
];

export const countByRule = (entries) => {
  const counts = Object.fromEntries(RULES.map((rule) => [rule, 0]));
  for (const entry of entries) counts[entry.split(' ')[0]] += 1;
  return counts;
};

/** Distinct importing files (or folders) per rule: the unit plan 05 §2 counts in its "Today" column. */
export const importersByRule = (entries) => {
  const sets = Object.fromEntries(RULES.map((rule) => [rule, new Set()]));
  for (const entry of entries) {
    const [rule, subject] = entry.split(' ');
    sets[rule].add(subject);
  }
  return Object.fromEntries(RULES.map((rule) => [rule, sets[rule].size]));
};

const parseArgs = (argv) => {
  const args = { root: null, out: null, check: null, list: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--root') args.root = argv[++i];
    else if (arg === '--out') args.out = argv[++i];
    else if (arg === '--list') args.list = true;
    else if (arg === '--check') args.check = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'default';
    else if (arg === '--help' || arg === '-h') args.help = true;
    else throw new Error(`unknown argument ${arg}`);
  }
  return args;
};

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node agentic-plans/base-library/tools/tier-boundary.mjs [--root <dir>] [--out <file.json>] [--check [baseline.json]] [--list]');
    console.log('  Report the tier boundary violations (plan 05 §2). --check fails on any entry not in the baseline.');
    process.exit(0);
  }
  const root = path.resolve(args.root ?? path.join(here, '../../..'));
  const graph = buildGraph(root);
  const manifest = readManifest(root);
  const problems = manifestProblems(root, manifest, graph);
  for (const problem of problems) console.error(`manifest: ${problem}`);
  const entries = scanTiers(root, manifest, graph);
  const counts = countByRule(entries);
  const importers = importersByRule(entries);
  console.log('rule           violations  importers');
  for (const rule of RULES) {
    console.log(`${rule.padEnd(15)}${String(counts[rule]).padStart(10)}${String(importers[rule]).padStart(11)}`);
  }
  console.log(`${'total'.padEnd(15)}${String(entries.length).padStart(10)}`);
  console.log('(importers: distinct importing files; folders for below-common, cycle and third-party)');
  if (args.list) for (const entry of entries) console.log(entry);
  if (args.out) fs.writeFileSync(args.out, `${JSON.stringify({ counts, entries }, null, 2)}\n`);
  let failed = problems.length > 0;
  if (args.check) {
    const baselineFile = args.check === 'default' ? path.join(here, '../baseline/tier-boundary.json') : path.resolve(args.check);
    const baseline = JSON.parse(fs.readFileSync(baselineFile, 'utf8'));
    const known = new Set(baseline.entries ?? baseline);
    const fresh = entries.filter((entry) => !known.has(entry));
    for (const entry of fresh) console.error(`new: ${entry}`);
    const gone = [...known].filter((entry) => !entries.includes(entry));
    if (gone.length) console.log(`${gone.length} baseline entries no longer occur (shrink the baseline)`);
    if (fresh.length) failed = true;
  }
  process.exit(failed ? 1 : 0);
}
