#!/usr/bin/env node
// Duplicate check for a consumer of Vanguard (plan 02 §1 and §3, gate BL-G8). Never shipped.
//
// Reads what the consumer really bundled (not only its lockfile) and reports:
//   1. every package whose modules are bundled from more than one directory in one build (two copies of the same
//      version count);
//   2. packages Vanguard inlines into its dist (THIRD_PARTY_NOTICES.txt; per chunk from inlined-modules.json when
//      the archive was packed locally) that the consumer also bundles from its own node_modules: "confirmed" when the
//      inlined map shows the Vanguard chunk that carries the package is in the same build, "possible" when only the
//      notices are known (the registry package has no inlined-modules.json);
//   3. every package installed in more than one version (lockfile);
//   4. inlined packages that are also direct dependencies of the consumer.
//
// Usage:
//   node dup-check.mjs [--adapter rollup] --consumer <dir> --stats <dir> --notices <THIRD_PARTY_NOTICES.txt>
//        [--inlined <inlined-modules.json>] [--lock <package-lock.json>] [--out <dup.json>] [--check <baseline.json>]
//
// Adapters (the consumer-specific part; everything else is shared):
//   rollup  rc-webapp. --stats is a folder of rollup-plugin-visualizer raw-data files (one per build, named
//           <build>.json; rc-webapp writes them with html/react/scripts/vanguard-base/vite.stats.config.ts).
//           --lock is an npm lockfile v2/v3.
//   next    Dineful. NOT IMPLEMENTED: it will read Next's analyzer output (.next/analyze or
//           .next/diagnostics/route-bundle-stats.json plus the client reference manifests) and a pnpm lockfile;
//           it must return the same build shape as the rollup adapter (see `Build` below). Exits 2 today.
//
// --check fails (exit 1) when anything is new against the baseline (tolerance 0, plan 02 §1): a duplicate path set,
// a confirmed or possible Vanguard duplicate, or a package installed in more versions. Usage errors exit 2.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const HELP = `
dup-check.mjs: packages bundled from more than one path in a consumer of Vanguard (BL plan 02 §1, §3).

  node dup-check.mjs [--adapter rollup|next] --consumer <dir> --stats <dir> --notices <THIRD_PARTY_NOTICES.txt>
       [--inlined <inlined-modules.json>] [--lock <package-lock.json>] [--out <dup.json>] [--check <baseline.json>]

  --adapter   rollup (default; rc-webapp: rollup-plugin-visualizer raw data + npm lockfile)
              next (Dineful; not implemented yet, exits 2)
  --consumer  the consumer's package root (its package.json gives the direct dependencies)
  --stats     folder of visualizer raw-data files, one per build (<build>.json)
  --notices   the installed package's dist/THIRD_PARTY_NOTICES.txt
  --inlined   inlined-modules.json beside a locally packed archive (pack-local.mjs); optional
  --lock      the consumer's lockfile; optional (no multi-version list without it)
  --out       write the full report as JSON
  --check     compare with a baseline report; exit 1 when something is new
