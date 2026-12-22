#!/usr/bin/env node
// Duplicate check for a consumer of Vanguard (plan 02 §1 and §3, gate BL-G8). Never shipped.
//
// Reads what the consumer really bundled (not only its lockfile) and reports, per build:
//   1. every package path the build bundles (package directory and version), so a package bundled from a path the
//      control does not have is seen even when it is not (yet) a duplicate;
//   2. every package whose modules are bundled from more than one directory (two copies of the same version count);
//   3. packages Vanguard inlines into its dist (THIRD_PARTY_NOTICES.txt; per chunk from inlined-modules.json when
//      the archive was packed locally) that the consumer also bundles from its own node_modules: "confirmed" when the
//      inlined map shows the Vanguard chunk that carries the package is in the same build, "possible" when only the
//      notices are known (the registry package has no inlined-modules.json);
//   4. every package installed in more than one version (lockfile, required);
//   5. inlined packages that are also direct dependencies of the consumer;
//   6. unresolved attribution: a Vanguard dist file the consumer bundles that inlined-modules.json does not map, an
//      unresolved naming group of the packer, a JS file without a source map (next adapter). Never a silent zero.
//
// Usage:
//   node dup-check.mjs [--adapter rollup] --consumer <dir> --stats <dir> [--builds <dir>] --lock <package-lock.json>
//        --notices <THIRD_PARTY_NOTICES.txt> [--inlined <inlined-modules.json> --pack-manifest <manifest.json>]
//        [--out <dup.json>] [--check <baseline.json>]
//
// Adapters (the consumer-specific part; everything else is shared):
//   rollup  rc-webapp. --stats is the folder of rollup-plugin-visualizer raw-data files that build-all.sh collects in
//           the measured build itself (html/react/scripts/vanguard-base/vite.stats.config.ts); --builds (default
//           <stats>/../builds) holds builds.json, the run's inventory of the builds of plan §4.4 with their exit
//           status and the sha256 of each module list. A missing build, a module list of another run and an empty
//           module list are evidence errors (exit 2). --lock is an npm lockfile v2/v3.
//   next    Dineful (tools/next-adapter.mjs): Next's route bundle statistics, the client reference manifests and the
//           chunks' own source maps, plus a pnpm lockfile; --stats is the dist dir (for example apps/web/.next-vg).
//
// --check fails (exit 1) when, against the baseline (tolerance 0, plan 02 §1): a build's status differs (a build red
// on both sides is reported as such), the adapter or the lockfile kind differ, the evidence is weaker (notices only
// against an inlined map), a package path is bundled that the baseline does not bundle in that build, a duplicate
// path or a confirmed or possible Vanguard duplicate is new, a package is installed in a version the baseline's
// multi-version list does not have, or any attribution on this side is unresolved (red on the side that has it, whatever
// the baseline has: review 2d-a finding 8). Each path, version and finding is compared individually; the one exemption
// is the synthetic "(inlined name@version)" path of a package the baseline already listed as a possible Vanguard
// duplicate in that build, for a version the baseline's notices named (the same finding, now confirmed). Every inlined
// version and the chunks it comes from are kept: a second inlined version is a new path.
//
// Binding to the side's own archive and install, as far as this tool can check it: the inlined map must be the one the
// archive manifest (--pack-manifest) records, of the same commit; the installed notices and every installed Vanguard
// dist file the builds bundled must have the sha256 the archive's files manifest lists; with an npm lockfile the
// lock's integrity of @rankingcoach/vanguard must be the archive's; a lockfile that installs Vanguard from a local file
// requires --inlined. CALLER OBLIGATION (not checkable here): --consumer, --lock, --notices, --inlined and
// --pack-manifest are those of the verified side's own install and archive, read in the same locked step as the build
// evidence; notices only (no --inlined) is for the registry reference side alone.
//
// The baseline must be a dup-check report of format 3 and of the same adapter, or the run is a usage error; a baseline
// that carries unresolved attributions is incomplete evidence and the comparison exits 2 (not judged), naming them. Every option
// that takes a value needs a non-empty value; --out is written new and published by rename, may not be an input (a hard
// link or a symlink included), and an earlier file under its name is removed first. Usage and evidence errors exit 2.
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, realpathSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { EvidenceError, loadInventory } from './bundle-diff.mjs';
import { dupCheckBuilds } from './next-adapter.mjs';

