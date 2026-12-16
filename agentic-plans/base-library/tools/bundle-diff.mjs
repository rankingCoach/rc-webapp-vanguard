#!/usr/bin/env node
// Consumer bundle sizes by logical entry, and their comparison with a control (plan 02 §1 and §3, gate BL-G8).
// Never shipped.
//
// Files are matched by logical name (content hash removed), never by hashed file name, so a changed hash is not a
// "new chunk". Per build: total JS, CSS, maps and other files, raw and gzip, and the complete normalised digest of
// every emitted file (source maps included); per entry: the eager JS (the entry chunk and every chunk it reaches
// through static imports) and the eager CSS (the stylesheets those chunks import, and the ones an HTML entry links),
// plus what it reaches only through import().
//
// Usage:
//   node bundle-diff.mjs [--adapter rollup] --record <builds dir> [--out <side.json>] [--check <control side.json>]
//        [--tolerance <percent, default 0>] [--require-identical]
//   node bundle-diff.mjs --adapter next --record <dist dir> [--out <side.json>] [--check <control side.json> --policy report]
//
// Adapters (the consumer-specific part):
//   rollup  rc-webapp. <builds dir> is EVID/<loop>/<side>/builds as html/react/scripts/vanguard-base/build-all.sh
//           writes it (format 2): builds.json (the run's inventory: every build of plan §4.4 with its exit status) and,
//           per build that exited 0, manifests/<B>.json (build-manifest.mjs: per file the normalised path, its logical
//           name from the bundler's own chunk and asset names, kind, raw and gzip bytes and sha256 after the app-build
//           version stamp is replaced, and for each chunk Rollup's imports, dynamic imports and imported CSS).
//           The expected inventory B1 to B9 is fixed here; a build missing from builds.json, a build of another run,
//           a manifest of a failed build, a built build without its manifest, an empty manifest, a build without an
//           entry and a referenced file that is not in the build are evidence errors (exit 2), never "no difference".
//   next    Dineful (tools/next-adapter.mjs): files are mapped to routes with <dist>/diagnostics/route-bundle-stats.json
//           and each route's client reference manifest; --record is the dist dir (for example apps/web/.next-vg).
//           This generic comparison is NOT Dineful's gates G10.7 and G10.8 (pilot routes, shared chunks, the pilot
//           budget): with this adapter --check refuses unless --policy report is given, and then prints the per-route
//           differences without any verdict.
//
// --check (rollup): compares status with status for every expected build. A build that fails on both sides is
// "red on both sides" and the gate result says so; a build whose status differs from the control's fails. For builds
// that built on both sides: exit 1 when the total JS or CSS (raw or gzip) of the side or of one build, or the eager JS
// or CSS of one entry, is larger by more than --tolerance percent (0 for rc-webapp, plan §8), or an entry is missing.
// Every changed logical file is listed (grown, shrunk, new, removed, same size but other bytes, maps included); these
// lines do not fail the check by themselves. --require-identical (M0, plan §5.5 and §6) also fails every build whose
// complete normalised digest differs from the control's. Exit: 0 pass, 1 fail, 2 usage or evidence error.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { bundleDiffBuilds } from './next-adapter.mjs';

const HELP = `
bundle-diff.mjs: consumer bundle sizes by logical entry, compared with a control (BL plan 02 §1, §3).

  node bundle-diff.mjs [--adapter rollup|next] --record <builds dir> [--out <side.json>]
       [--check <control side.json>] [--tolerance <percent>] [--require-identical] [--policy report]

  --adapter            rollup (default; rc-webapp builds written by build-all.sh, format 2)
                       next (Dineful: --record is the Next.js dist dir)
  --record             the side's builds folder (rollup) or dist dir (next)
  --out                write the record (and the comparison, with --check) as JSON
  --check              the control's record; exit 1 when a status differs, a total or an entry's eager size is larger
  --tolerance          allowed growth in percent (default 0)
  --require-identical  also fail every build whose complete normalised digest differs from the control (M0)
  --policy report      required with --adapter next and --check: per-route differences, no verdict (not G10.7/G10.8)

Exit: 0 pass (record: every expected build built), 1 a check failed (record: a build failed), 2 usage or evidence error.
`;
const VALUE_FLAGS = ['--adapter', '--record', '--out', '--check', '--tolerance', '--policy'];
const BOOL_FLAGS = ['--require-identical'];
function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') o.help = true;
    else if (BOOL_FLAGS.includes(a)) o[a.slice(2)] = true;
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
export class EvidenceError extends Error {}
const evidence = (message) => { throw new EvidenceError(message); };
const readJson = (f) => JSON.parse(readFileSync(f, 'utf8'));
const sha256 = (s) => createHash('sha256').update(s).digest('hex');