`;

const VALUE_FLAGS = ['--adapter', '--consumer', '--stats', '--notices', '--inlined', '--lock', '--out', '--check'];
function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') o.help = true;
    else if (VALUE_FLAGS.includes(a)) {
      if (i + 1 >= argv.length) usage(`${a} needs a value`);
      o[a.slice(2)] = argv[++i];
    } else usage(`unknown argument ${a}`);
  }
  return o;
}
function usage(message) {
  if (message) console.error(`error: ${message}\n`);
  (message ? console.error : console.log)(HELP.trim());
  process.exit(message ? 2 : 0);
}

const opts = parseArgs(process.argv.slice(2));
if (opts.help) usage();
const VG = '@rankingcoach/vanguard';
const VG_INLINED_ROOT = `node_modules/${VG}/dist (inlined)`;
const readJson = (f) => JSON.parse(readFileSync(f, 'utf8'));

// ---------------------------------------------------------------------------------------------------------------
// Adapter boundary. An adapter returns
//   { builds: Build[], installed: Map<name, Set<version>> | null }
//   Build = { name, modules: [{ id: <absolute file path>, bytes: <rendered bytes> }] }
// The module ids must be real file paths so the shared part can find each module's package directory.
// ---------------------------------------------------------------------------------------------------------------
const adapters = {
  rollup: {
    load(o) {
      if (!o.stats || !existsSync(o.stats)) usage('--stats <dir> is required and must exist');
      const files = readdirSync(o.stats).filter((f) => f.endsWith('.json')).sort();
      if (!files.length) usage(`no raw-data files in ${o.stats}`);
      const builds = files.map((f) => {
        const data = readJson(path.join(o.stats, f));
        if (!data.nodeMetas || !data.nodeParts) usage(`${f} is not rollup-plugin-visualizer raw data`);
        const modules = [];
        for (const meta of Object.values(data.nodeMetas)) {
          const parts = Object.values(meta.moduleParts ?? {});
          if (!parts.length || meta.isExternal) continue;
          const bytes = parts.reduce((s, uid) => s + (data.nodeParts[uid]?.renderedLength ?? 0), 0);
          // the visualizer writes ids relative to the project root (the cwd of the build) with a leading "/"
          // Rollup marks plugin modules (commonjs proxies and the like) with a leading NUL; they belong to the same file.
          const raw = meta.id.replace(/^\0/, '').split('?')[0];
          const id = existsSync(raw) ? raw : path.join(path.resolve(o.consumer), raw);
          modules.push({ id, bytes });
        }
        return { name: f.replace(/\.json$/, ''), modules };
      });
      return { builds, installed: o.lock ? npmLockVersions(o.lock) : null };
    },
  },
  next: {
    load() {
      console.error(
        'error: the next adapter (Dineful) is not implemented yet. It is to read Next\'s analyzer output and route\n' +
          'bundle statistics plus a pnpm lockfile and return the Build shape documented in dup-check.mjs.',
      );
      process.exit(2);
    },
  },
};

function npmLockVersions(file) {
  const lock = readJson(file);
  if (!lock.packages) usage(`${file}: not an npm lockfile v2/v3 (no "packages")`);
  const map = new Map();
  for (const [key, v] of Object.entries(lock.packages)) {
    if (!key || !v.version || v.link) continue;
    const name = key.slice(key.lastIndexOf('node_modules/') + 'node_modules/'.length);
    if (!map.has(name)) map.set(name, new Set());
    map.get(name).add(v.version);
  }
  return map;
}

// ---------------------------------------------------------------------------------------------------------------
// Shared part.
// ---------------------------------------------------------------------------------------------------------------
const adapter = adapters[opts.adapter ?? 'rollup'];
if (!adapter) usage(`unknown adapter ${opts.adapter}`);
if (!opts.consumer || !existsSync(path.join(opts.consumer, 'package.json'))) usage('--consumer <dir with package.json> is required');
if (!opts.notices || !existsSync(opts.notices)) usage('--notices <THIRD_PARTY_NOTICES.txt> is required and must exist');
const consumer = path.resolve(opts.consumer);
const { builds, installed } = adapter.load(opts);

// Vanguard's inlined packages: notices (name@version) and, when given, the per-chunk map of pack-local.mjs.
// Entries after a separator line are bundled packages; "name@version (" lines without one belong to the derived
// tail of the file (code ported into Vanguard's source, not a bundled copy) and are reported apart.
const noticesText = readFileSync(opts.notices, 'utf8');
const notices = [...noticesText.matchAll(/^={80}\n(\S+)@(\S+) \(/gm)].map((m) => ({ name: m[1], version: m[2] }));
const noticesDerived = [...noticesText.matchAll(/^(?<!={80}\n)(@?[^\s@]+(?:\/[^\s@]+)?)@(\d\S*) \(/gm)]
  .map((m) => `${m[1]}@${m[2]}`)
  .filter((k) => !notices.some((n) => `${n.name}@${n.version}` === k));
const noticeNames = new Set(notices.map((n) => n.name));
let inlined = null; // Map<dist file, [{name, version}]>
if (opts.inlined) {
  if (!existsSync(opts.inlined)) usage(`--inlined ${opts.inlined} does not exist`);
  const doc = readJson(opts.inlined);
  inlined = new Map();
  for (const [file, chunk] of Object.entries(doc.outputs?.dist?.files ?? {})) inlined.set(file, chunk.packages ?? []);
}

const pkgCache = new Map();
function packageOf(id) {
  const clean = id.replace(/^\0/, '').split('?')[0];
  const at = clean.lastIndexOf('/node_modules/');
  if (at < 0) return null;
  const rest = clean.slice(at + '/node_modules/'.length).split('/');
  const name = rest[0].startsWith('@') ? `${rest[0]}/${rest[1]}` : rest[0];
  const dir = `${clean.slice(0, at)}/node_modules/${name}`;
  if (!pkgCache.has(dir)) {
    let version = null;
    try { version = readJson(path.join(dir, 'package.json')).version ?? null; } catch { /* virtual or missing */ }
    pkgCache.set(dir, { name, dir: path.relative(consumer, dir) || dir, version });
  }
  return { ...pkgCache.get(dir), file: clean.slice(at + '/node_modules/'.length + name.length + 1) };
}

const direct = (() => {
  const pj = readJson(path.join(consumer, 'package.json'));
  return new Set([...Object.keys(pj.dependencies ?? {}), ...Object.keys(pj.devDependencies ?? {})]);
})();

const perBuild = [];
for (const b of builds) {
  const pkgs = new Map(); // name -> Map(dir -> {version, modules, bytes, chunks?})
  const add = (name, dir, version, bytes, chunk) => {
    if (!pkgs.has(name)) pkgs.set(name, new Map());
    const m = pkgs.get(name);
    if (!m.has(dir)) m.set(dir, { version, modules: 0, bytes: 0, ...(chunk ? { chunks: [] } : {}) });
    const e = m.get(dir);
    e.modules += 1;
    e.bytes += bytes;
    if (chunk) e.chunks.push(chunk);
  };
  const vgFiles = [];
  for (const mod of b.modules) {
    const p = packageOf(mod.id);
    if (!p) continue;
    add(p.name, p.dir, p.version, mod.bytes);
    if (p.name === VG && p.file.startsWith('dist/')) {
      const file = p.file.slice('dist/'.length);
      vgFiles.push(file);
      if (inlined) for (const ip of inlined.get(file) ?? []) add(ip.name, VG_INLINED_ROOT, ip.version, 0, file);
    }
  }
  const duplicates = [];
  for (const [name, dirs] of pkgs) {
    if (dirs.size < 2) continue;
    duplicates.push({
      package: name,
      paths: [...dirs.entries()].map(([dir, e]) => ({ dir, version: e.version, modules: e.modules, bytes: e.bytes, ...(e.chunks ? { chunks: [...new Set(e.chunks)].sort() } : {}) })).sort((x, y) => x.dir.localeCompare(y.dir)),
      vanguardInlined: dirs.has(VG_INLINED_ROOT),
    });
  }
  duplicates.sort((x, y) => x.package.localeCompare(y.package));
  // Possible duplicates: notices only, Vanguard code in this build, and the consumer bundles the package itself.
  const possible = inlined || !vgFiles.length
    ? []
    : [...pkgs.keys()].filter((n) => noticeNames.has(n) && n !== VG).sort().map((n) => ({
      package: n,
      consumerPaths: [...pkgs.get(n).entries()].map(([dir, e]) => ({ dir, version: e.version, bytes: e.bytes })),
      vanguardNoticeVersions: notices.filter((x) => x.name === n).map((x) => x.version),
    }));
  perBuild.push({
    build: b.name,
    modules: b.modules.length,
    packages: pkgs.size,
    vanguardDistFiles: vgFiles.length,
    duplicates,
    possibleVanguardDuplicates: possible,
  });
}

const multiVersion = installed
  ? [...installed.entries()].filter(([, v]) => v.size > 1).map(([name, v]) => ({ package: name, versions: [...v].sort() })).sort((a, b) => a.package.localeCompare(b.package))
  : null;
const inlinedAndDirect = [...noticeNames].filter((n) => direct.has(n)).sort();

const dupKey = (b, d) => `${b}|${d.package}|${d.paths.map((p) => p.dir).join(',')}`;
const keys = {
  duplicates: perBuild.flatMap((b) => b.duplicates.map((d) => dupKey(b.build, d))).sort(),
  vanguardConfirmed: perBuild.flatMap((b) => b.duplicates.filter((d) => d.vanguardInlined).map((d) => `${b.build}|${d.package}`)).sort(),
  vanguardPossible: perBuild.flatMap((b) => b.possibleVanguardDuplicates.map((d) => `${b.build}|${d.package}`)).sort(),
  multiVersion: multiVersion ? multiVersion.map((m) => `${m.package}@${m.versions.join('+')}`) : [],
};
const uniq = (arr) => [...new Set(arr)];
const headline = {
  builds: perBuild.length,
  bundledModules: perBuild.reduce((s, b) => s + b.modules, 0),
  duplicatePackageBuildPairs: keys.duplicates.length,
  duplicatePackages: uniq(perBuild.flatMap((b) => b.duplicates.map((d) => d.package))).length,
  vanguardConfirmedPackages: uniq(keys.vanguardConfirmed.map((k) => k.split('|')[1])).length,
  vanguardPossiblePackages: uniq(keys.vanguardPossible.map((k) => k.split('|')[1])).length,
  inlinedSource: inlined ? 'inlined-modules.json' : 'THIRD_PARTY_NOTICES.txt only (no per-chunk map)',
  noticesPackages: noticeNames.size,
  noticesDerivedEntries: noticesDerived.length,
  inlinedAlsoDirectDependency: inlinedAndDirect.length,
  installedMultiVersion: multiVersion ? multiVersion.length : null,
};

const report = {
  tool: 'dup-check.mjs',
  generated: new Date().toISOString(),
  adapter: opts.adapter ?? 'rollup',
  inputs: {
    consumer, stats: opts.stats && path.resolve(opts.stats), notices: path.resolve(opts.notices),
    inlined: opts.inlined ? path.resolve(opts.inlined) : null, lock: opts.lock ? path.resolve(opts.lock) : null,
    noticesSha256: createHash('sha256').update(readFileSync(opts.notices)).digest('hex'),
  },
  headline,
  builds: perBuild,
  inlinedAlsoDirectDependency: inlinedAndDirect,
  noticesDerived,
  multiVersion,
  keys,
};

console.table([headline]);
console.table(perBuild.map((b) => ({
  build: b.build, modules: b.modules, packages: b.packages, vanguardDistFiles: b.vanguardDistFiles,
  duplicates: b.duplicates.length, vanguardConfirmed: b.duplicates.filter((d) => d.vanguardInlined).length,
  vanguardPossible: b.possibleVanguardDuplicates.length,
})));
const dupRows = perBuild.flatMap((b) => b.duplicates.map((d) => ({ build: b.build, package: d.package, paths: d.paths.map((p) => `${p.dir}@${p.version ?? '?'}`).join(' | ') })));
if (dupRows.length) console.table(dupRows.slice(0, 60));

let worse = [];
if (opts.check) {
  if (!existsSync(opts.check)) usage(`--check ${opts.check} does not exist`);
  const base = readJson(opts.check).keys;
  // A baseline taken from the notices alone (registry package) lists Vanguard overlaps as "possible"; the same
  // build|package confirmed through inlined-modules.json is the same finding, not a new one.
  const possible = new Set(base.vanguardPossible ?? []);
  const sameAsPossible = (k, v) =>
    (k === 'vanguardConfirmed' && possible.has(v)) ||
    (k === 'duplicates' && v.includes('(inlined)') && possible.has(v.split('|').slice(0, 2).join('|')));
  for (const k of Object.keys(keys)) {
    const known = new Set(base[k] ?? []);
    for (const v of keys[k]) if (!known.has(v) && !sameAsPossible(k, v)) worse.push({ list: k, entry: v });
  }
  report.check = { baseline: path.resolve(opts.check), newEntries: worse };
}
if (opts.out) writeFileSync(opts.out, `${JSON.stringify(report, null, 1)}\n`);
if (opts.check) {
  if (worse.length) {
    console.error('\nNEW AGAINST THE BASELINE:');
    console.table(worse);
    process.exit(1);
  }
  console.log('\nno new duplicate against the baseline');
}