const HELP = `
dup-check.mjs: packages bundled from more than one path in a consumer of Vanguard (BL plan 02 §1, §3).

  node dup-check.mjs [--adapter rollup|next] --consumer <dir> --stats <dir> [--builds <dir>] --lock <lockfile>
       --notices <THIRD_PARTY_NOTICES.txt> [--inlined <inlined-modules.json> --pack-manifest <manifest.json>]
       [--out <dup.json>] [--check <baseline.json>]

  --adapter        rollup (default; rc-webapp: build-all.sh inventory + visualizer raw data + npm lockfile)
                   next (Dineful: Next.js dist dir + pnpm lockfile, tools/next-adapter.mjs)
  --consumer       the consumer's package root (its package.json gives the direct dependencies)
  --stats          rollup: folder of visualizer raw-data files of the side; next: the dist dir
  --builds         rollup: the side's builds folder with builds.json (default <stats>/../builds)
  --lock           the consumer's lockfile (required; next: default <consumer>/pnpm-lock.yaml)
  --notices        the installed package's dist/THIRD_PARTY_NOTICES.txt
  --inlined        inlined-modules.json beside a locally packed archive (pack-local.mjs)
  --pack-manifest  that archive's manifest.json (required with --inlined: binds the map to the archive)
  --out            write the full report as JSON
  --check          compare with a baseline report; exit 1 when something is new or not comparable

Exit: 0 clean, 1 a check failed (record: a build failed or attribution is unresolved), 2 usage or evidence error.
`;

const VALUE_FLAGS = ['--adapter', '--consumer', '--stats', '--builds', '--notices', '--inlined', '--pack-manifest', '--lock', '--out', '--check'];
function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') o.help = true;
    else if (VALUE_FLAGS.includes(a)) {
      const v = argv[i + 1];
      if (v === undefined || v === '' || v.startsWith('--')) usage(`${a} needs a value`);
      if (o[a.slice(2)] !== undefined) usage(`${a} given twice`);
      o[a.slice(2)] = v;
      i += 1;
    } else usage(`unknown argument ${a}`);
  }
  return o;
}
function usage(message) {
  if (message) console.error(`error: ${message}\n`);
  (message ? console.error : console.log)(HELP.trim());
  process.exit(message ? 2 : 0);
}
const evidence = (message) => { throw new EvidenceError(message); };
const VG = '@rankingcoach/vanguard';
const VG_INLINED_ROOT = `node_modules/${VG}/dist (inlined`; // + " name@version)": one synthetic path per inlined version
const REPORT_FORMAT = 3;
const readJson = (f) => JSON.parse(readFileSync(f, 'utf8'));
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// ---------------------------------------------------------------------------------------------------------------
// Adapter boundary. An adapter returns
//   { builds: Build[], installed: Map<name, Set<version>>, evidence: { adapter, lockKind, lock } }
//   Build = { name, status: 'built'|'failed', exit?, modules: [{ id: <absolute file path>, bytes }], unresolved?: [] }
// The module ids must be real file paths so the shared part can find each module's package directory.
// ---------------------------------------------------------------------------------------------------------------
const adapters = {
  rollup: {
    load(o) {
      if (!o.stats || !existsSync(o.stats)) usage('--stats <dir> is required and must exist');
      if (!o.lock || !existsSync(o.lock)) usage('--lock <package-lock.json> is required and must exist (the multi-version list is part of the gate)');
      const buildsDir = path.resolve(o.builds ?? path.join(o.stats, '..', 'builds'));
      const builds = loadInventory(buildsDir).map(({ id, folder, row }) => {
        const name = `${id} ${folder}`;
        if (row.status === 'failed') return { name, status: 'failed', exit: row.exit, modules: [] };
        if (!row.stats?.file || !row.stats?.sha256) evidence(`${id}: builds.json records no module list for this build`);
        const file = path.join(path.resolve(o.stats), path.basename(row.stats.file));
        if (!existsSync(file)) evidence(`${id}: module list ${file} is missing`);
        const buf = readFileSync(file);
        if (sha256(buf) !== row.stats.sha256) evidence(`${id}: ${file} is not the module list of this run (sha256 differs from builds.json)`);
        const data = JSON.parse(buf.toString('utf8'));
        if (!data.nodeMetas || !data.nodeParts) evidence(`${file} is not rollup-plugin-visualizer raw data`);
        const modules = [];
        for (const meta of Object.values(data.nodeMetas)) {
          const parts = Object.values(meta.moduleParts ?? {});
          if (!parts.length || meta.isExternal) continue;
          // a part that does not exist is an incomplete list, never zero bytes (review 2d-a finding 18)
          for (const uid of parts) if (typeof data.nodeParts[uid]?.renderedLength !== 'number') evidence(`${id}: ${file}: part ${uid} of ${meta.id} does not exist`);
          const bytes = parts.reduce((s, uid) => s + data.nodeParts[uid].renderedLength, 0);
          // the visualizer writes ids relative to the project root (the cwd of the build) with a leading "/"
          // Rollup marks plugin modules (commonjs proxies and the like) with a leading NUL; they belong to the same file.
          const raw = meta.id.replace(/^\0/, '').split('?')[0];
          const id2 = existsSync(raw) ? raw : path.join(path.resolve(o.consumer), raw);
          modules.push({ id: id2, bytes });
        }
        if (!modules.length) evidence(`${id}: ${file} lists no rendered module`);
        return { name, status: 'built', exit: 0, modules };
      });
      const installed = npmLockVersions(o.lock);
      const vgLock = readJson(o.lock).packages?.[`node_modules/${VG}`] ?? null;
      return { builds, installed, evidence: { adapter: 'rollup', lockKind: 'npm', lock: path.resolve(o.lock), vanguardLockEntry: vgLock ? { version: vgLock.version ?? null, resolved: vgLock.resolved ?? null, integrity: vgLock.integrity ?? null } : null } };
    },
  },
  next: { load: (o) => dupCheckBuilds(o) },
};

