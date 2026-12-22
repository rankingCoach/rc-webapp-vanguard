// Closure check (plan 02 §1 and §2, plan 03 §6): for every component of the primitives and core tiers (src/tiers.json,
// infrastructure excluded), does the module closure of its entry contain a module from the deny list?
//
// Usage:
//   node agentic-plans/base-library/tools/closure-check.mjs [--graph <module-graph.json>] [--tiers <tiers.json>]
//        [--root <repo>] [--out <result.json>] [--check <baseline.json>] [--check-against-ref <git ref>]
//
//   --graph  the build's module graph, written by the `moduleGraph` plugin of vite.config.lib.ts
//            (default <root>/.vg-build/module-graph.dist.json). Read-only: this tool never builds.
//   --tiers  the tier manifest (default <root>/src/tiers.json)
//   --root   the checkout whose src/index.ts and src/common define the entries (default: this repository). It must be
//            the commit the graph was built from, or one with the same src/index.ts and src/common folders.
//
// Entries. M0 has no lean entry yet, so each component is measured through its existing, compatible entry:
//   - a folder exported by src/index.ts (`./<Dir>` subpath): the chunks that hold the source modules of its value
//     export statements, which is what dist/subpaths/<Dir>.js re-exports from (scripts/build-subpaths.mjs);
//   - a folder of src/common classified core: the entry modules of `./common/<Name>` (scripts/common-subpaths.mjs).
//   A folder with neither is listed with status "no entry"; that is an inventory problem (exit 1) unless the folder is
//   on the named M0 exception list `M0_NO_ENTRY` below (three folders that src/index.ts does not export on 2b683654).
//   From M1 the lean entries are measured the same way and the list must be empty.
// Closure. "eager": the entry chunks and every chunk they reach through static imports; "lazy": chunks reachable from
// the eager set only through import(). Each denied module is recorded by identity, per entry and per mode.
// Module identity: `src/<path>` below src/; the path inside the package for a bundled third-party file
// (`rxjs/dist/esm5/internal/Observable.js`: no version, no store path, no chunk name, no build directory); `<specifier>
// (external)` for an import the build leaves external. The same commit built in three directories gives the same
// identities (checked on the three graphs of 2b683654).
// Inventory problems (always exit 1, whatever the baseline): the tier manifest misses a tiered folder of --root; a
// primitives/core folder has no entry and is not an M0 exception; an entry's modules are not (all) in the graph; a
// chunk imports a file that is not in the graph and is not a bare package specifier (an external package is checked
// against the deny list instead).
// Deny list (plan 02 §2): helpers/sanitize-html, @react-spring/*, custom-hooks/use-dynamic-import/assets/**,
// libphonenumber-js, services/*.service, stores/window.store, helpers/translation-helper, rxjs, src/rc/**.
//
// --check fails (exit 1) when, for an entry, a denied module is eager and the baseline does not record it eager, or is
// lazy and the baseline records it neither lazy nor eager (eager → lazy is an improvement); when an entry of the
// baseline is missing from the result or is no longer measured (status other than "ok" where the baseline had "ok").
// Tolerance 0: the baseline may only shrink. A module that disappeared is printed so the baseline can be shrunk.
// --check-against-ref <ref> also compares with the baseline file as committed in <ref> (`git show <ref>:<path>`, in
// the repository that holds it): the loop passes the commit of the last accepted milestone, so a baseline re-recorded
// in the same change cannot absorb a new hit. --out and --check must be different files; baselines are read first.
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, sameFile, usageExit, sha256, writeJson } from './lib/tool-common.mjs';
import { readAtRef, tieredFolders } from './tier-boundary.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../..');
const USAGE = `
usage: closure-check.mjs [--graph <module-graph.json>] [--tiers <tiers.json>] [--root <repo>] [--out <result.json>]
                         [--check <baseline.json>] [--check-against-ref <git ref>]
Denied modules in the module closure of each primitives/core entry (plan 02 §2). Exit 1 on an inventory problem;
--check: exit 1 on a denied module or a lost entry the baseline does not record; --check-against-ref: the same
against the baseline as committed in <ref>.`;

