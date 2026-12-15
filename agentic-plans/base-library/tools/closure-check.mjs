// Closure check (plan 02 §1 and §2, plan 03 §6): for every component of the primitives and core tiers (src/tiers.json,
// infrastructure excluded), does the module closure of its entry contain a module from the deny list?
//
// Usage:
//   node agentic-plans/base-library/tools/closure-check.mjs [--graph <module-graph.json>] [--tiers <tiers.json>]
//        [--root <repo>] [--out <result.json>] [--check <baseline.json>]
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
//   A folder with neither is listed with status "no entry". From M1 the lean entries are measured the same way.
// Closure. "eager": the entry chunks and every chunk they reach through static imports; "lazy": chunks reachable from
// the eager set only through import(). A deny-list pattern is reported separately for both.
// Deny list (plan 02 §2): helpers/sanitize-html, @react-spring/*, custom-hooks/use-dynamic-import/assets/**,
// libphonenumber-js, services/*.service, stores/window.store, helpers/translation-helper, rxjs, src/rc/**.
//
// --check fails (exit 1) when an entry has a deny-list hit (eager or lazy) that the baseline does not record for it.
// Tolerance 0: the baseline may only shrink. A hit that disappeared is printed so the baseline can be shrunk.
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, usageExit, sha256, writeJson } from './lib/tool-common.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../..');
const USAGE = `
usage: closure-check.mjs [--graph <module-graph.json>] [--tiers <tiers.json>] [--root <repo>] [--out <result.json>]
                         [--check <baseline.json>]
Deny-list hits in the module closure of each primitives/core entry (plan 02 §2). --check: exit 1 on a hit the
baseline does not record.`;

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

