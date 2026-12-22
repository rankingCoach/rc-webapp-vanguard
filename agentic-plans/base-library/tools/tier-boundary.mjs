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
 *   cycle           tiered folders that reach each other through imports: one entry per strongly connected component
 *                   (two or more folders) of the folder graph of value imports, naming its folders in sort order; and
 *                   one entry with the suffix ` (type)` per component of the graph of all imports (types included)
 *                   that is not also a value component (a loop that type imports close or widen)
 *   third-party     a package the folder's tier may not import (engine and primitives: react, react-dom, imask,
 *                   react-imask; core adds date-fns; `integration` adds its own; common is not limited), imported by
 *                   the folder itself or reached through the shared files it imports (`… via <shared file>`)
 *   host            a folder below common imports a `host` shared file
 *   shared-up       a `pure` shared file imports a tiered folder other than the engine or infrastructure (so it is not
 *                   tier-neutral)
 *   outside         a production file (wherever it sits: a tiered folder of any tier, a shared file, a build entry)
 *                   imports a module outside the tiered and shared roots: a src/ file elsewhere (test harness, app
 *                   loaders, a build entry) or a file outside src/ and config/ (`src/../<path>`, not followed further)
 *   unresolved      a production file (any, before any tier filter) has an internal specifier that resolves to nothing,
 *                   or an import()/require() with a non-literal target
 *   An edge that imports only types still counts and carries the suffix ` (type)`. Production files are the modules
 *   reachable from the build entries (`entryFilesOf`); stories, specs, fixtures and unexported folders are not.
 *   Rule definitions changed on 2026-12-15 (review finding 23): cycles were two-way pairs only, `outside` covered only
 *   folders below common and only targets under src/, `unresolved` only tiered folders.
 *
 * Manifest problems (`manifestProblems`, always fatal): a tiered folder without an entry, an entry for a folder that
 * does not exist, a production shared file without a class, a class for a file that does not exist, an unknown tier
 * or class, an engine entry outside src/primitives, infrastructure outside tier core, a `pure` file whose value
 * imports reach a `host` file through other shared files.
 *
 * Usage:
 *   node agentic-plans/base-library/tools/tier-boundary.mjs [--root <dir>] [--out <file.json>] [--check [baseline.json]]
 *        [--check-against-ref <git ref>] [--list]
 *     Prints a table of violations per rule and exits 1 on a manifest problem. --out writes the baseline format
 *     { counts, entries }; --list prints every entry; --check (binding from M3) also exits 1 on any entry that is not in
 *     the baseline (default agentic-plans/base-library/baseline/tier-boundary.json) and reports entries that no longer occur.
 *     --check-against-ref <ref> also reads that baseline file as it is in commit <ref> (`git show <ref>:<path>`, in the
 *     repository that holds the file) and exits 1 on any entry that is not in it, whatever the working tree's copy says:
 *     a baseline regenerated in the same change cannot absorb a new violation. The loop passes the commit of the last
 *     accepted milestone. A baseline missing at <ref> is a failure.
 *     --out and the baseline must be different files, under any spelling, symlink or hard link (exit 2 otherwise);
 *     every baseline is read before anything is written.
 *   Regenerate the baseline: node agentic-plans/base-library/tools/tier-boundary.mjs --out agentic-plans/base-library/baseline/tier-boundary.json
 * The spec (scripts/_tier-boundary.spec.ts) holds the manifest complete and the baseline exactly reproducible.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { pathsOf } from '../../../scripts/common-boundary.mjs';
import { commonEntries } from '../../../scripts/common-subpaths.mjs';
import { sameFile } from './lib/tool-common.mjs';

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
 * Where a specifier points: `{ file }` (absolute) for a code module, `{ asset: true }`, `{ unresolved: true }`,
 * `{ package }` for a third-party import, or `{ builtin: true }` for a `node:` built-in. A specifier that starts with
 * `/` is internal, never a package: the bundler (Vite) resolves it against the project root, then as a path of the
 * file system; one that points at nothing is judged like a relative one that points at nothing.
 */