function npmLockVersions(file) {
  const lock = readJson(file);
  if (!lock.packages) evidence(`${file}: not an npm lockfile v2/v3 (no "packages")`);
  const map = new Map();
  for (const [key, v] of Object.entries(lock.packages)) {
    if (!key || !v.version || v.link) continue;
    const name = key.slice(key.lastIndexOf('node_modules/') + 'node_modules/'.length);
    if (!map.has(name)) map.set(name, new Set());
    map.get(name).add(v.version);
  }
  if (!map.size) evidence(`${file}: lists no package`);
  return map;
}

// inlined-modules.json of pack-local.mjs, bound to its archive through the archive's manifest.json.
function loadInlined(file, manifestFile, noticesSha) {
  if (!existsSync(file)) usage(`--inlined ${file} does not exist`);
  if (!manifestFile) usage('--inlined needs --pack-manifest <manifest.json> of the same archive');
  if (!existsSync(manifestFile)) usage(`--pack-manifest ${manifestFile} does not exist`);
  const buf = readFileSync(file);
  const doc = JSON.parse(buf.toString('utf8'));
  const manifest = readJson(manifestFile);
  const problems = [];
  if (doc.schema !== 2) problems.push(`schema ${doc.schema ?? 'none'}, expected 2`);
  if (!/^[0-9a-f]{40}$/.test(doc.sha ?? '')) problems.push(`no commit sha (${doc.sha})`);
  if (manifest.sha !== doc.sha) problems.push(`commit ${doc.sha} is not the archive's ${manifest.sha}`);
  if (manifest.complete !== true) problems.push('the archive manifest is not complete');
  if (manifest.inlinedModules?.sha256 !== sha256(buf)) problems.push(`sha256 ${sha256(buf).slice(0, 12)} is not the one the archive manifest records (${String(manifest.inlinedModules?.sha256).slice(0, 12)})`);
  // the archive's files manifest, recorded by pack-local.mjs as { path, sha256, count } (the only shape it has ever
  // written): the file at path must have that sha256 and count, and belong to this commit and archive
  const fm = manifest.archive?.filesManifest;
  let archiveFiles = {};
  if (!fm || typeof fm !== 'object' || typeof fm.path !== 'string' || !/^[0-9a-f]{64}$/.test(fm.sha256 ?? '') || !Number.isInteger(fm.count))
    problems.push(`the archive manifest records no files manifest { path, sha256, count } (found ${JSON.stringify(fm ?? null)})`);
  else if (!existsSync(fm.path)) problems.push(`the archive's files manifest ${fm.path} is missing`);
  else {
    const raw = readFileSync(fm.path);
    if (sha256(raw) !== fm.sha256) problems.push(`the archive's files manifest ${fm.path} has sha256 ${sha256(raw)}, the archive manifest records ${fm.sha256}`);
    else {
      const fdoc = JSON.parse(raw.toString('utf8'));
      archiveFiles = fdoc.files ?? {};
      if (Object.keys(archiveFiles).length !== fm.count) problems.push(`the archive's files manifest ${fm.path} lists ${Object.keys(archiveFiles).length} files, the archive manifest records ${fm.count}`);
      if (fdoc.sha !== manifest.sha) problems.push(`the archive's files manifest belongs to commit ${fdoc.sha}, not ${manifest.sha}`);
      if (fdoc.archiveSha256 !== manifest.archive?.sha256) problems.push(`the archive's files manifest belongs to archive ${fdoc.archiveSha256}, not ${manifest.archive?.sha256}`);
      const listed = archiveFiles['dist/THIRD_PARTY_NOTICES.txt']?.sha256;
      if (listed !== noticesSha) problems.push(`the installed notices (${noticesSha.slice(0, 12)}) are not the archive's (${String(listed).slice(0, 12)}): the installed package is another archive`);
    }
  }
  const dist = doc.outputs?.dist;
  const files = dist?.files;
  if (!files || typeof files !== 'object' || !Object.keys(files).length) problems.push('no chunk of outputs.dist');
  else for (const [f, c] of Object.entries(files)) if (!Array.isArray(c?.packages)) { problems.push(`chunk ${f} has no package list`); break; }
  if (problems.length) evidence(`--inlined ${file}: ${problems.join('; ')}`);
  const map = new Map(Object.entries(files).map(([f, c]) => [f, c.packages]));
  return { map, unresolvedNameGroups: dist.unresolvedNameGroups ?? [], sha: doc.sha, sha256: sha256(buf), archiveFiles, archiveIntegrity: manifest.archive?.integrity ?? null };
}

