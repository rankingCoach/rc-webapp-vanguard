#!/usr/bin/env node
// Consumer bundle sizes by logical entry, and their comparison with a control (plan 02 §1 and §3, gate BL-G8).
// Never shipped.
//
// Files are matched by logical name (content hash removed), never by hashed file name, so a changed hash is not a
// "new chunk". Per build: total JS and CSS, raw and gzip; per entry: the eager JS (the entry chunk and every chunk it
// reaches through static imports) and the eager CSS, plus what it reaches only through import().
//
// Usage:
//   node bundle-diff.mjs [--adapter rollup] --record <builds dir> [--out <side.json>] [--check <control side.json>]
//        [--tolerance <percent, default 0>]
//
// Adapters (the consumer-specific part):
//   rollup  rc-webapp. <builds dir> is EVID/<loop>/<side>/builds as html/react/scripts/vanguard-base/build-all.sh
//           writes it: one folder per build and manifests/<B>.json (build-manifest.mjs: per file the normalised
//           path, logical name, raw and gzip bytes and sha256, after the app-build version stamp is replaced).
//           Entries: a Vite manifest (.vite/manifest.json) when the build writes one; otherwise every HTML file
//           (its module scripts and stylesheets) plus the entry chunks of the build's module list (--stats,
//           default <record>/../stats/<folder>.json, written by vite.stats.config.ts); without a module list, every
//           JS file no other file names. Eager closure: static
//           `import … from "./x.js"` / `import "./x.js"` / `export … from` in the built ES modules.
//   next    Dineful. NOT IMPLEMENTED: it will map files to routes with .next/diagnostics/route-bundle-stats.json
//           and each route's client reference manifest, and return the same record shape. Exits 2 today.
//
// --check: exit 1 when, against the control, the total JS or CSS (raw or gzip) of the whole side or of one build,
// or the eager JS or CSS of one entry, is larger by more than --tolerance percent (0 for rc-webapp, plan §8), or an
// entry is missing. Every changed logical file is listed (grown, shrunk, new, removed, same size but other bytes);
// these lines do not fail the check by themselves. Usage errors exit 2.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const HELP = `
bundle-diff.mjs: consumer bundle sizes by logical entry, compared with a control (BL plan 02 §1, §3).

  node bundle-diff.mjs [--adapter rollup|next] --record <builds dir> [--out <side.json>]
       [--check <control side.json>] [--tolerance <percent>]

  --adapter    rollup (default; rc-webapp builds written by build-all.sh) | next (Dineful; not implemented, exits 2)
  --record     the side's builds folder
  --stats      the side's module lists (rollup adapter; default: <record>/../stats); entry chunks come from there
  --out        write the record (and the comparison, with --check) as JSON
  --check      the control's record; exit 1 when a total or an entry's eager size is larger
  --tolerance  allowed growth in percent (default 0)