// Plan §4.4: the builds of one rc-webapp side. Every one must appear in builds.json with its status.
export const ROLLUP_EXPECTED = [
  { id: 'B1', folder: 'app-build' },
  { id: 'B2', folder: 'build-nexus' },
  { id: 'B3', folder: 'build' },
  { id: 'B4', folder: 'build-widgets' },
  { id: 'B5', folder: 'build-editor-bridge' },
  { id: 'B6', folder: 'widget-image-build' },
  { id: 'B7', folder: 'widget-preview-build' },
  { id: 'B8', folder: 'design-runtime' },
  { id: 'B9', folder: 'design-runtime-screens' },
];

// ---------------------------------------------------------------------------------------------------------------
// Adapter boundary. An adapter returns Build[]:
//   { name, status: 'built'|'failed', exit?, digest?,
//     files: [{ path, logical, kind: 'js'|'css'|'html'|'map'|'other', raw, gzip, sha256 }],
//     entries: [{ name, js: [paths], css: [paths] }],            // eager closure, paths of `files`
//     lazy: { [entry name]: [paths] } }
// A failed build has no files and no entries. An adapter throws EvidenceError when its evidence is incomplete.
// ---------------------------------------------------------------------------------------------------------------
const adapters = {
  rollup: { load: loadRollup, expected: ROLLUP_EXPECTED.map((b) => b.id) },
  next: { load: (dir) => bundleDiffBuilds(dir), expected: null },
};

// builds.json of build-all.sh (format 2), checked against the expected inventory. Returns [{ id, folder, row, run }].
export function loadInventory(dir) {
  const inventoryFile = path.join(dir, 'builds.json');
  if (!existsSync(inventoryFile)) evidence(`${inventoryFile} does not exist (run build-all.sh first)`);
  const inv = readJson(inventoryFile);
  if (inv.format !== 2) evidence(`${inventoryFile}: format ${inv.format ?? 'none'}, expected 2 (re-run build-all.sh)`);
  if (!inv.run) evidence(`${inventoryFile}: no run id`);
  if (inv.complete !== true) evidence(`${inventoryFile}: an incomplete run (--only ${inv.selection ?? '?'}); a side needs every build`);
  const rows = new Map();
  for (const r of inv.builds ?? []) {
    if (rows.has(r.id)) evidence(`${inventoryFile}: ${r.id} listed twice`);
    rows.set(r.id, r);
  }
  const unexpected = [...rows.keys()].filter((id) => !ROLLUP_EXPECTED.some((b) => b.id === id));
  if (unexpected.length) evidence(`${inventoryFile}: builds outside the expected inventory: ${unexpected.join(', ')}`);
  return ROLLUP_EXPECTED.map(({ id, folder }) => {
    const r = rows.get(id);
    if (!r) evidence(`${inventoryFile}: expected build ${id} (${folder}) is missing; a missing build is never "nothing to compare"`);
    if (r.run !== inv.run) evidence(`${id}: run ${r.run} is not the inventory's run ${inv.run} (stale evidence)`);
    if (r.folder !== folder) evidence(`${id}: folder ${r.folder}, expected ${folder}`);
    if (r.status === 'failed' && (!Number.isInteger(r.exit) || r.exit === 0)) evidence(`${id}: status failed with exit ${r.exit}`);
    if (r.status !== 'failed' && (r.status !== 'built' || r.exit !== 0)) evidence(`${id}: status ${r.status} with exit ${r.exit} (an evidence error in build-all.sh is not a build result)`);
    return { id, folder, row: r, run: inv.run };
  });
}