export function main(argv) {
  const opts = parseArgs(argv);
  if (opts.help) usage();
  const adapterName = opts.adapter ?? 'rollup';
  const adapter = adapters[adapterName];
  if (!adapter) usage(`unknown adapter ${opts.adapter}`);
  if (!opts.consumer || !existsSync(path.join(opts.consumer, 'package.json'))) usage('--consumer <dir with package.json> is required');
  if (!opts.notices || !existsSync(opts.notices)) usage('--notices <THIRD_PARTY_NOTICES.txt> is required and must exist');
  // --out: never an input, not even through a link; inputs are the files and folders this run reads
  if (opts.out) {
    const outAbs = path.resolve(opts.out);
    if (!existsSync(path.dirname(outAbs))) usage(`--out ${opts.out}: its folder does not exist`);
    const outReal = path.join(realpathSync(path.dirname(outAbs)), path.basename(outAbs));
    for (const d of [opts.stats, opts.builds, opts.consumer].filter(Boolean)) {
      if (!existsSync(d)) continue;
      const r = realpathSync(d);
      if (outReal === r || outReal.startsWith(`${r}${path.sep}`)) usage(`--out must not be inside an input folder (${d})`);
    }
    let t = null;
    try { t = lstatSync(outAbs); } catch { /* new */ }
    if (t) {
      if (t.isSymbolicLink()) usage(`--out ${opts.out} is a symbolic link`);
      for (const f of [opts.check, opts.lock, opts.notices, opts.inlined, opts['pack-manifest']].filter(Boolean)) {
        if (!existsSync(f)) continue;
        const c = statSync(f);
        if (c.dev === t.dev && c.ino === t.ino) usage(`--out ${opts.out} is an input of this run (${f})`);
      }
      if (t.nlink > 1) usage(`--out ${opts.out} has other hard links; it may be an input`);
    }
  }
  // an earlier file under the --out name is removed first: a refusal never leaves an earlier verdict there
  // An existing --out is removed only when it is an earlier output of this tool, so a refused call never leaves an old
  // result that looks current; any other existing file (an input or other evidence, whatever its name) is refused and
  // left untouched (narrow review B1, finding 21).
  if (opts.out && existsSync(opts.out)) {
    let own = false;
    try { own = JSON.parse(readFileSync(opts.out, 'utf8'))?.tool === 'dup-check.mjs'; } catch { own = false; }
    if (!own) usage(`--out ${opts.out} exists and is not an earlier output of dup-check.mjs; nothing was touched`);
    unlinkSync(opts.out);
  }
  let base = null;
  if (opts.check) {
    if (!existsSync(opts.check)) usage(`--check ${opts.check} does not exist`);
    try { base = readJson(opts.check); } catch { usage(`--check ${opts.check} is not JSON`); }
    if (base.tool !== 'dup-check.mjs') usage(`--check ${opts.check} is not a dup-check report`);
    if (base.format !== REPORT_FORMAT) usage(`--check ${opts.check} has report format ${base.format ?? 'none'}, expected ${REPORT_FORMAT}: re-derive the baseline with this tool`);
    if (base.adapter !== adapterName) usage(`--check ${opts.check} is a report of the ${base.adapter} adapter, this run uses ${adapterName}`);
    // a baseline with unresolved attribution is incomplete evidence: what it bundled is not known, so nothing can be
    // judged against it (narrow review B1, finding 8). Exit 2, as for any evidence error; no verdict is written.
    const baseUnresolved = base.keys?.unresolved ?? [];
    if (baseUnresolved.length) {
      console.error(`EVIDENCE ERROR: the baseline ${opts.check} carries ${baseUnresolved.length} unresolved attributions, so the comparison is not judged: ${baseUnresolved.slice(0, 5).join('; ')}${baseUnresolved.length > 5 ? ' …' : ''}`);
      return 2;
    }
  }
  try {
    return run(opts, adapterName, adapter, base);
  } catch (e) {
    if (e instanceof EvidenceError || (adapterName === 'next' && !(e instanceof TypeError))) { console.error(`EVIDENCE ERROR: ${e.message}`); return 2; }
    throw e;
  }
}