const resolveSpecifier = (root, paths, fromFile, specifier) => {
  const bare = specifier.replace(/\?.*$/, '');
  const bases = bare.startsWith('.')
    ? [path.resolve(path.dirname(fromFile), bare)]
    : bare.startsWith('/')
      ? [path.join(root, bare), path.resolve(bare)]
      : aliasBases(root, paths, bare);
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
 * fixtures and the test harness are therefore out unless shipped code imports them. A file outside src/ and
 * <root>/config is kept as an edge target (`../<path>`, rule `outside`) but not followed.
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
        node.internal.push({ target: rel, specifier, typeOnly });
        // <root>/config is part of the graph (API keys, breakpoints); anything else outside src/ is an `outside` edge
        // target only, not followed
        if (rel.startsWith('..') && !rel.startsWith('../config/')) continue;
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

/**
 * Strongly connected components (Tarjan) of a directed graph given as Map<node, Set<node>>, with two or more nodes,
 * each sorted, in sort order of their first node.
 */
export const stronglyConnected = (adjacency) => {
  const nodes = [...new Set([...adjacency.keys(), ...[...adjacency.values()].flatMap((targets) => [...targets])])].sort();
  const index = new Map();
  const low = new Map();
  const onStack = new Set();
  const stack = [];
  const out = [];
  let counter = 0;
  for (const startNode of nodes) {
    if (index.has(startNode)) continue;
    // iterative Tarjan: frames of [node, sorted successors, next successor position]
    const frames = [];
    const open = (node) => {
      index.set(node, counter);
      low.set(node, counter);
      counter += 1;
      stack.push(node);
      onStack.add(node);
      frames.push([node, [...(adjacency.get(node) ?? [])].sort(), 0]);
    };
    open(startNode);
    while (frames.length) {
      const frame = frames[frames.length - 1];
      const [node, successors] = frame;
      if (frame[2] < successors.length) {
        const next = successors[frame[2]];
        frame[2] += 1;
        if (!index.has(next)) open(next);
        else if (onStack.has(next)) low.set(node, Math.min(low.get(node), index.get(next)));
        continue;
      }
      frames.pop();
      if (frames.length) {
        const parent = frames[frames.length - 1][0];
        low.set(parent, Math.min(low.get(parent), low.get(node)));
      }
      if (low.get(node) === index.get(node)) {
        const component = [];
        let member;
        do {
          member = stack.pop();
          onStack.delete(member);
          component.push(member);
        } while (member !== node);
        if (component.length > 1) out.push(component.sort());
      }
    }
  }
  return out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
};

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

  // third-party packages a shared file reaches through imports of shared files: through value imports only, or
  // (withTypes) through type-only imports as well (a full walk per file and kind, cached)
  const packageMemo = new Map();
  const packagesOf = (start, withTypes) => {
    const memoKey = `${withTypes ? 'all' : 'value'}\u0000${start}`;
    if (packageMemo.has(memoKey)) return packageMemo.get(memoKey);
    const out = new Set();
    const seen = new Set();
    const stack = [start];
    while (stack.length) {
      const srcRel = stack.pop();
      if (seen.has(srcRel)) continue;
      seen.add(srcRel);
      const node = graph.get(srcRel);
      for (const p of node?.packages ?? []) if (withTypes || !p.typeOnly) out.add(p.name);
      for (const edge of node?.internal ?? []) if ((withTypes || !edge.typeOnly) && shared[edge.target]) stack.push(edge.target);
    }
    packageMemo.set(memoKey, out);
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

    // unresolved and outside: every production file, before the tier filter
    for (const call of node.unresolved) entries.add(`unresolved ${file} -> ${call}`);
    for (const edge of node.internal) {
      if (unitOf(edge.target).startsWith('src:')) entries.add(`outside ${file} -> src/${edge.target}${suffix(edge.typeOnly)}`);
    }

    if (!tier) continue;
    const entry = folders[unit];

    const allowed = new Set([...(ALLOWED_PACKAGES[tier] ?? []), ...(entry.integration ?? [])]);
    if (tier !== 'common') {
      for (const { name, typeOnly } of node.packages) {
        if (!allowed.has(name)) entries.add(`third-party ${unit} (${tier}): ${name}${suffix(typeOnly)}`);
      }
      // packages a shared file brings in (imports through shared files): one entry per folder and package, naming the
      // first shared file (in sort order) that the folder imports and that reaches it. A package reached only through
      // a chain with a type-only import in it (the folder's, a shared file's, or the package import itself) still
      // counts and is marked ` (type)`; a chain of value imports wins over it.
      for (const edge of node.internal) {
        if (!shared[edge.target]) continue;
        const byValue = edge.typeOnly ? null : packagesOf(edge.target, false);
        for (const name of packagesOf(edge.target, true)) {
          if (allowed.has(name)) continue;
          const typeOnly = !byValue?.has(name);
          const key = `${unit}\u0000${name}`;
          const via = `src/${edge.target}`;
          const previous = viaPackages.get(key);
          const better =
            !previous || (previous.typeOnly && !typeOnly) || (previous.typeOnly === typeOnly && via < previous.via);
          if (better) viaPackages.set(key, { unit, tier, name, via, typeOnly });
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
      if (tier !== 'common' && shared[edge.target] === 'host') entries.add(`host ${file} -> ${target}${tail}`);
    }
  }

  for (const { unit, tier, name, via, typeOnly } of viaPackages.values()) {
    entries.add(`third-party ${unit} (${tier}): ${name} via ${via}${suffix(typeOnly)}`);
  }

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

  // cycle: strongly connected components of the folder graph of value imports, plus those of the graph of all imports
  // that are not also value components (` (type)`)
  const allEdges = new Map();
  const valueEdges = new Map();
  for (const [key, { typeOnly }] of folderEdges) {
    const [from, to] = key.split('\u0000');
    if (!allEdges.has(from)) allEdges.set(from, new Set());
    allEdges.get(from).add(to);
    if (!typeOnly) {
      if (!valueEdges.has(from)) valueEdges.set(from, new Set());
      valueEdges.get(from).add(to);
    }
  }
  const valueComponents = new Set(stronglyConnected(valueEdges).map((component) => component.join(', ')));
  for (const name of valueComponents) entries.add(`cycle ${name}`);
  for (const component of stronglyConnected(allEdges)) {
    const name = component.join(', ');
    if (!valueComponents.has(name)) entries.add(`cycle ${name} (type)`);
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

/**
 * Distinct importing files (or folders) per rule: the unit plan 05 §2 counts in its "Today" column. For `cycle`: the
 * folders that are in a cycle.
 */
export const importersByRule = (entries) => {
  const sets = Object.fromEntries(RULES.map((rule) => [rule, new Set()]));
  for (const entry of entries) {
    const [rule, subject] = entry.split(' ');
    if (rule === 'cycle') {
      for (const folder of entry.slice('cycle '.length).replace(/ \(type\)$/, '').split(', ')) sets.cycle.add(folder);
    } else sets[rule].add(subject);
  }
  return Object.fromEntries(RULES.map((rule) => [rule, sets[rule].size]));
};

const parseArgs = (argv) => {
  const args = { root: null, out: null, check: null, ref: null, list: false };
  const value = (i, arg) => {
    if (!argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error(`${arg} needs a value`);
    return argv[i + 1];
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--root') args.root = value(i++, arg);
    else if (arg === '--out') args.out = value(i++, arg);
    else if (arg === '--list') args.list = true;
    else if (arg === '--check') args.check = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'default';
    else if (arg === '--check-against-ref') args.ref = value(i++, arg);
    else if (arg === '--help' || arg === '-h') args.help = true;
    else throw new Error(`unknown argument ${arg}`);
  }
  return args;
};

/** The real path of a file that may not exist yet (its directory's real path + its name). */
export const realPathOf = (file) => {
  const full = path.resolve(file);
  if (fs.existsSync(full)) return fs.realpathSync(full);
  const dir = path.dirname(full);
  return path.join(fs.existsSync(dir) ? fs.realpathSync(dir) : dir, path.basename(full));
};

/**
 * A file's content as committed in <ref> of the repository that holds it (`git show <ref>:<path>`). Throws when the
 * ref or the file at that ref does not exist.
 */
export const readAtRef = (file, ref) => {
  const real = realPathOf(file);
  const dir = path.dirname(real);
  const top = fs.realpathSync(execFileSync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim());
  const rel = path.relative(top, real).split(path.sep).join('/');
  return execFileSync('git', ['-C', top, 'show', `${ref}:${rel}`], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 256 * 1024 * 1024,
  });
};

/** Entries absent from a baseline document ({ entries } or a bare list). */
export const entriesNotIn = (baseline, entries) => {
  const known = new Set(Array.isArray(baseline) ? baseline : baseline?.entries);
  if (!Array.isArray(baseline) && !Array.isArray(baseline?.entries)) throw new Error('baseline has no entries list');
  return entries.filter((entry) => !known.has(entry));
};

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const usage = (message) => {
    if (message) console.error(`error: ${message}`);
    const say = message ? console.error : console.log;
    say(
      'Usage: node agentic-plans/base-library/tools/tier-boundary.mjs [--root <dir>] [--out <file.json>] [--check [baseline.json]]\n' +
        '         [--check-against-ref <git ref>] [--list]',
    );
    say('  Report the tier boundary violations (plan 05 §2). --check fails on any entry not in the baseline;');
    say('  --check-against-ref also on any entry not in that baseline as committed in <ref>.');
    process.exit(message ? 2 : 0);
  };
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    usage(error.message);
  }
  if (args.help) usage();
  if (args.ref && !args.check) args.check = 'default';
  const baselineFile = args.check
    ? args.check === 'default'
      ? path.join(here, '../baseline/tier-boundary.json')
      : path.resolve(args.check)
    : null;
  // the same file under any name: another spelling, a symlink, a hard link (a real-path comparison misses the last)
  if (args.out && baselineFile && sameFile(args.out, baselineFile)) {
    usage(`--out and the baseline are the same file (${baselineFile}): a check cannot write its own baseline`);
  }
  // Read every baseline before anything is written.
  let baseline = null;
  let refBaseline = null;
  if (baselineFile) {
    try {
      baseline = JSON.parse(fs.readFileSync(baselineFile, 'utf8'));
    } catch (error) {
      console.error(`baseline ${baselineFile} cannot be read: ${error.message}`);
      process.exit(1);
    }
  }
  if (args.ref) {
    try {
      refBaseline = JSON.parse(readAtRef(baselineFile, args.ref));
    } catch (error) {
      console.error(`baseline ${baselineFile} at ${args.ref} cannot be read: ${String(error.stderr || error.message).trim()}`);
      process.exit(1);
    }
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
  let failed = problems.length > 0;
  if (baseline) {
    const fresh = entriesNotIn(baseline, entries);
    for (const entry of fresh) console.error(`new: ${entry}`);
    const known = Array.isArray(baseline) ? baseline : baseline.entries;
    const gone = known.filter((entry) => !entries.includes(entry));
    if (gone.length) console.log(`${gone.length} baseline entries no longer occur (shrink the baseline)`);
    if (fresh.length) failed = true;
  }
  if (refBaseline) {
    const fresh = entriesNotIn(refBaseline, entries);
    for (const entry of fresh) console.error(`new against ${args.ref}: ${entry}`);
    if (fresh.length) {
      console.error(`${fresh.length} entries are not in the baseline as committed in ${args.ref}`);
      failed = true;
    } else console.log(`within the baseline as committed in ${args.ref}`);
  }
  if (args.out) fs.writeFileSync(args.out, `${JSON.stringify({ counts, entries }, null, 2)}\n`);
  process.exit(failed ? 1 : 0);
}