/** A module id as { src } (below src/), { pkg } (third party) or { other } (virtual and helper modules). */
export const classifyModule = (id, graphRoot) => {
  const clean = id.replace(/^\0/, '').replace(/\?.*$/, '');
  const nm = clean.lastIndexOf('/node_modules/');
  if (nm !== -1) {
    const rest = clean.slice(nm + '/node_modules/'.length).split('/');
    return { pkg: rest[0].startsWith('@') ? `${rest[0]}/${rest[1]}` : rest[0] };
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

export const checkClosures = async ({ graph, manifest, root }) => {
  const graphRoot = graphRootOf(graph);
  const chunkOfModule = new Map();
  for (const [chunk, info] of Object.entries(graph)) {
    for (const id of Object.keys(info.modules)) {
      const m = classifyModule(id, graphRoot);
      if (m.src && !chunkOfModule.has(m.src)) chunkOfModule.set(m.src, chunk);
    }
  }
  const entryModules = await entryModulesOf(root);
  const rows = [];
  for (const [folder, entry] of Object.entries(manifest.folders).sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (!['primitives', 'core'].includes(entry.tier) || entry.infrastructure) continue;
    const compat = entryModules.get(folder);
    const row = { entry: folder, tier: entry.tier, subpath: compat?.subpath ?? null, status: 'ok', eager: {}, lazy: {} };
    if (!compat) {
      rows.push({ ...row, status: 'no entry' });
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
    if (!starts.length) {
      rows.push({ ...row, status: `entry modules not in graph: ${missing.join(', ')}` });
      continue;
    }
    const { eager, lazy } = closureOf(graph, [...new Set(starts)]);
    const hits = (chunks) => {
      const found = {};
      for (const chunk of chunks) {
        for (const id of Object.keys(graph[chunk].modules)) {
          const m = classifyModule(id, graphRoot);
          for (const rule of DENY) {
            if (!rule.test(m)) continue;
            const name = m.src ? `src/${m.src}` : m.pkg;
            (found[rule.pattern] ??= new Set()).add(name);
          }
        }
      }
      // pattern → { modules: count of matching modules, example: first in sort order }
      return Object.fromEntries(
        DENY.map((rule) => rule.pattern)
          .filter((pattern) => found[pattern])
          .map((pattern) => [pattern, { modules: found[pattern].size, example: [...found[pattern]].sort()[0] }]),
      );
    };
    rows.push({
      ...row,
      status: missing.length ? `partial: not in graph ${missing.join(', ')}` : 'ok',
      eagerChunks: eager.size,
      lazyChunks: lazy.size,
      eager: hits(eager),
      lazy: hits(lazy),
    });
  }
  return { graphRoot, rows };
};

const hitKeys = (row) => [
  ...Object.keys(row.eager ?? {}).map((pattern) => `eager ${pattern}`),
  ...Object.keys(row.lazy ?? {}).map((pattern) => `lazy ${pattern}`),
];

/** Hits present now and absent from the baseline for the same entry (an entry new to the baseline has none). */
export const compareWithBaseline = (baseline, current) => {
  const base = new Map(baseline.rows.map((row) => [row.entry, new Set(hitKeys(row))]));
  const worse = [];
  const shrunk = [];
  for (const row of current.rows) {
    const known = base.get(row.entry) ?? new Set();
    for (const key of hitKeys(row)) if (!known.has(key)) worse.push({ entry: row.entry, hit: key });
  }
  const now = new Map(current.rows.map((row) => [row.entry, new Set(hitKeys(row))]));
  for (const [entry, keys] of base) {
    for (const key of keys) if (!now.get(entry)?.has(key)) shrunk.push({ entry, hit: key });
  }
  return { worse, shrunk };
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2), ['--graph', '--tiers', '--root', '--out', '--check']);
  } catch (error) {
    usageExit(USAGE, error.message);
  }
  if (opts.help) usageExit(USAGE);
  if (opts._.length) usageExit(USAGE, `unexpected argument ${opts._[0]}`);
  const root = path.resolve(opts.root ?? REPO);
  const graphFile = path.resolve(opts.graph ?? path.join(root, '.vg-build/module-graph.dist.json'));
  const tiersFile = path.resolve(opts.tiers ?? path.join(root, 'src/tiers.json'));
  for (const file of [graphFile, tiersFile]) if (!existsSync(file)) usageExit(USAGE, `${file} does not exist`);
  const graphBytes = readFileSync(graphFile);
  const graph = JSON.parse(graphBytes.toString('utf8'));
  const manifest = JSON.parse(readFileSync(tiersFile, 'utf8'));
  const { graphRoot, rows } = await checkClosures({ graph, manifest, root });

  const table = rows.map((row) => ({
    entry: row.entry,
    tier: row.tier,
    status: row.status,
    eager: Object.keys(row.eager).join(', '),
    lazy: Object.keys(row.lazy).filter((p) => !row.eager[p]).join(', '),
  }));
  console.table(table);
  const totals = { eager: {}, lazy: {} };
  for (const row of rows) {
    for (const kind of ['eager', 'lazy']) {
      for (const pattern of Object.keys(row[kind])) totals[kind][pattern] = (totals[kind][pattern] ?? 0) + 1;
    }
  }
  const withHit = rows.filter((row) => Object.keys(row.eager).length || Object.keys(row.lazy).length).length;
  console.log(`entries: ${rows.length}; with a deny-list hit: ${withHit}; no entry: ${rows.filter((r) => r.status === 'no entry').length}`);
  console.log('entries per pattern, eager:', JSON.stringify(totals.eager));
  console.log('entries per pattern, lazy: ', JSON.stringify(totals.lazy));

  const result = {
    tool: 'closure-check',
    graph: { file: graphFile, sha256: sha256(graphBytes), builtIn: graphRoot },
    tiers: { file: tiersFile, sha256: sha256(readFileSync(tiersFile)) },
    deny: DENY.map((rule) => rule.pattern),
    summary: { entries: rows.length, withHit: withHit, noEntry: rows.filter((r) => r.status === 'no entry').length, ...totals },
    tolerance: 'no hit (eager or lazy) that the baseline does not record for the entry',
    rows,
  };
  if (opts.out) writeJson(opts.out, result);
  if (opts.check) {
    const baseline = JSON.parse(readFileSync(opts.check, 'utf8'));
    const { worse, shrunk } = compareWithBaseline(baseline, result);
    if (shrunk.length) {
      console.log(`\n${shrunk.length} baseline hits no longer occur (shrink the baseline):`);
      console.table(shrunk);
    }
    if (worse.length) {
      console.error(`\nWORSE THAN BASELINE (${opts.check}):`);
      console.table(worse);
      process.exit(1);
    }
    console.log(`\nwithin baseline (${opts.check})`);
  }
}