export function loadRollup(dir) {
  return loadInventory(dir).map(({ id, folder, row: r, run }) => {
    const name = `${id} ${folder}`;
    const manifestFile = path.join(dir, 'manifests', `${id}.json`);
    if (r.status === 'failed') {
      if (existsSync(manifestFile)) evidence(`${id}: failed, but ${manifestFile} exists (stale evidence)`);
      return { name, id, status: 'failed', exit: r.exit, files: [], entries: [], lazy: {} };
    }
    if (!existsSync(manifestFile)) evidence(`${id}: built, but ${manifestFile} is missing`);
    const m = readJson(manifestFile);
    if (m.format !== 2) evidence(`${manifestFile}: format ${m.format ?? 'none'}, expected 2`);
    if (m.run !== run) evidence(`${manifestFile}: run ${m.run}, inventory run ${run} (stale manifest)`);
    if (m.digest !== r.manifestDigest) evidence(`${manifestFile}: digest ${m.digest} is not the one builds.json recorded (${r.manifestDigest})`);
    if (!m.files?.length) evidence(`${manifestFile}: no file`);
    if (!m.bundleMeta?.chunks) evidence(`${manifestFile}: no bundle metadata (the build did not run through vite.stats.config.ts)`);
    const folderDir = path.join(dir, folder);
    // chunks Vite discarded with nothing rendered (CSS-only), proven by build-manifest.mjs against the module list;
    // Rollup's chunk records may still name them as imports
    const discarded = new Set((m.stats?.discardedEmptyChunks ?? []).map((d) => (m.stamp ? d.file.split(m.stamp).join(m.token) : d.file)));
    const { entries, lazy } = rollupEntries(folderDir, m.files, `${id}`, discarded);
    if (!entries.length) evidence(`${id}: no entry found in the bundle metadata`);
    return { name, id, status: 'built', exit: 0, digest: m.digest, files: m.files, entries, lazy };
  });
}