`;
const VALUE_FLAGS = ['--adapter', '--record', '--stats', '--out', '--check', '--tolerance'];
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
const readJson = (f) => JSON.parse(readFileSync(f, 'utf8'));

// ---------------------------------------------------------------------------------------------------------------
// Adapter boundary. An adapter returns Build[]:
//   { name, files: [{ path, logical, kind: 'js'|'css'|'html'|'map'|'other', raw, gzip, sha256 }],
//     entries: [{ name, js: [paths], css: [paths] }],            // eager closure, paths of `files`
//     lazy: { [entry name]: [paths] } }
// ---------------------------------------------------------------------------------------------------------------
const adapters = {
  rollup: {
    load(dir) {
      const mdir = path.join(dir, 'manifests');
      if (!existsSync(mdir)) usage(`${mdir} does not exist (run build-all.sh first)`);
      return readdirSync(mdir).filter((f) => f.endsWith('.json')).sort().map((f) => {
        const m = readJson(path.join(mdir, f));
        const folder = path.join(dir, path.basename(m.dir));
        const root = existsSync(folder) ? folder : m.dir;
        const stats = path.join(opts.stats ? path.resolve(opts.stats) : path.join(dir, '..', 'stats'), `${path.basename(m.dir)}.json`);
        return { name: `${m.build} ${path.basename(m.dir)}`, ...rollupEntries(root, m.files, existsSync(stats) ? stats : null) };
      });
    },
  },
  next: {
    load() {
      console.error(
        'error: the next adapter (Dineful) is not implemented yet. It is to map files to routes through\n' +
          '.next/diagnostics/route-bundle-stats.json and the client reference manifests, and return the Build shape\n' +
          'documented in bundle-diff.mjs.',
      );
      process.exit(2);
    },
  },
};

function rollupEntries(root, files, statsFile) {
  const byPath = new Map(files.map((f) => [f.path, f]));
  const read = (p) => readFileSync(path.join(root, p), 'utf8');
  const resolveRel = (from, spec) => path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));
  const viteManifest = ['.vite/manifest.json', 'manifest.json'].find((p) => byPath.has(p));
  const entries = [];
  const lazy = {};
  if (viteManifest) {
    const vm = readJson(path.join(root, viteManifest));
    const walk = (key, seen, css) => {
      const c = vm[key];
      if (!c || seen.has(c.file)) return;
      seen.add(c.file);
      for (const s of c.css ?? []) css.add(s);
      for (const i of c.imports ?? []) walk(i, seen, css);
    };
    for (const [key, c] of Object.entries(vm)) {
      if (!c.isEntry) continue;
      const js = new Set();
      const css = new Set();
      walk(key, js, css);
      if (c.file.endsWith('.css')) { js.delete(c.file); css.add(c.file); }
      const all = new Set(js);
      const dyn = [...(c.dynamicImports ?? [])];
      while (dyn.length) { const k = dyn.pop(); const d = vm[k]; if (!d || all.has(d.file)) continue; all.add(d.file); dyn.push(...(d.imports ?? []), ...(d.dynamicImports ?? [])); }
      const name = files.find((f) => f.path === c.file)?.logical ?? c.file;
      entries.push({ name, js: [...js].filter((p) => byPath.has(p)), css: [...css].filter((p) => byPath.has(p)) });
      lazy[name] = [...all].filter((p) => !js.has(p) && byPath.has(p));
    }
    return { files, entries, lazy };
  }
  const jsFiles = files.filter((f) => f.kind === 'js').map((f) => f.path);
  const text = new Map(jsFiles.map((p) => [p, read(p)]));
  const STATIC = /(?:^|[^\w$.])(?:import|export)\s*(?:[\w$*{}\s,]*?\s*from\s*)?["'](\.{1,2}\/[^"']+)["']/g;
  const DYNAMIC = /(?:^|[^\w$.])import\(\s*["'](\.{1,2}\/[^"']+)["']\s*\)/g;
  const edges = new Map();
  for (const [p, src] of text) {
    const s = new Set(); const d = new Set();
    for (const m of src.matchAll(STATIC)) { const t = resolveRel(p, m[1]); if (byPath.has(t)) s.add(t); }
    for (const m of src.matchAll(DYNAMIC)) { const t = resolveRel(p, m[1]); if (byPath.has(t)) d.add(t); }
    edges.set(p, { s, d });
  }
  const closure = (starts, withDynamic) => {
    const seen = new Set(); const stack = [...starts];
    while (stack.length) {
      const p = stack.pop(); if (seen.has(p) || !edges.has(p)) continue; seen.add(p);
      const e = edges.get(p); stack.push(...e.s); if (withDynamic) stack.push(...e.d);
    }
    return seen;
  };
  // HTML entries
  const named = new Set();
  for (const h of files.filter((f) => f.kind === 'html')) {
    const src = read(h.path);
    const scripts = [...src.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => resolveRel(h.path, m[1].replace(/^\//, './')));
    const links = [...src.matchAll(/<link[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"|<link[^>]*\bhref="([^"]+)"[^>]*\brel="stylesheet"/g)].map((m) => resolveRel(h.path, (m[1] ?? m[2]).replace(/^\//, './')));
    const js = closure(scripts.filter((p) => byPath.has(p)), false);
    const all = closure(scripts.filter((p) => byPath.has(p)), true);
    for (const p of all) named.add(p);
    entries.push({ name: h.logical, js: [...js], css: links.filter((p) => byPath.has(p)) });
    lazy[h.logical] = [...all].filter((p) => !js.has(p));
  }
  // Entry chunks from the module list (rollup-plugin-visualizer raw data of the same build): the chunk each entry
  // module is rendered into. Without a module list: every JS file whose name appears in no other file.
  if (statsFile) {
    const data = readJson(statsFile);
    const chunks = new Set();
    for (const meta of Object.values(data.nodeMetas)) if (meta.isEntry) for (const f of Object.keys(meta.moduleParts ?? {})) chunks.add(f);
    const missing = [...chunks].filter((p) => !byPath.has(p));
    if (missing.length) console.error(`warning: ${statsFile}: entry chunks not in the build: ${missing.join(', ')} (the module list is from another build)`);
    for (const p of [...chunks].filter((c) => byPath.has(c) && !named.has(c)).sort()) {
      const js = closure([p], false);
      const all = closure([p], true);
      const name = byPath.get(p).logical;
      entries.push({ name, js: [...js], css: [] });
      lazy[name] = [...all].filter((x) => !js.has(x));
    }
    if (!missing.length) return { files, entries, lazy };
  }
  // JS roots: files whose name appears in no other file of the build
  const referencedBy = new Map(); // basename -> number of other files that name it
  for (const [q, src] of text) {
    const own = path.posix.basename(q);
    for (const t of new Set(src.match(/[\w$@~.-]+\.m?js\b/g) ?? [])) if (t !== own) referencedBy.set(t, (referencedBy.get(t) ?? 0) + 1);
  }
  for (const p of jsFiles) {
    if (named.has(p)) continue;
    if (referencedBy.has(path.posix.basename(p))) continue;
    const js = closure([p], false);
    const all = closure([p], true);
    const name = byPath.get(p).logical;
    entries.push({ name, js: [...js], css: [] });
    lazy[name] = [...all].filter((x) => !js.has(x));
  }
  return { files, entries, lazy };
}

// ---------------------------------------------------------------------------------------------------------------
// Shared part.
// ---------------------------------------------------------------------------------------------------------------
const opts = parseArgs(process.argv.slice(2));
if (opts.help) usage();
if (!opts.record) usage('--record <builds dir> is required');
if (!existsSync(opts.record)) usage(`${opts.record} does not exist`);
const adapter = adapters[opts.adapter ?? 'rollup'];
if (!adapter) usage(`unknown adapter ${opts.adapter}`);
const tolerance = Number(opts.tolerance ?? 0);
if (!Number.isFinite(tolerance) || tolerance < 0) usage('--tolerance must be a number >= 0');

const sum = (list, key) => list.reduce((s, f) => s + f[key], 0);
const size = (list) => ({ files: list.length, raw: sum(list, 'raw'), gzip: sum(list, 'gzip') });
const builds = adapter.load(path.resolve(opts.record)).map((b) => {
  const byPath = new Map(b.files.map((f) => [f.path, f]));
  const pick = (paths) => paths.map((p) => byPath.get(p)).filter(Boolean);
  const logical = {};
  for (const f of b.files) {
    if (f.kind === 'map') continue;
    const l = (logical[f.logical] ??= { kind: f.kind, count: 0, raw: 0, gzip: 0, sha256: [] });
    l.count += 1; l.raw += f.raw; l.gzip += f.gzip; l.sha256.push(f.sha256);
  }
  for (const l of Object.values(logical)) l.sha256.sort();
  return {
    build: b.name,
    totals: { js: size(b.files.filter((f) => f.kind === 'js')), css: size(b.files.filter((f) => f.kind === 'css')), other: size(b.files.filter((f) => f.kind === 'other' || f.kind === 'html')), map: size(b.files.filter((f) => f.kind === 'map')) },
    entries: Object.fromEntries(b.entries.map((e) => [e.name, { eagerJs: size(pick(e.js)), eagerCss: size(pick(e.css)), lazyJs: size(pick(b.lazy[e.name] ?? []).filter((f) => f.kind === 'js')) }])),
    logical,
  };
});
const total = (k) => ({ raw: builds.reduce((s, b) => s + b.totals[k].raw, 0), gzip: builds.reduce((s, b) => s + b.totals[k].gzip, 0), files: builds.reduce((s, b) => s + b.totals[k].files, 0) });
const record = { tool: 'bundle-diff.mjs', generated: new Date().toISOString(), adapter: opts.adapter ?? 'rollup', record: path.resolve(opts.record), totals: { js: total('js'), css: total('css') }, builds };

console.table(builds.map((b) => ({ build: b.build, jsFiles: b.totals.js.files, jsRaw: b.totals.js.raw, jsGzip: b.totals.js.gzip, cssFiles: b.totals.css.files, cssRaw: b.totals.css.raw, cssGzip: b.totals.css.gzip, entries: Object.keys(b.entries).length })));
console.log(`total JS ${record.totals.js.raw} B raw, ${record.totals.js.gzip} B gzip; total CSS ${record.totals.css.raw} B raw, ${record.totals.css.gzip} B gzip`);

let failures = [];
if (opts.check) {
  if (!existsSync(opts.check)) usage(`--check ${opts.check} does not exist`);
  const base = readJson(opts.check);
  const over = (a, b) => a > b * (1 + tolerance / 100);
  const cmp = (label, cur, old) => { for (const k of ['raw', 'gzip']) if (over(cur[k], old[k])) failures.push({ what: label, metric: k, control: old[k], candidate: cur[k], delta: cur[k] - old[k] }); };
  cmp('side total JS', record.totals.js, base.totals.js);
  cmp('side total CSS', record.totals.css, base.totals.css);
  const changes = [];
  const baseBuilds = new Map(base.builds.map((b) => [b.build, b]));
  for (const b of builds) {
    const o = baseBuilds.get(b.build);
    if (!o) { failures.push({ what: `${b.build}: not in the control`, metric: '-', control: null, candidate: null, delta: null }); continue; }
    cmp(`${b.build} total JS`, b.totals.js, o.totals.js);
    cmp(`${b.build} total CSS`, b.totals.css, o.totals.css);
    for (const [name, e] of Object.entries(o.entries)) {
      const c = b.entries[name];
      if (!c) { failures.push({ what: `${b.build} entry ${name}: missing`, metric: '-', control: null, candidate: null, delta: null }); continue; }
      cmp(`${b.build} entry ${name} eager JS`, c.eagerJs, e.eagerJs);
      cmp(`${b.build} entry ${name} eager CSS`, c.eagerCss, e.eagerCss);
    }
    const names = new Set([...Object.keys(o.logical), ...Object.keys(b.logical)]);
    for (const n of [...names].sort()) {
      const x = o.logical[n]; const y = b.logical[n];
      if (!x) changes.push({ build: b.build, file: n, change: 'new', control: 0, candidate: y.raw, delta: y.raw });
      else if (!y) changes.push({ build: b.build, file: n, change: 'removed', control: x.raw, candidate: 0, delta: -x.raw });
      else if (x.sha256.join() !== y.sha256.join()) changes.push({ build: b.build, file: n, change: y.raw > x.raw ? 'grown' : y.raw < x.raw ? 'shrunk' : 'other bytes', control: x.raw, candidate: y.raw, delta: y.raw - x.raw });
    }
  }
  for (const b of base.builds) if (!builds.some((x) => x.build === b.build)) failures.push({ what: `${b.build}: missing on this side`, metric: '-', control: null, candidate: null, delta: null });
  record.check = { baseline: path.resolve(opts.check), tolerancePercent: tolerance, failures, changes, identicalBuilds: builds.filter((b) => !changes.some((c) => c.build === b.build)).map((b) => b.build) };
  console.log(`\ncompared with ${opts.check}: ${changes.length} changed logical files, ${failures.length} failures`);
  if (changes.length) console.table(changes.slice(0, 80));
  if (failures.length) { console.error('ABOVE THE CONTROL:'); console.table(failures); }
}
if (opts.out) writeFileSync(opts.out, `${JSON.stringify(record, null, 1)}\n`);
process.exit(failures.length ? 1 : 0);