/**
 * M0 exceptions: primitives/core folders that have no compatible entry on 2b683654 (src/index.ts exports none of
 * them). Named here, not a status any folder may fall into; from M1 every such folder has a lean entry and this list
 * is emptied.
 */
export const M0_NO_ENTRY = {
  'core/AutocompleteWithAnchor': 'not exported by src/index.ts and not reached from any build entry',
  'core/DateRange': 'not exported by src/index.ts (tier primitives, integration react-date-range)',
  'core/ListItem': 'not exported by src/index.ts (reached only through core/List)',
};

/** Plan 02 §2. `test` receives { src } (path below src/, no query) or { pkg } (package name). */
export const DENY = [
  { pattern: 'helpers/sanitize-html', test: (m) => /^helpers\/sanitize-html(\.[cm]?[jt]sx?)?$/.test(m.src ?? '') },
  { pattern: '@react-spring/*', test: (m) => (m.pkg ?? '').startsWith('@react-spring/') },
  {
    pattern: 'custom-hooks/use-dynamic-import/assets/**',
    test: (m) => (m.src ?? '').startsWith('custom-hooks/use-dynamic-import/assets/'),
  },
  { pattern: 'libphonenumber-js', test: (m) => m.pkg === 'libphonenumber-js' },
  { pattern: 'services/*.service', test: (m) => /^services\/[^/]+\.service(\.[cm]?[jt]sx?)?$/.test(m.src ?? '') },
  { pattern: 'stores/window.store', test: (m) => /^stores\/window\.store(\.[cm]?[jt]sx?)?$/.test(m.src ?? '') },
  {
    pattern: 'helpers/translation-helper',
    test: (m) => /^helpers\/translation-helper(\.[cm]?[jt]sx?)?$/.test(m.src ?? ''),
  },
  { pattern: 'rxjs', test: (m) => m.pkg === 'rxjs' },
  { pattern: 'src/rc/**', test: (m) => (m.src ?? '').startsWith('rc/') },
];

/** The repository root the graph was built in: the directory of the module `<root>/src/index.ts`. */
export const graphRootOf = (graph) => {
  for (const chunk of Object.values(graph)) {
    for (const id of Object.keys(chunk.modules)) {
      const m = id.match(/^(.*)\/src\/index\.ts$/);
      if (m && !id.includes('/node_modules/')) return m[1];
    }
  }
  throw new Error('the graph has no <root>/src/index.ts module');
};

/**
 * A module id as { src } (below src/), { pkg, file } (third party; `file` is the path inside node_modules of the
 * package, version-free) or { other } (virtual and helper modules).
 */
export const classifyModule = (id, graphRoot) => {
  const clean = id.replace(/^\0/, '').replace(/\?.*$/, '');
  const nm = clean.lastIndexOf('/node_modules/');
  if (nm !== -1) {
    const file = clean.slice(nm + '/node_modules/'.length);
    const rest = file.split('/');
    return { pkg: rest[0].startsWith('@') ? `${rest[0]}/${rest[1]}` : rest[0], file };
  }
  if (clean.startsWith(`${graphRoot}/src/`)) return { src: clean.slice(graphRoot.length + 5) };
  return { other: clean.startsWith(`${graphRoot}/`) ? clean.slice(graphRoot.length + 1) : clean };
};