// Entries from the bundler's own metadata (build-manifest.mjs copies Rollup's chunk records into the manifest).
export function rollupEntries(root, files, label, discarded = new Set()) {
  const byNorm = new Map(files.map((f) => [f.normPath ?? f.path, f]));
  const toPath = (norm) => {
    const f = byNorm.get(norm);
    if (!f && discarded.has(norm)) return null;
    if (!f) evidence(`${label}: the bundle metadata references ${norm}, which is not in the build`);
    return f.path;
  };
  const chunkOf = new Map(files.filter((f) => f.bundle?.type === 'chunk').map((f) => [f.path, f.bundle]));
  const closure = (starts, withDynamic) => {
    const seen = new Set();
    const stack = [...starts];
    while (stack.length) {
      const p = stack.pop();
      if (seen.has(p)) continue;
      seen.add(p);
      const c = chunkOf.get(p);
      if (!c) continue;
      for (const i of c.imports ?? []) { const q = toPath(i); if (q) stack.push(q); }
      if (withDynamic) for (const i of c.dynamicImports ?? []) { const q = toPath(i); if (q) stack.push(q); }
    }
    return seen;
  };
  const cssOf = (jsPaths) => {
    const css = new Set();
    for (const p of jsPaths) for (const c of chunkOf.get(p)?.importedCss ?? []) { const q = toPath(c); if (q) css.add(q); };
    return css;
  };
  const entries = [];
  const lazy = {};
  const covered = new Set();
  // HTML entries: their module scripts and stylesheets; every local reference must be in the build
  for (const h of files.filter((f) => f.kind === 'html')) {
    const src = readFileSync(path.join(root, h.path), 'utf8');
    const refs = (re) => [...src.matchAll(re)].map((m) => m[1] ?? m[2]).filter((u) => !/^(?:[a-z]+:)?\/\//i.test(u) && !u.startsWith('data:'));
    const resolve = (u) => {
      const clean = u.split(/[?#]/)[0];
      const rel = clean.startsWith('/')
        ? files.find((f) => clean.endsWith(`/${f.path}`) || clean === `/${f.path}`)?.path
        : path.posix.normalize(path.posix.join(path.posix.dirname(h.path), clean));
      if (!rel || !files.some((f) => f.path === rel)) evidence(`${label}: ${h.path} references ${u}, which is not in the build`);
      return rel;
    };
    const scripts = refs(/<script[^>]*\bsrc="([^"]+)"/g).map(resolve);
    const links = refs(/<link[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"|<link[^>]*\bhref="([^"]+)"[^>]*\brel="stylesheet"/g).map(resolve);
    if (!scripts.length && !links.length) continue; // a static page (public/ copy), not an entry
    const js = closure(scripts, false);
    const all = closure(scripts, true);
    for (const s of scripts) covered.add(s);
    const name = `html ${h.logical}`;
    entries.push({ name, js: [...js], css: [...new Set([...links, ...cssOf(js)])] });
    lazy[name] = [...all].filter((p) => !js.has(p));
  }
  for (const [p, c] of chunkOf) {
    if (!c.isEntry || covered.has(p)) continue;
    const js = closure([p], false);
    const all = closure([p], true);
    const name = `entry ${c.facade ?? byNorm.get(files.find((f) => f.path === p).normPath).logical}`;
    if (entries.some((e) => e.name === name)) evidence(`${label}: two entries named ${name}`);
    entries.push({ name, js: [...js], css: [...cssOf(js)] });
    lazy[name] = [...all].filter((x) => !js.has(x));
  }
  return { entries, lazy };
}

// ---------------------------------------------------------------------------------------------------------------
// Shared part.
// ---------------------------------------------------------------------------------------------------------------
const sum = (list, key) => list.reduce((s, f) => s + f[key], 0);
const size = (list) => ({ files: list.length, raw: sum(list, 'raw'), gzip: sum(list, 'gzip') });
const KINDS = ['js', 'css', 'html', 'map', 'other'];

export function summarise(loaded) {
  return loaded.map((b) => {
    if (b.status !== 'built') return { build: b.name, status: b.status, exit: b.exit ?? null };
    const byPath = new Map(b.files.map((f) => [f.path, f]));
    const pick = (paths) => paths.map((p) => byPath.get(p) ?? evidence(`${b.name}: entry file ${p} is not in the build`));
    const logical = {};
    for (const f of b.files) {
      const l = (logical[f.logical] ??= { kind: f.kind, count: 0, raw: 0, gzip: 0, sha256: [] });
      l.count += 1; l.raw += f.raw; l.gzip += f.gzip; l.sha256.push(f.idSha256 ?? f.sha256); // identity: Rollup hash tokens replaced (build-manifest.mjs)
    }
    for (const l of Object.values(logical)) l.sha256.sort();
    const totals = Object.fromEntries(KINDS.map((k) => [k, size(b.files.filter((f) => f.kind === k))]));
    totals.all = size(b.files);
    return {
      build: b.name,
      status: 'built',
      exit: b.exit ?? 0,
      digest: b.digest ?? sha256(b.files.map((f) => `${f.normPath ?? f.path}\t${f.sha256}`).sort().join('\n')),
      totals,
      entries: Object.fromEntries(b.entries.map((e) => [e.name, { eagerJs: size(pick(e.js)), eagerCss: size(pick(e.css)), lazyJs: size(pick(b.lazy[e.name] ?? []).filter((f) => f.kind === 'js')) }])),
      logical,
    };
  });
}

export function compare(record, base, { tolerance = 0, requireIdentical = false } = {}) {
  const failures = [];
  const changes = [];
  const fail = (what, metric = '-', control = null, candidate = null) => failures.push({ what, metric, control, candidate, delta: control != null && candidate != null ? candidate - control : null });
  if (base.format !== 2) fail(`control record has format ${base.format ?? 'none'}, expected 2 (re-derive it with this tool)`);
  if (base.adapter !== record.adapter) fail(`adapter ${record.adapter} against a control of adapter ${base.adapter}`);
  if (JSON.stringify(base.inventory?.expected ?? null) !== JSON.stringify(record.inventory?.expected ?? null)) fail(`expected inventory ${JSON.stringify(record.inventory?.expected)} differs from the control's ${JSON.stringify(base.inventory?.expected)}`);
  const over = (a, b) => a > b * (1 + tolerance / 100);
  const cmp = (label, cur, old) => { for (const k of ['raw', 'gzip']) if (over(cur[k], old[k])) fail(label, k, old[k], cur[k]); };
  const baseBuilds = new Map((base.builds ?? []).map((b) => [b.build, b]));
  const redOnBothSides = [];
  const identical = [];
  const notIdentical = [];
  for (const b of record.builds) {
    const o = baseBuilds.get(b.build);
    if (!o) { fail(`${b.build}: not in the control`); continue; }
    if (o.status !== b.status) { fail(`${b.build}: ${b.status} here, ${o.status} on the control`); continue; }
    if (b.status !== 'built') { redOnBothSides.push(b.build); continue; }
    cmp(`${b.build} total JS`, b.totals.js, o.totals.js);
    cmp(`${b.build} total CSS`, b.totals.css, o.totals.css);
    for (const [name, e] of Object.entries(o.entries)) {
      const c = b.entries[name];
      if (!c) { fail(`${b.build} entry ${name}: missing`); continue; }
      cmp(`${b.build} entry ${name} eager JS`, c.eagerJs, e.eagerJs);
      cmp(`${b.build} entry ${name} eager CSS`, c.eagerCss, e.eagerCss);
    }
    for (const name of Object.keys(b.entries)) if (!o.entries[name]) changes.push({ build: b.build, file: `entry ${name}`, change: 'new entry', control: 0, candidate: b.entries[name].eagerJs.raw, delta: b.entries[name].eagerJs.raw });
    const names = new Set([...Object.keys(o.logical), ...Object.keys(b.logical)]);
    for (const n of [...names].sort()) {
      const x = o.logical[n]; const y = b.logical[n];
      if (!x) changes.push({ build: b.build, file: n, change: 'new', control: 0, candidate: y.raw, delta: y.raw });
      else if (!y) changes.push({ build: b.build, file: n, change: 'removed', control: x.raw, candidate: 0, delta: -x.raw });
      else if (x.sha256.join() !== y.sha256.join()) changes.push({ build: b.build, file: n, change: y.raw > x.raw ? 'grown' : y.raw < x.raw ? 'shrunk' : 'other bytes', control: x.raw, candidate: y.raw, delta: y.raw - x.raw });
    }
    if (o.digest && o.digest === b.digest) identical.push(b.build);
    else {
      notIdentical.push(b.build);
      if (requireIdentical) fail(`${b.build}: normalised digest ${String(b.digest).slice(0, 12)} differs from the control's ${String(o.digest).slice(0, 12)} (M0 requires byte-identical builds)`);
    }
  }
  for (const b of base.builds ?? []) if (!record.builds.some((x) => x.build === b.build)) fail(`${b.build}: missing on this side`);
  // side totals over the builds that built (statuses are equal build by build, or a failure is already recorded)
  cmp('side total JS', record.totals.js, base.totals.js);
  cmp('side total CSS', record.totals.css, base.totals.css);
  const gate = failures.length ? 'fail' : redOnBothSides.length ? 'pass, with builds red on both sides' : 'pass';
  return { tolerancePercent: tolerance, requireIdentical, failures, changes, identicalBuilds: identical, notIdenticalBuilds: notIdentical, redOnBothSides, gate };
}

// Per-route differences for the next adapter: a report, never a verdict on Dineful's G10.7 or G10.8.
export function routeReport(record, base) {
  const cur = record.builds[0]?.entries ?? {};
  const old = base.builds?.[0]?.entries ?? {};
  const rows = [];
  for (const r of [...new Set([...Object.keys(old), ...Object.keys(cur)])].sort()) {
    const a = old[r]; const b = cur[r];
    const d = (k, m) => (b ? b[k][m] : 0) - (a ? a[k][m] : 0);
    rows.push({ route: r, change: !a ? 'new route' : !b ? 'removed route' : d('eagerJs', 'raw') || d('eagerCss', 'raw') || d('eagerJs', 'gzip') || d('eagerCss', 'gzip') ? 'differs' : 'same size',
      jsRawControl: a?.eagerJs.raw ?? null, jsRaw: b?.eagerJs.raw ?? null, jsRawDelta: d('eagerJs', 'raw'), jsGzipDelta: d('eagerJs', 'gzip'),
      cssRawControl: a?.eagerCss.raw ?? null, cssRaw: b?.eagerCss.raw ?? null, cssRawDelta: d('eagerCss', 'raw'), cssGzipDelta: d('eagerCss', 'gzip') });
  }
  return rows;
}

export function main(argv) {
  const opts = parseArgs(argv);
  if (opts.help) usage();
  if (!opts.record) usage('--record <builds dir> is required');
  if (!existsSync(opts.record)) usage(`${opts.record} does not exist`);
  const adapterName = opts.adapter ?? 'rollup';
  const adapter = adapters[adapterName];
  if (!adapter) usage(`unknown adapter ${opts.adapter}`);
  const tolerance = Number(opts.tolerance ?? 0);
  if (!Number.isFinite(tolerance) || tolerance < 0) usage('--tolerance must be a number >= 0');
  if (opts.policy !== undefined && opts.policy !== 'report') usage(`unknown policy ${opts.policy} (only "report" exists)`);
  if (opts.policy && adapterName !== 'next') usage('--policy applies to --adapter next only');
  if (adapterName === 'next' && opts.check && opts.policy !== 'report')
    usage('--check with --adapter next refuses to give a verdict: this generic comparison is not Dineful\'s G10.7 or G10.8. Pass --policy report for the per-route differences');
  if (adapterName === 'next' && opts['require-identical']) usage('--require-identical applies to the rollup adapter');
  if (opts.out && opts.check && existsSync(opts.out) && realpathSync(opts.out) === realpathSync(opts.check)) usage('--out must not name the --check file');
  // the control is read before anything is written
  let base = null;
  if (opts.check) {
    if (!existsSync(opts.check)) usage(`--check ${opts.check} does not exist`);
    base = readJson(opts.check);
    if (base.tool !== 'bundle-diff.mjs') usage(`--check ${opts.check} is not a bundle-diff record`);
  }

  let loaded;
  try {
    loaded = adapter.load(path.resolve(opts.record));
  } catch (e) {
    if (e instanceof EvidenceError || adapterName === 'next') { console.error(`EVIDENCE ERROR: ${e.message}`); process.exit(2); }
    throw e;
  }
  let builds;
  try { builds = summarise(loaded); } catch (e) { if (e instanceof EvidenceError) { console.error(`EVIDENCE ERROR: ${e.message}`); process.exit(2); } throw e; }
  const built = builds.filter((b) => b.status === 'built');
  const total = (k) => ({ raw: built.reduce((s, b) => s + b.totals[k].raw, 0), gzip: built.reduce((s, b) => s + b.totals[k].gzip, 0), files: built.reduce((s, b) => s + b.totals[k].files, 0) });
  const failed = builds.filter((b) => b.status !== 'built').map((b) => b.build);
  const record = {
    tool: 'bundle-diff.mjs',
    format: 2,
    generated: new Date().toISOString(),
    adapter: adapterName,
    record: path.resolve(opts.record),
    inventory: { expected: adapter.expected ?? builds.map((b) => b.build), built: built.map((b) => b.build), failed },
    totals: Object.fromEntries([...KINDS, 'all'].map((k) => [k, total(k)])),
    builds,
  };

  console.table(builds.map((b) => (b.status === 'built'
    ? { build: b.build, status: b.status, jsFiles: b.totals.js.files, jsRaw: b.totals.js.raw, jsGzip: b.totals.js.gzip, cssFiles: b.totals.css.files, cssRaw: b.totals.css.raw, cssGzip: b.totals.css.gzip, mapRaw: b.totals.map.raw, entries: Object.keys(b.entries).length, digest: b.digest.slice(0, 12) }
    : { build: b.build, status: `FAILED (exit ${b.exit})` })));
  console.log(`total JS ${record.totals.js.raw} B raw, ${record.totals.js.gzip} B gzip; total CSS ${record.totals.css.raw} B raw, ${record.totals.css.gzip} B gzip (${built.length} built builds)`);
  if (failed.length) console.log(`RED on this side: ${failed.join(', ')} failed`);

  let exit = failed.length ? 1 : 0;
  if (base && opts.policy === 'report') {
    const rows = routeReport(record, base);
    record.check = { baseline: path.resolve(opts.check), policy: 'report', verdict: null, note: 'report only: this is not Dineful\'s G10.7 or G10.8, which are not evaluated here', routes: rows };
    console.log(`\ncompared with ${opts.check} (policy report): ${rows.filter((r) => r.change !== 'same size').length} of ${rows.length} routes differ`);
    console.table(rows.filter((r) => r.change !== 'same size'));
    console.log('NO VERDICT: G10.7 and G10.8 are not evaluated by this comparison.');
    exit = 0;
  } else if (base) {
    const c = compare(record, base, { tolerance, requireIdentical: Boolean(opts['require-identical']) });
    record.check = { baseline: path.resolve(opts.check), ...c };
    console.log(`\ncompared with ${opts.check}: ${c.changes.length} changed logical files (maps included), ${c.failures.length} failures`);
    console.log(`identical builds (complete normalised digest): ${c.identicalBuilds.join(', ') || 'none'}; not identical: ${c.notIdenticalBuilds.join(', ') || 'none'}`);
    if (c.redOnBothSides.length) console.log(`red on both sides (failed on the control and here): ${c.redOnBothSides.join(', ')}`);
    if (c.changes.length) console.table(c.changes.slice(0, 80));
    if (c.failures.length) { console.error('ABOVE THE CONTROL OR NOT COMPARABLE:'); console.table(c.failures); }
    console.log(`gate: ${c.gate}`);
    exit = c.failures.length ? 1 : 0;
  }
  if (opts.out) writeFileSync(opts.out, `${JSON.stringify(record, null, 1)}\n`);
  return exit;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('/bundle-diff.mjs')) process.exit(main(process.argv.slice(2)));