function run(opts, adapterName, adapter, base) {
  const consumer = path.resolve(opts.consumer);
  const noticesBuf = readFileSync(opts.notices);
  const noticesSha = sha256(noticesBuf);
  const { builds, installed, evidence: ev } = adapter.load(opts);
  if (!builds.length) evidence('the adapter returned no build');

  // Vanguard's inlined packages: notices (name@version) and, when given, the per-chunk map of pack-local.mjs.
  // Entries after a separator line are bundled packages; "name@version (" lines without one belong to the derived
  // tail of the file (code ported into Vanguard's source, not a bundled copy) and are reported apart.
  const noticesText = noticesBuf.toString('utf8');
  const notices = [...noticesText.matchAll(/^={80}\n(\S+)@(\S+) \(/gm)].map((m) => ({ name: m[1], version: m[2] }));
  if (!notices.length) evidence(`${opts.notices}: no package entry`);
  const noticesDerived = [...noticesText.matchAll(/^(?<!={80}\n)(@?[^\s@]+(?:\/[^\s@]+)?)@(\d\S*) \(/gm)]
    .map((m) => `${m[1]}@${m[2]}`)
    .filter((k) => !notices.some((n) => `${n.name}@${n.version}` === k));
  const noticeNames = new Set(notices.map((n) => n.name));
  const inl = opts.inlined ? loadInlined(opts.inlined, opts['pack-manifest'], noticesSha) : null;
  // binding to the side's install (review 2d-a finding 8): a lockfile that installs Vanguard from a local archive needs
  // that archive's inlined map, and the lock's integrity must be the archive's
  const vgLock = ev.vanguardLockEntry;
  if (vgLock?.resolved?.startsWith('file:') && !inl) evidence(`the lockfile installs ${VG} from a local archive (${vgLock.resolved}); --inlined and --pack-manifest of that archive are required`);
  if (inl && ev.lockKind === 'npm') {
    if (!vgLock) evidence(`--inlined given, but the lockfile has no node_modules/${VG} entry`);
    if (!inl.archiveIntegrity || vgLock.integrity !== inl.archiveIntegrity) evidence(`the lockfile's integrity of ${VG} (${String(vgLock.integrity).slice(0, 20)}…) is not the archive's (${String(inl.archiveIntegrity).slice(0, 20)}…): the map belongs to another archive`);
  }
  const allVgFiles = new Set();
  // A forwarder: a dist file whose installed bytes are only `export … from`, `export * from` or `import` statements of
  // other dist files, each in the inlined map or itself a forwarder. Its bytes are checked against the archive's files
  // manifest below like every other bundled Vanguard file. It may open with the 'use client' directive (2026-12-19: since
  // the archive of 74f27c24 every component forwarder does, and sides F1 and F2 reported the two that rc-webapp bundles
  // as unresolved): a directive is no code of a package. Only that directive, only as the first statement, and the file
  // must still forward something.
  const forwarders = new Set();
  const forwarderMemo = new Map();
  const STATEMENT = /^(?:export\s*\{[^}]*\}\s*from|export\s*\*\s*(?:as\s+[\w$]+\s*)?from|import)\s*(['"])(\.{1,2}\/[^'"]+\.js)\1\s*;?$/;
  const CLIENT_DIRECTIVE = /^(['"])use client\1\s*;?$/;
  const isForwarder = (file, seen = new Set()) => {
    if (forwarderMemo.has(file)) return forwarderMemo.get(file);
    if (seen.has(file)) return false;
    seen.add(file);
    let ok = false;
    const p = path.join(consumer, 'node_modules', VG, 'dist', file);
    if (inl && existsSync(p)) {
      const all = readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').split(/\n|(?<=;)/).map((l) => l.trim()).filter(Boolean);
      const lines = all.length && CLIENT_DIRECTIVE.test(all[0]) ? all.slice(1) : all;
      ok = lines.length > 0 && lines.every((l) => {
        const m = l.match(STATEMENT);
        if (!m) return false;
        const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), m[2]));
        return !target.startsWith('..') && (inl.map.has(target) || isForwarder(target, seen));
      });
    }
    forwarderMemo.set(file, ok);
    return ok;
  };
  if (!inl && opts['pack-manifest']) usage('--pack-manifest is only used with --inlined');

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
      let versionFrom = 'package.json';
      try { version = readJson(path.join(dir, 'package.json')).version ?? null; } catch { /* virtual or missing */ }
      if (!version) {
        // a source named by a package's own source map (code that package bundled from pnpm's store): the store
        // folder encodes name and version, ".pnpm/<name with + for />@<version>[_peers]/node_modules/<name>"
        const m = clean.slice(0, at + '/node_modules/'.length + name.length).match(/\.pnpm\/([^/]+)\/node_modules\/(@[^/]+\/[^/]+|[^/@][^/]*)$/);
        const enc = m && m[1].match(/^(@?[^@]+)@([^_]+)/);
        if (enc && enc[1].replace('+', '/') === name) { version = enc[2]; versionFrom = 'pnpm store path (the file does not exist)'; }
      }
      // a source that is not a file path (webpack://… from a package's own map) keeps its own text, so the key
      // never depends on where the tool runs
      pkgCache.set(dir, { name, dir: path.isAbsolute(dir) ? path.relative(consumer, dir) || dir : dir, version, versionFrom });
    }
    return { ...pkgCache.get(dir), file: clean.slice(at + '/node_modules/'.length + name.length + 1) };
  }
  const direct = (() => {
    const pj = readJson(path.join(consumer, 'package.json'));
    return new Set([...Object.keys(pj.dependencies ?? {}), ...Object.keys(pj.devDependencies ?? {})]);
  })();

  const perBuild = [];
  for (const b of builds) {
    if (b.status !== 'built') { perBuild.push({ build: b.name, status: b.status, exit: b.exit ?? null }); continue; }
    if (!b.modules.length) evidence(`${b.name}: no bundled module`);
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
    const unresolved = [...(b.unresolved ?? []).map((u) => ({ what: `JS file without a source map (${u.bytes} B)`, item: u.path }))];
    for (const mod of b.modules) {
      const p = packageOf(mod.id);
      if (!p) continue;
      add(p.name, p.dir, p.version, mod.bytes);
      if (p.name === VG && p.file.startsWith('dist/')) {
        const file = p.file.slice('dist/'.length);
        vgFiles.push(file);
        allVgFiles.add(file);
        if (inl) {
          if (!inl.map.has(file)) {
            // a generated forwarder (dist/subpaths/*.js) is not in Rollup's graph and so not in the map; it holds no code
            // of its own, so it inlines nothing. Anything else missing from the map stays unresolved.
            if (file.endsWith('.js') && !isForwarder(file)) unresolved.push({ what: 'Vanguard dist file not in inlined-modules.json', item: file });
            else if (file.endsWith('.js')) forwarders.add(file);
            continue;
          }
          for (const ip of inl.map.get(file)) add(ip.name, `${VG_INLINED_ROOT} ${ip.name}@${ip.version})`, ip.version, 0, file);
        }
      }
    }
    if (inl && vgFiles.length) for (const g of inl.unresolvedNameGroups) unresolved.push({ what: 'unresolved chunk naming group of the packer', item: JSON.stringify(g) });
    const duplicates = [];
    for (const [name, dirs] of pkgs) {
      if (dirs.size < 2) continue;
      duplicates.push({
        package: name,
        paths: [...dirs.entries()].map(([dir, e]) => ({ dir, version: e.version, modules: e.modules, bytes: e.bytes, ...(e.chunks ? { chunks: [...new Set(e.chunks)].sort() } : {}) })).sort((x, y) => x.dir.localeCompare(y.dir)),
        vanguardInlined: [...dirs.keys()].some((d) => d.startsWith(VG_INLINED_ROOT)),
      });
    }
    duplicates.sort((x, y) => x.package.localeCompare(y.package));
    // Possible duplicates: notices only, Vanguard code in this build, and the consumer bundles the package itself.
    const possible = inl || !vgFiles.length
      ? []
      : [...pkgs.keys()].filter((n) => noticeNames.has(n) && n !== VG).sort().map((n) => ({
        package: n,
        consumerPaths: [...pkgs.get(n).entries()].map(([dir, e]) => ({ dir, version: e.version, bytes: e.bytes })),
        vanguardNoticeVersions: notices.filter((x) => x.name === n).map((x) => x.version),
      }));
    // a package directory whose package.json cannot be read: the module list does not match --consumer
    for (const [name, dirs] of pkgs) for (const [dir, e] of dirs) if (!dir.startsWith(VG_INLINED_ROOT) && !e.version) unresolved.push({ what: 'bundled package without a readable package.json or a pnpm store version (the module list does not match --consumer)', item: `${name} ${dir}` });
    // every bundled package path; the package under test is keyed by directory only (its version changes by design)
    const paths = [];
    for (const [name, dirs] of pkgs) for (const [dir, e] of dirs) paths.push(name === VG ? `${name}|${dir}` : `${name}|${dir}@${e.version ?? '?'}`);
    perBuild.push({
      build: b.name,
      status: 'built',
      modules: b.modules.length,
      packages: pkgs.size,
      packagePaths: paths.sort(),
      vanguardDistFiles: vgFiles.length,
      duplicates,
      possibleVanguardDuplicates: possible,
      unresolved,
    });
  }

  if (inl) {
    // every installed Vanguard dist file the builds bundled is the archive's own
    const vgDir = path.join(consumer, 'node_modules', VG);
    const wrong = [];
    for (const f of allVgFiles) {
      const listed = inl.archiveFiles[`dist/${f}`]?.sha256;
      const p = path.join(vgDir, 'dist', f);
      if (!listed || !existsSync(p) || sha256(readFileSync(p)) !== listed) wrong.push(f);
    }
    if (wrong.length) evidence(`${wrong.length} bundled Vanguard dist files are not the archive's (installed bytes differ or are not listed): ${wrong.slice(0, 3).join(', ')}`);
    if (forwarders.size) console.log(`${forwarders.size} bundled Vanguard forwarders (re-exports only, not in the inlined map) attributed to the files they forward to`);
  }
  const multiVersion = [...installed.entries()].filter(([, v]) => v.size > 1).map(([name, v]) => ({ package: name, versions: [...v].sort() })).sort((a, b) => a.package.localeCompare(b.package));
  const inlinedAndDirect = [...noticeNames].filter((n) => direct.has(n)).sort();
  const built = perBuild.filter((b) => b.status === 'built');

  const keys = {
    bundledPaths: built.flatMap((b) => b.packagePaths.map((p) => `${b.build}|${p}`)).sort(),
    duplicatePaths: built.flatMap((b) => b.duplicates.flatMap((d) => d.paths.map((p) => `${b.build}|${d.package}|${d.package === VG ? p.dir : `${p.dir}@${p.version ?? '?'}`}`))).sort(),
    vanguardConfirmed: built.flatMap((b) => b.duplicates.filter((d) => d.vanguardInlined).map((d) => `${b.build}|${d.package}`)).sort(),
    vanguardPossible: built.flatMap((b) => b.possibleVanguardDuplicates.map((d) => `${b.build}|${d.package}`)).sort(),
    vanguardPossibleVersions: built.flatMap((b) => b.possibleVanguardDuplicates.flatMap((d) => d.vanguardNoticeVersions.map((v) => `${b.build}|${d.package}@${v}`))).sort(),
    multiVersion: multiVersion.flatMap((m) => m.versions.map((v) => `${m.package}@${v}`)),
    unresolved: built.flatMap((b) => b.unresolved.map((u) => `${b.build}|${u.what}|${u.item}`)).sort(),
  };
  const uniq = (arr) => [...new Set(arr)];
  const failedBuilds = perBuild.filter((b) => b.status !== 'built').map((b) => b.build);
  const headline = {
    builds: perBuild.length,
    builtBuilds: built.length,
    failedBuilds: failedBuilds.length,
    bundledModules: built.reduce((s, b) => s + b.modules, 0),
    bundledPackagePaths: keys.bundledPaths.length,
    duplicatePackageBuildPairs: built.reduce((s, b) => s + b.duplicates.length, 0),
    duplicatePackages: uniq(built.flatMap((b) => b.duplicates.map((d) => d.package))).length,
    vanguardConfirmedPackages: uniq(keys.vanguardConfirmed.map((k) => k.split('|')[1])).length,
    vanguardPossiblePackages: uniq(keys.vanguardPossible.map((k) => k.split('|')[1])).length,
    inlinedSource: inl ? 'inlined-modules.json' : 'THIRD_PARTY_NOTICES.txt only (no per-chunk map)',
    forwardersAttributed: forwarders.size,
    noticesPackages: noticeNames.size,
    noticesDerivedEntries: noticesDerived.length,
    inlinedAlsoDirectDependency: inlinedAndDirect.length,
    installedMultiVersion: multiVersion.length,
    unresolved: keys.unresolved.length,
  };

  const report = {
    tool: 'dup-check.mjs',
    format: REPORT_FORMAT,
    generated: new Date().toISOString(),
    adapter: adapterName,
    evidence: { ...ev, inlined: Boolean(inl), inlinedSha: inl?.sha ?? null, inlinedSha256: inl?.sha256 ?? null, lockSha256: sha256(readFileSync(ev.lock)) },
    inputs: {
      consumer, stats: opts.stats && path.resolve(opts.stats), notices: path.resolve(opts.notices),
      inlined: opts.inlined ? path.resolve(opts.inlined) : null, lock: ev.lock, noticesSha256: noticesSha,
    },
    headline,
    inventory: perBuild.map((b) => ({ build: b.build, status: b.status, exit: b.exit ?? 0 })),
    builds: perBuild,
    inlinedAlsoDirectDependency: inlinedAndDirect,
    noticesDerived,
    multiVersion,
    keys,
  };

  console.table([headline]);
  console.table(perBuild.map((b) => (b.status === 'built' ? {
    build: b.build, modules: b.modules, packages: b.packages, paths: b.packagePaths.length, vanguardDistFiles: b.vanguardDistFiles,
    duplicates: b.duplicates.length, vanguardConfirmed: b.duplicates.filter((d) => d.vanguardInlined).length,
    vanguardPossible: b.possibleVanguardDuplicates.length, unresolved: b.unresolved.length,
  } : { build: b.build, modules: `FAILED (exit ${b.exit})` })));
  const dupRows = built.flatMap((b) => b.duplicates.map((d) => ({ build: b.build, package: d.package, paths: d.paths.map((p) => `${p.dir}@${p.version ?? '?'}`).join(' | ') })));
  if (dupRows.length) console.table(dupRows.slice(0, 60));
  if (failedBuilds.length) console.log(`RED on this side: ${failedBuilds.join(', ')} failed`);
  if (keys.unresolved.length) { console.error('UNRESOLVED ATTRIBUTION:'); console.table(keys.unresolved.slice(0, 40)); }

  let exit = failedBuilds.length || keys.unresolved.length ? 1 : 0;
  if (base) {
    const worse = [];
    const notComparable = [];
    if (base.evidence?.lockKind !== ev.lockKind) notComparable.push(`lockfile kind ${ev.lockKind} against ${base.evidence?.lockKind ?? 'none'}`);
    if (base.evidence?.inlined && !inl) notComparable.push('the baseline was attributed with inlined-modules.json, this side with the notices only (weaker evidence)');
    const baseInv = new Map((base.inventory ?? []).map((r) => [r.build, r]));
    const redOnBothSides = [];
    for (const r of report.inventory) {
      const o = baseInv.get(r.build);
      if (!o) notComparable.push(`${r.build}: not in the baseline`);
      else if (o.status !== r.status) notComparable.push(`${r.build}: ${r.status} here, ${o.status} in the baseline`);
      else if (r.status !== 'built') redOnBothSides.push(r.build);
    }
    for (const o of base.inventory ?? []) if (!baseInv.has(o.build) || !report.inventory.some((r) => r.build === o.build)) notComparable.push(`${o.build}: missing on this side`);
    const bk = base.keys ?? {};
    const possible = new Set(bk.vanguardPossible ?? []);
    // The one exemption: a package the baseline listed as a possible Vanguard duplicate in a build (notices only),
    // now confirmed through the inlined map. Its synthetic "(inlined)" path is exempt, and so are its consumer paths
    // in the duplicate list when the baseline already bundled them; any other path of it stays a new entry.
    const baseBundled = new Set(bk.bundledPaths ?? []);
    const possibleVersions = new Set(bk.vanguardPossibleVersions ?? []);
    const inlinedVersion = (rest) => rest?.startsWith(VG_INLINED_ROOT) ? rest.slice(rest.lastIndexOf('@') + 1).replace(/\)$/, '').split(')')[0] : null;
    const exempt = (list, v) => {
      const [build, pkg, rest] = v.split('|');
      if (list === 'vanguardConfirmed') return possible.has(v);
      if (!possible.has(`${build}|${pkg}`)) return false;
      const iv = inlinedVersion(rest);
      // the inlined path is the same finding only for a version the baseline's notices named
      if (iv !== null) return possibleVersions.has(`${build}|${pkg}@${iv}`);
      if (list === 'duplicatePaths') return baseBundled.has(v);
      return false;
    };
    for (const k of ['bundledPaths', 'duplicatePaths', 'vanguardConfirmed', 'vanguardPossible', 'multiVersion']) {
      const known = new Set(bk[k] ?? []);
      for (const v of keys[k]) if (!known.has(v) && !exempt(k, v)) worse.push({ list: k, entry: v });
    }
    // unresolved attribution: compared item by item like everything else; an item the baseline has too is reported as
    // unresolved on both sides (the same result as the control), never dropped
    // unresolved attribution is red on the side that has it, whatever the baseline has (review 2d-a finding 8)
    for (const v of keys.unresolved) worse.push({ list: 'unresolved', entry: v });
    report.check = { baseline: path.resolve(opts.check), notComparable, newEntries: worse, redOnBothSides, gate: notComparable.length || worse.length ? 'fail' : redOnBothSides.length ? 'pass, with builds red on both sides' : 'pass' };
    if (notComparable.length) { console.error('\nNOT COMPARABLE WITH THE BASELINE:'); for (const n of notComparable) console.error(`  ${n}`); }
    if (worse.length) { console.error('\nNEW AGAINST THE BASELINE:'); console.table(worse.slice(0, 80)); }
    if (redOnBothSides.length) console.log(`red on both sides: ${redOnBothSides.join(', ')}`);
    console.log(`gate: ${report.check.gate}`);
    exit = notComparable.length || worse.length ? 1 : 0;
  }
  if (opts.out) {
    const tmp = `${path.resolve(opts.out)}.tmp-${process.pid}`;
    writeFileSync(tmp, `${JSON.stringify(report, null, 1)}\n`, { flag: 'wx' });
    renameSync(tmp, path.resolve(opts.out));
  }
  return exit;
}

if (process.argv[1]?.endsWith('/dup-check.mjs')) process.exit(main(process.argv.slice(2)));