const resolveSource = (root, mod) => {
  const base = path.join(root, 'src', mod.replace(/^\.\//, ''));
  for (const suffix of ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx']) {
    const file = base + suffix;
    if (/\.[cm]?[jt]sx?$/.test(file) && existsSync(file) && statSync(file).isFile()) {
      return path.relative(path.join(root, 'src'), file).split(path.sep).join('/');
    }
  }
  return null;
};

/**
 * The modules (below src/) a module re-exports values from, by relative specifier; null when the file cannot be read.
 * Only for barrels the build dropped: anything else in the file is ignored.
 */
const reExportsOf = (root, srcRel) => {
  const file = path.join(root, 'src', srcRel);
  if (!existsSync(file)) return null;
  const source = readFileSync(file, 'utf8');
  const out = [];
  for (const [, typeOnly, body, spec] of source.matchAll(/export\s+(type\s+)?(\*|\{[^}]*\})\s+from\s+['"]([^'"]+)['"]/g)) {
    if (typeOnly || !spec.startsWith('.')) continue;
    if (body.startsWith('{') && !body.slice(1, -1).split(',').some((x) => x.trim() && !x.trim().startsWith('type '))) continue;
    const target = resolveSource(root, path.posix.join(path.posix.dirname(srcRel), spec));
    if (target) out.push(target);
  }
  return out;
};

/** The source modules (below src/) of each folder's compatible entry. */
export const entryModulesOf = async (root) => {
  const { subpathPlan } = await import(path.join(root, 'codemods/lib/subpath-plan.mjs'));
  const { commonSubpathPlan } = await import(path.join(root, 'scripts/common-subpaths.mjs'));
  const out = new Map();
  for (const { dir, name, statements } of subpathPlan(root)) {
    if (!/^(core|common)\//.test(dir)) continue;
    const modules = statements
      .filter((statement) => !statement.typeOnly && statement.body.split(',').some((spec) => spec.trim() && !spec.trim().startsWith('type ')))
      .map((statement) => resolveSource(root, statement.mod))
      .filter(Boolean);
    out.set(dir, { subpath: `./${name}`, modules: [...new Set(modules)].sort() });
  }
  for (const { name, subpath, entries } of commonSubpathPlan(root)) {
    const dir = `common/${name}`;
    if (out.has(dir) || !entries.length) continue;
    out.set(dir, { subpath, modules: entries.map((file) => file.replace(/^src\//, '')).sort() });
  }
  return out;
};

/** Closure of a set of chunks: eager (static imports) and lazy (reached only through import()). */
export const closureOf = (graph, startChunks) => {
  const walk = (starts) => {
    const seen = new Set();
    const stack = [...starts];
    while (stack.length) {
      const chunk = stack.pop();
      if (seen.has(chunk) || !graph[chunk]) continue;
      seen.add(chunk);
      for (const next of graph[chunk].imports) stack.push(next);
    }
    return seen;
  };
  const eager = walk(startChunks);
  const lazyStarts = [...eager].flatMap((chunk) => graph[chunk].dynamicImports);
  const lazy = new Set();
  const pending = [...lazyStarts];
  while (pending.length) {
    const start = pending.pop();
    for (const chunk of walk([start])) {
      if (eager.has(chunk) || lazy.has(chunk)) continue;
      lazy.add(chunk);
      for (const next of graph[chunk].dynamicImports) pending.push(next);
    }
  }
  return { eager, lazy };
};

/**
 * An import a chunk makes that is not a chunk of the graph: the package it names when it is a bare package specifier
 * (an external of the build), else null (the graph is incomplete).
 */
export const externalPackageOf = (target) => {
  if (/^[./\\\0]/.test(target) || /^[a-z]+:/i.test(target) || /\.(c|m)?js$/.test(target)) return null;
  const match = target.match(/^(@[a-z0-9][\w.-]*\/[a-z0-9][\w.-]*|[a-z0-9][\w.-]*)(\/.*)?$/i);
  return match ? match[1] : null;
};

/** The identity of a denied module (see the header). */
const identityOf = (m) => (m.src ? `src/${m.src}` : m.external ? `${m.external} (external)` : m.file);

const setId = (modules) => sha256(Buffer.from(modules.join('\n'))).slice(0, 12);

export const checkClosures = async ({ graph, manifest, root }) => {
  const problems = [];
  const graphRoot = graphRootOf(graph);
  const chunkOfModule = new Map();
  for (const [chunk, info] of Object.entries(graph)) {
    for (const id of Object.keys(info.modules)) {
      const m = classifyModule(id, graphRoot);
      if (m.src && !chunkOfModule.has(m.src)) chunkOfModule.set(m.src, chunk);
    }
  }
  // graph completeness: every import is a chunk of the graph or a classified external package
  const externals = new Map(); // chunk → { eager: Set<specifier>, lazy: Set<specifier> }
  for (const [chunk, info] of Object.entries(graph)) {
    for (const [kind, list] of [['eager', info.imports], ['lazy', info.dynamicImports]]) {
      for (const target of list) {
        if (graph[target]) continue;
        if (!externalPackageOf(target)) {
          problems.push(`graph incomplete: ${chunk} imports ${target}, which is neither a chunk of the graph nor a package`);
          continue;
        }
        if (!externals.has(chunk)) externals.set(chunk, { eager: new Set(), lazy: new Set() });
        externals.get(chunk)[kind].add(target);
      }
    }
  }
  // manifest completeness for the checkout the entries come from
  const named = new Set(Object.keys(manifest.folders ?? {}));
  for (const folder of tieredFolders(root)) {
    if (!named.has(folder)) problems.push(`tier manifest has no entry for ${folder}`);
  }
  const entryModules = await entryModulesOf(root);
  const sets = {};
  const rows = [];
  const measured = [];
  for (const [folder, entry] of Object.entries(manifest.folders ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (!['primitives', 'core'].includes(entry.tier) || entry.infrastructure) continue;
    measured.push(folder);
    const compat = entryModules.get(folder);
    const row = { entry: folder, tier: entry.tier, subpath: compat?.subpath ?? null, status: 'ok', eager: {}, lazy: {} };
    if (!compat) {
      if (M0_NO_ENTRY[folder]) rows.push({ ...row, status: 'no entry', exception: M0_NO_ENTRY[folder] });
      else {
        rows.push({ ...row, status: 'no entry' });
        problems.push(`no entry: ${folder} (not an M0 exception)`);
      }
      continue;
    }
    // Barrels that only re-export are not in the graph (Rollup drops them): follow their value re-exports in the
    // source until a module the graph has.
    const starts = [];
    const missing = [];
    const seen = new Set();
    const queue = [...compat.modules];
    while (queue.length) {
      const m = queue.shift();
      if (seen.has(m)) continue;
      seen.add(m);
      if (chunkOfModule.has(m)) {
        starts.push(chunkOfModule.get(m));
        continue;
      }
      const next = reExportsOf(root, m);
      if (next === null || !next.length) missing.push(m);
      else queue.push(...next);
    }
    if (missing.length) {
      problems.push(`${folder}: entry modules not in the graph: ${missing.join(', ')}`);
      if (!starts.length) {
        rows.push({ ...row, status: `entry modules not in graph: ${missing.join(', ')}` });
        continue;
      }
    }
    const { eager, lazy } = closureOf(graph, [...new Set(starts)]);
    // pattern → Set<identity>; an external is eager when an eager chunk imports it statically, else lazy
    const denied = (chunks, kind) => {
      const found = {};
      const note = (m) => {
        for (const rule of DENY) if (rule.test(m)) (found[rule.pattern] ??= new Set()).add(identityOf(m));
      };
      for (const chunk of chunks) {
        for (const id of Object.keys(graph[chunk].modules)) note(classifyModule(id, graphRoot));
      }
      const external = (chunk, which) => [...(externals.get(chunk)?.[which] ?? [])];
      const specifiers =
        kind === 'eager'
          ? [...chunks].flatMap((chunk) => external(chunk, 'eager'))
          : [...chunks].flatMap((chunk) => external(chunk, 'eager')).concat([...eager, ...chunks].flatMap((chunk) => external(chunk, 'lazy')));
      for (const specifier of specifiers) note({ pkg: externalPackageOf(specifier), external: specifier });
      return found;
    };
    const eagerFound = denied(eager, 'eager');
    const lazyFound = denied(lazy, 'lazy');
    // an external imported statically by an eager chunk is eager only
    for (const [pattern, ids] of Object.entries(lazyFound)) {
      for (const id of ids) if (eagerFound[pattern]?.has(id)) ids.delete(id);
      if (!ids.size) delete lazyFound[pattern];
    }
    const record = (found) =>
      Object.fromEntries(
        DENY.map((rule) => rule.pattern)
          .filter((pattern) => found[pattern])
          .map((pattern) => {
            const modules = [...found[pattern]].sort();
            const id = setId(modules);
            sets[id] = modules;
            return [pattern, { modules: modules.length, set: id }];
          }),
      );
    rows.push({
      ...row,
      status: missing.length ? `partial: not in graph ${missing.join(', ')}` : 'ok',
      eagerChunks: eager.size,
      lazyChunks: lazy.size,
      eager: record(eagerFound),
      lazy: record(lazyFound),
    });
  }
  if (rows.length !== measured.length) problems.push(`rows ${rows.length} != primitives/core folders ${measured.length}`);
  const sortedSets = Object.fromEntries(Object.keys(sets).sort().map((id) => [id, sets[id]]));
  return { graphRoot, rows, sets: sortedSets, problems };
};

/** The denied modules of a row for a mode, as a Set of identities (the baseline's or a result's `sets`). */
const modulesOf = (doc, row, mode) => {
  const out = new Set();
  for (const [pattern, hit] of Object.entries(row?.[mode] ?? {})) {
    const list = doc.sets?.[hit.set];
    if (!Array.isArray(list)) throw new Error(`${row.entry} ${mode} ${pattern}: module set ${hit.set} is missing`);
    for (const id of list) out.add(id);
  }
  return out;
};

/**
 * What is worse than the baseline: per entry, denied modules new in their mode (lazy: absent from the baseline's lazy
 * and eager), entries of the baseline that are missing or no longer measured. `shrunk`: denied modules gone.
 */
export const compareWithBaseline = (baseline, current) => {
  if (!Array.isArray(baseline?.rows) || typeof baseline.sets !== 'object' || baseline.sets === null) {
    throw new Error('the baseline has no rows and module sets (an older shape cannot be compared: re-record it)');
  }
  const worse = [];
  const shrunk = [];
  const base = new Map(baseline.rows.map((row) => [row.entry, row]));
  const now = new Map(current.rows.map((row) => [row.entry, row]));
  for (const [entry, row] of base) {
    const cur = now.get(entry);
    if (!cur) worse.push({ entry, hit: 'entry missing from the result' });
    else if (row.status === 'ok' && cur.status !== 'ok') worse.push({ entry, hit: `no longer measured: ${cur.status}` });
  }
  for (const row of current.rows) {
    const b = base.get(row.entry);
    const baseEager = modulesOf(baseline, b, 'eager');
    const baseLazy = modulesOf(baseline, b, 'lazy');
    const eagerNow = modulesOf(current, row, 'eager');
    const lazyNow = modulesOf(current, row, 'lazy');
    const newEager = [...eagerNow].filter((id) => !baseEager.has(id)).sort();
    const newLazy = [...lazyNow].filter((id) => !baseLazy.has(id) && !baseEager.has(id)).sort();
    for (const id of newEager) worse.push({ entry: row.entry, hit: `eager ${id}` });
    for (const id of newLazy) worse.push({ entry: row.entry, hit: `lazy ${id}` });
    for (const id of baseEager) if (!eagerNow.has(id)) shrunk.push({ entry: row.entry, hit: `eager ${id}` });
    for (const id of baseLazy) if (!lazyNow.has(id)) shrunk.push({ entry: row.entry, hit: `lazy ${id}` });
  }
  return { worse, shrunk };
};

/** The summary counts of a result: entries per pattern and mode. */
const totalsOf = (rows) => {
  const totals = { eager: {}, lazy: {} };
  for (const row of rows) {
    for (const kind of ['eager', 'lazy']) {
      for (const pattern of Object.keys(row[kind])) totals[kind][pattern] = (totals[kind][pattern] ?? 0) + 1;
    }
  }
  return totals;
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2), ['--graph', '--tiers', '--root', '--out', '--check', '--check-against-ref']);
  } catch (error) {
    usageExit(USAGE, error.message);
  }
  if (opts.help) usageExit(USAGE);
  if (opts._.length) usageExit(USAGE, `unexpected argument ${opts._[0]}`);
  const ref = opts['check-against-ref'];
  if (ref && !opts.check) usageExit(USAGE, '--check-against-ref needs --check <baseline.json> (the path it reads at the ref)');
  // the same file under any name: another spelling, a symlink, a hard link (a real-path comparison misses the last)
  if (opts.out && opts.check && sameFile(opts.out, opts.check)) {
    usageExit(USAGE, `--out and --check are the same file (${opts.check}): a check cannot write its own baseline`);
  }
  const root = path.resolve(opts.root ?? REPO);
  const graphFile = path.resolve(opts.graph ?? path.join(root, '.vg-build/module-graph.dist.json'));
  const tiersFile = path.resolve(opts.tiers ?? path.join(root, 'src/tiers.json'));
  for (const file of [graphFile, tiersFile]) if (!existsSync(file)) usageExit(USAGE, `${file} does not exist`);
  // every baseline is read before anything is written
  const baselines = [];
  try {
    if (opts.check) baselines.push({ label: opts.check, doc: JSON.parse(readFileSync(opts.check, 'utf8')) });
    if (ref) baselines.push({ label: `${opts.check} at ${ref}`, doc: JSON.parse(readAtRef(opts.check, ref)) });
  } catch (error) {
    console.error(`error: a baseline cannot be read: ${String(error.stderr || error.message).trim()}`);
    process.exit(1);
  }
  const graphBytes = readFileSync(graphFile);
  const graph = JSON.parse(graphBytes.toString('utf8'));
  const manifest = JSON.parse(readFileSync(tiersFile, 'utf8'));
  let checked;
  try {
    checked = await checkClosures({ graph, manifest, root });
  } catch (error) {
    console.error(`error: ${error.message}`);
    process.exit(1);
  }
  const { graphRoot, rows, sets, problems } = checked;

  console.table(
    rows.map((row) => ({
      entry: row.entry,
      tier: row.tier,
      status: row.status,
      eager: Object.entries(row.eager).map(([p, h]) => `${p} ${h.modules}`).join(', '),
      lazy: Object.entries(row.lazy).map(([p, h]) => `${p} ${h.modules}`).join(', '),
    })),
  );
  const totals = totalsOf(rows);
  const withHit = rows.filter((row) => Object.keys(row.eager).length || Object.keys(row.lazy).length).length;
  const noEntry = rows.filter((r) => r.status === 'no entry').length;
  const deniedModules = new Set(Object.values(sets).flat()).size;
  console.log(`entries: ${rows.length}; with a denied module: ${withHit}; no entry: ${noEntry} (M0 exceptions: ${Object.keys(M0_NO_ENTRY).join(', ')})`);
  console.log(`distinct denied modules: ${deniedModules}; module sets: ${Object.keys(sets).length}`);
  console.log('entries per pattern, eager:', JSON.stringify(totals.eager));
  console.log('entries per pattern, lazy: ', JSON.stringify(totals.lazy));
  for (const problem of problems) console.error(`inventory: ${problem}`);

  const result = {
    tool: 'closure-check',
    version: 2,
    graph: { file: graphFile, sha256: sha256(graphBytes), builtIn: graphRoot },
    tiers: { file: tiersFile, sha256: sha256(readFileSync(tiersFile)) },
    deny: DENY.map((rule) => rule.pattern),
    exceptions: M0_NO_ENTRY,
    summary: { entries: rows.length, withHit, noEntry, deniedModules, ...totals },
    tolerance:
      'per entry: no denied module eager that the baseline does not record eager, none lazy that it records neither lazy nor eager; no baseline entry lost',
    problems,
    rows,
    sets,
  };
  let failed = problems.length > 0;
  for (const { label, doc } of baselines) {
    let compared;
    try {
      compared = compareWithBaseline(doc, result);
    } catch (error) {
      console.error(`\nbaseline ${label}: ${error.message}`);
      failed = true;
      continue;
    }
    const { worse, shrunk } = compared;
    if (shrunk.length) console.log(`\n${shrunk.length} denied modules of ${label} no longer occur (shrink the baseline)`);
    if (worse.length) {
      console.error(`\nWORSE THAN BASELINE (${label}): ${worse.length}`);
      console.table(worse.slice(0, 200));
      failed = true;
    } else console.log(`\nwithin baseline (${label})`);
  }
  if (opts.out) writeJson(opts.out, result);
  process.exit(failed ? 1 : 0);
}
