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
//           writes it: builds.json (format 2, the run's inventory: every build of plan §4.4 with its status) and, per
//           built build, manifests/<B>.json (build-manifest.mjs format 3) beside the preserved build folder <folder>/.
//           The record is RECOMPUTED from the preserved folder, never copied from the manifest (review 2d-a finding 19):
//           the folder must hold exactly the manifest's files (OS metadata files excepted), each with the recorded
//           stamp-normalised size and sha256; the identity (vg-identity-2, the block below, identical to
//           build-manifest.mjs's: Rollup hashes in file names and in the references to them replaced, every file node
//           and every reference edge in the digest), the gzip sizes and the digest are computed again and must equal
//           the manifest's and the inventory's; every bundler edge (imports, dynamic imports, imported CSS and
//           assets, source maps) and every sourceMappingURL resolves to a file of the build or a chunk proven
//           discarded; HTML entries are read with either quote style. Only the logical names, entry flags and
//           bundler edges come from the manifest. Cost on R0 (2026-12-16): about 20 s for B1 to B5, mostly gzip.
//           The expected inventory B1 to B9 is fixed here; a build missing from builds.json, a build of another run,
//           a manifest of a failed build, a built build without its manifest, an empty manifest, a build without an
//           entry and any mismatch above are evidence errors (exit 2), never "no difference".
//   next    Dineful (tools/next-adapter.mjs): files are mapped to routes with <dist>/diagnostics/route-bundle-stats.json
//           and each route's client reference manifest; --record is the dist dir (for example apps/web/.next-vg).
//           This generic comparison is NOT Dineful's gates G10.7 and G10.8 (pilot routes, shared chunks, the pilot
//           budget): with this adapter --check refuses unless --policy report is given, and then prints the per-route
//           differences without any verdict and exits 4 (no verdict), never 0.
//
// --check (rollup): compares status with status for every expected build. A build that fails on both sides is
// "red on both sides" and the gate result says so; a build whose status differs from the control's fails. For builds
// that built on both sides: exit 1 when the total JS or CSS (raw or gzip) of the side or of one build, or the eager JS
// or CSS of one entry, is larger by more than --tolerance percent (0 for rc-webapp, plan §8), or an entry exists on
// one side only (plan 02 §1: an item present on one side only counts as worse).
// Every changed logical file is listed (grown, shrunk, new, removed, same size but other bytes, maps included); these
// lines do not fail the check by themselves. --require-identical (M0, plan §5.5 and §6) also fails every build whose
// complete normalised digest differs from the control's (a difference only in which file references which shows as
// "reference edges"). The control must be a bundle-diff record of format 3 and of the same adapter, or the run is a
// usage error. Every option that takes a value needs a non-empty value. --out is written new and published by rename;
// it may not be an input (the control, or a file of the record folder; a hard link or a symlink included), and an
// earlier file under its name is removed first, so a refusal never leaves an earlier verdict there.
// Exit: 0 pass, 1 fail (record: a build is red), 2 usage or evidence error, 4 report without a verdict (next adapter).
// Known limits (2026-12-16; the loop that ends these repairs records them instead of changing code):
//   - An identity edge is a pair of files without its kind (static import, dynamic import, CSS, asset, map). The kind
//     of a CSS, asset or source-map edge follows from the target's file type; between two JS chunks a change of kind
//     (static to dynamic, or a dynamic import added beside a static one) also changes the importing chunk's emitted
//     bytes (an import statement against import() with Vite's preload helper), which the digest covers. Measured with
//     Vite 7 through vite.stats.config.ts on three variants of one entry (static, dynamic, both): the entry's
//     idSha256 and the build digest differed each time (F3 round 3, repro/edgekind).
//   - Positions of references are not in the identity: the digest holds the set of edges from a file, not where in the
//     file each reference stands. It matters in one case only: a candidate whose one file references two chunks of
//     the same Rollup name (for example `flag ? import("./index-<a>.js") : import("./index-<b>.js")`) and that swaps
//     which of the two each branch loads, changing nothing else; both builds then have the same digest (narrow review
//     B1, finding 7). Any other change of a reference changes the referring file's identity bytes or the edge set.
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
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

Exit: 0 pass (record: every expected build built), 1 a check failed (record: a build failed), 2 usage or evidence error,
4 a report without a verdict (--adapter next --policy report).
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
export class EvidenceError extends Error {}
const evidence = (message) => { throw new EvidenceError(message); };
const readJson = (f) => JSON.parse(readFileSync(f, 'utf8'));
const isLink = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };
const sha256 = (s) => createHash('sha256').update(s).digest('hex');

// <vg-identity-2> The same block is in rc-webapp html/react/scripts/vanguard-base/build-manifest.mjs; keep both identical.
export const IDENTITY_METHOD = "vg-identity-2";
const ID_STAMP_TOKEN = "VG_BUILD_VERSION";
const ID_HASH_TOKEN = "VG_HASH_";
const ID_TEXT = /\.(js|mjs|cjs|css|html|json|map|txt|svg|xml)$/i;
const ID_NAME_TOKEN = /(?<![A-Za-z0-9_$.\-])[A-Za-z0-9_$\-][A-Za-z0-9_$.\-]*/g;
const idSha = (buf) => createHash("sha256").update(buf).digest("hex");
// the stamp-normalised path and bytes of one file
export function idStampNormalise(p, buf, stamp) {
  if (!stamp) return { normPath: p, buf, stampHits: 0 };
  const normPath = p.split(stamp).join(ID_STAMP_TOKEN);
  if (!ID_TEXT.test(p)) return { normPath, buf, stampHits: 0 };
  const text = buf.toString("latin1");
  const stampHits = text.split(stamp).length - 1;
  return { normPath, buf: stampHits ? Buffer.from(text.split(stamp).join(ID_STAMP_TOKEN), "latin1") : buf, stampHits };
}
// edges the bundler recorded: [fromNormPath, toNormPath]
export function idMetaEdges(rows) {
  const edges = [];
  for (const r of rows) {
    const b = r.bundle;
    if (!b) continue;
    for (const k of ["imports", "dynamicImports", "importedCss", "importedAssets"]) for (const t of b[k] ?? []) edges.push([r.normPath, t]);
    if (b.sourcemap) edges.push([r.normPath, b.sourcemap]);
  }
  return edges;
}
// files: [{ normPath, buf }] (stamp-normalised); hashed: { normPath: identity basename } for every file whose name
// carries a Rollup hash; metaEdges: [[from, to]] normPaths; discarded: normPaths of chunks proven discarded (Rollup
// still names them as imports; an edge to one is left out). Returns per-file identity, edges, digest and problems.
export function vgIdentity(files, hashed, metaEdges, discarded = new Set()) {
  const problems = [];
  const byBase = new Map();
  for (const p of Object.keys(hashed)) {
    const b = p.slice(p.lastIndexOf("/") + 1);
    if (byBase.has(b)) problems.push(`ambiguous reference name ${b}: ${byBase.get(b)} and ${p}`);
    byBase.set(b, p);
    if (!/^[^/]*VG_HASH_[^/]*$/.test(hashed[p]) || hashed[p].length !== b.length) problems.push(`identity name ${hashed[p]} of ${p} does not replace one 8-character hash`);
  }
  const known = new Set(files.map((f) => f.normPath));
  for (const p of Object.keys(hashed)) if (!known.has(p)) problems.push(`hashed name ${p} is not a file of the build`);
  const per = new Map();
  for (const f of files) {
    let idBuf = f.buf;
    const targets = new Set();
    if (byBase.size && ID_TEXT.test(f.normPath)) {
      const text = f.buf.toString("latin1");
      const rewritten = text.replace(ID_NAME_TOKEN, (tok) => {
        let t = tok;
        for (;;) {
          const target = byBase.get(t);
          if (target) {
            targets.add(target);
            return hashed[target] + tok.slice(t.length);
          }
          const i = t.lastIndexOf(".");
          if (i <= 0) return tok;
          t = t.slice(0, i);
        }
      });
      if (rewritten !== text) idBuf = Buffer.from(rewritten, "latin1");
    }
    const dir = f.normPath.slice(0, f.normPath.lastIndexOf("/") + 1);
    const idPath = hashed[f.normPath] ? dir + hashed[f.normPath] : f.normPath;
    per.set(f.normPath, { idPath, idSha256: idSha(idBuf), idBuf, targets });
  }
  const node = (p) => `${per.get(p).idPath}@${per.get(p).idSha256}`;
  const nodes = new Map();
  for (const p of per.keys()) {
    const n = node(p);
    if (nodes.has(n)) problems.push(`ambiguous identity: ${nodes.get(n)} and ${p} are the same node ${n.slice(0, 60)}…`);
    nodes.set(n, p);
  }
  const edges = new Set();
  for (const [p, x] of per) for (const t of x.targets) edges.add(`${node(p)} -> ${node(t)}`);
  for (const [from, to] of metaEdges) {
    if (discarded.has(to) && !per.has(to)) continue;
    if (!per.has(from) || !per.has(to)) problems.push(`bundler edge ${from} -> ${to} names a file that is not in the build`);
    else edges.add(`${node(from)} -> ${node(to)}`);
  }
  const lines = [...[...per.values()].map((x) => `F\t${x.idPath}\t${x.idSha256}`), ...[...edges].map((e) => `E\t${e}`)].sort();
  return { problems, per, edges: [...edges].sort(), digest: idSha(lines.join("\n")) };
}
// </vg-identity-2>

const OS_METADATA = /^(\.DS_Store|\._.*|Thumbs\.db|desktop\.ini|\.Spotlight-V100|\.Trashes|\.fseventsd)$/;
function walkBuild(root, rel = '') {
  const out = [];
  for (const e of readdirSync(path.join(root, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (OS_METADATA.test(e.name)) continue;
    if (e.isDirectory()) out.push(...walkBuild(root, r));
    else if (e.isFile()) out.push(r);
    else evidence(`${path.join(root, r)} is neither a file nor a folder`);
  }
  return out;
}

// The preserved build folder against its manifest; returns the recomputed digest and the verified rows.
export function verifyBuild(folderDir, m, label) {
  if (!existsSync(folderDir)) evidence(`${label}: the build folder ${folderDir} is missing`);
  const rows = m.files;
  const onDisk = walkBuild(folderDir).sort();
  const listed = rows.map((r) => r.path).sort();
  const listedSet = new Set(listed);
  const diskSet = new Set(onDisk);
  const missing = listed.filter((p) => !diskSet.has(p));
  const extra = onDisk.filter((p) => !listedSet.has(p));
  if (missing.length) evidence(`${label}: ${missing.length} files of the manifest are not in ${folderDir} (${missing.slice(0, 3).join(', ')})`);
  if (extra.length) evidence(`${label}: ${extra.length} files in ${folderDir} are not in the manifest (${extra.slice(0, 3).join(', ')})`);
  const original = new Map();
  const files = rows.map((r) => {
    const n = idStampNormalise(r.path, readFileSync(path.join(folderDir, r.path)), m.stamp);
    original.set(r.path, n.buf);
    if (n.normPath !== r.normPath) evidence(`${label}: ${r.path} normalises to ${n.normPath}, the manifest says ${r.normPath}`);
    if (n.buf.length !== r.raw || idSha(n.buf) !== r.sha256) evidence(`${label}: ${r.path} is not the file the manifest recorded (size or sha256)`);
    return { normPath: r.normPath, buf: n.buf };
  });
  const discarded = new Set((m.stats?.discardedEmptyChunks ?? []).map((d) => (m.stamp ? d.file.split(m.stamp).join(m.token) : d.file)));
  const id = vgIdentity(files, m.identity?.hashed ?? {}, idMetaEdges(rows), discarded);
  if (id.problems.length) evidence(`${label}: ${id.problems.slice(0, 3).join('; ')}`);
  for (const r of rows) {
    const x = id.per.get(r.normPath);
    if (x.idPath !== r.idPath || x.idSha256 !== r.idSha256) evidence(`${label}: ${r.path}: identity differs from the manifest's`);
    if (gzipSync(x.idBuf, { level: 9 }).length !== r.gzip) evidence(`${label}: ${r.path}: gzip size differs from the manifest's`);
    // a source map a file names must be in the build
    if (/\.(m?js|cjs|css)$/.test(r.path)) {
      const own = original.get(r.path);
      const tail = own.subarray(Math.max(0, own.length - 400)).toString('latin1');
      const mm = tail.match(/[#@] sourceMappingURL=([^\s*]+)\s*(?:\*\/)?\s*$/);
      if (mm && !mm[1].startsWith('data:')) {
        const target = path.posix.normalize(path.posix.join(path.posix.dirname(r.path), mm[1].split(/[?#]/)[0]));
        const real = rows.find((q) => q.path === target || q.normPath === target);
        if (!real) evidence(`${label}: ${r.path} names the source map ${mm[1]}, which is not in the build`);
      }
    }
  }
  if (id.digest !== m.digest) evidence(`${label}: the recomputed digest ${id.digest.slice(0, 12)} is not the manifest's ${String(m.digest).slice(0, 12)}`);
  const edgesDigest = idSha(id.edges.join('\n'));
  return { digest: id.digest, edges: id.edges.length, edgesDigest };
}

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
    if (m.format !== 3) evidence(`${manifestFile}: format ${m.format ?? 'none'}, expected 3 (re-run build-all.sh)`);
    if (m.identity?.method !== IDENTITY_METHOD) evidence(`${manifestFile}: identity method ${m.identity?.method ?? 'none'}, expected ${IDENTITY_METHOD}`);
    if (m.run !== run) evidence(`${manifestFile}: run ${m.run}, inventory run ${run} (stale manifest)`);
    if (m.build !== id) evidence(`${manifestFile}: the manifest of build ${m.build}, not ${id}`);
    if (!m.files?.length) evidence(`${manifestFile}: no file`);
    if (!m.bundleMeta?.chunks) evidence(`${manifestFile}: no bundle metadata (the build did not run through vite.stats.config.ts)`);
    const folderDir = path.join(dir, folder);
    const v = verifyBuild(folderDir, m, id);
    if (v.digest !== r.manifestDigest) evidence(`${id}: the recomputed digest ${v.digest.slice(0, 12)} is not the one builds.json recorded (${String(r.manifestDigest).slice(0, 12)})`);
    // chunks Vite discarded with nothing rendered (CSS-only), proven by build-manifest.mjs against the module list;
    // Rollup's chunk records may still name them as imports
    const discarded = new Set((m.stats?.discardedEmptyChunks ?? []).map((d) => (m.stamp ? d.file.split(m.stamp).join(m.token) : d.file)));
    const { entries, lazy } = rollupEntries(folderDir, m.files, `${id}`, discarded);
    if (!entries.length) evidence(`${id}: no entry found in the bundle metadata`);
    return { name, id, status: 'built', exit: 0, digest: v.digest, edges: v.edges, edgesDigest: v.edgesDigest, files: m.files, entries, lazy };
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
    const resolve = (u) => {
      const clean = u.split(/[?#]/)[0];
      const rel = clean.startsWith('/')
        ? files.find((f) => clean.endsWith(`/${f.path}`) || clean === `/${f.path}`)?.path
        : path.posix.normalize(path.posix.join(path.posix.dirname(h.path), clean));
      if (!rel || !files.some((f) => f.path === rel)) evidence(`${label}: ${h.path} references ${u}, which is not in the build`);
      return rel;
    };
    // either quote style, and unquoted values; a stylesheet link whatever the order of its attributes
    const VAL = '(?:"([^"]*)"|\'([^\']*)\'|([^\\s"\'>]+))';
    const valueOf = (m) => m && (m[1] ?? m[2] ?? m[3]);
    const local = (u) => u && !/^(?:[a-z]+:)?\/\//i.test(u) && !u.startsWith('data:');
    const scriptRe = new RegExp(`<script\\b[^>]*?\\bsrc\\s*=\\s*${VAL}`, 'gi');
    const hrefRe = new RegExp(`\\bhref\\s*=\\s*${VAL}`, 'i');
    const scripts = [...src.matchAll(scriptRe)].map(valueOf).filter(local).map(resolve);
    const links = [...src.matchAll(/<link\b[^>]*>/gi)]
      .filter((t) => /\brel\s*=\s*(["']?)stylesheet\1/i.test(t[0]))
      .map((t) => valueOf(t[0].match(hrefRe)))
      .filter(local)
      .map(resolve);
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
const RECORD_FORMAT = 3;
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
      ...(b.edgesDigest ? { edges: b.edges, edgesDigest: b.edgesDigest } : {}),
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
  if (base.format !== RECORD_FORMAT) fail(`control record has format ${base.format ?? 'none'}, expected ${RECORD_FORMAT} (re-derive it with this tool)`);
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
    // an entry on this side only is worse, like one missing here (plan 02 §1)
    for (const name of Object.keys(b.entries)) if (!o.entries[name]) fail(`${b.build} entry ${name}: only on this side`, 'eager JS', 0, b.entries[name].eagerJs.raw);
    const names = new Set([...Object.keys(o.logical), ...Object.keys(b.logical)]);
    for (const n of [...names].sort()) {
      const x = o.logical[n]; const y = b.logical[n];
      if (!x) changes.push({ build: b.build, file: n, change: 'new', control: 0, candidate: y.raw, delta: y.raw });
      else if (!y) changes.push({ build: b.build, file: n, change: 'removed', control: x.raw, candidate: 0, delta: -x.raw });
      else if (x.sha256.join() !== y.sha256.join()) changes.push({ build: b.build, file: n, change: y.raw > x.raw ? 'grown' : y.raw < x.raw ? 'shrunk' : 'other bytes', control: x.raw, candidate: y.raw, delta: y.raw - x.raw });
    }
    if (o.edgesDigest && b.edgesDigest && o.edgesDigest !== b.edgesDigest) changes.push({ build: b.build, file: '(reference edges)', change: 'which file references which differs', control: o.edges, candidate: b.edges, delta: b.edges - o.edges });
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
  // --out: never an input (the control, or anything inside the record folder), not even through a link
  if (opts.out) {
    const outAbs = path.resolve(opts.out);
    const recAbs = realpathSync(opts.record);
    const outDirReal = existsSync(path.dirname(outAbs)) ? realpathSync(path.dirname(outAbs)) : null;
    if (!outDirReal) usage(`--out ${opts.out}: its folder does not exist`);
    const outReal = path.join(outDirReal, path.basename(outAbs));
    if (outReal === recAbs || outReal.startsWith(`${recAbs}${path.sep}`)) usage('--out must not be inside the --record folder');
    if (existsSync(outAbs) || isLink(outAbs)) {
      const t = lstatSync(outAbs);
      if (t.isSymbolicLink()) usage(`--out ${opts.out} is a symbolic link`);
      if (opts.check && existsSync(opts.check)) { const c = statSync(opts.check); if (c.dev === t.dev && c.ino === t.ino) usage('--out must not be the --check file (or a link to it)'); }
      if (t.nlink > 1) usage(`--out ${opts.out} has other hard links; it may be an input`);
    }
  }
  // an earlier file under the --out name is removed first: a refusal never leaves an earlier verdict there
  // An existing --out is removed only when it is an earlier output of this tool, so a refused call never leaves an old
  // result that looks current; any other existing file (an input or other evidence, whatever its name) is refused and
  // left untouched (narrow review B1, finding 21).
  if (opts.out && existsSync(opts.out)) {
    let own = false;
    try { own = JSON.parse(readFileSync(opts.out, 'utf8'))?.tool === 'bundle-diff.mjs'; } catch { own = false; }
    if (!own) usage(`--out ${opts.out} exists and is not an earlier output of bundle-diff.mjs; nothing was touched`);
    unlinkSync(opts.out);
  }
  // the control is read before anything is written, and must be a comparable record
  let base = null;
  if (opts.check) {
    if (!existsSync(opts.check)) usage(`--check ${opts.check} does not exist`);
    try { base = readJson(opts.check); } catch { usage(`--check ${opts.check} is not JSON`); }
    if (base.tool !== 'bundle-diff.mjs') usage(`--check ${opts.check} is not a bundle-diff record`);
    if (base.format !== RECORD_FORMAT) usage(`--check ${opts.check} has record format ${base.format ?? 'none'}, expected ${RECORD_FORMAT}: re-derive the control with this tool`);
    if (base.adapter !== adapterName) usage(`--check ${opts.check} is a record of the ${base.adapter} adapter, this run uses ${adapterName}`);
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
    format: RECORD_FORMAT,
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
    console.log('NO VERDICT: G10.7 and G10.8 are not evaluated by this comparison (exit 4).');
    exit = 4;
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
  if (opts.out) {
    const tmp = `${path.resolve(opts.out)}.tmp-${process.pid}`;
    writeFileSync(tmp, `${JSON.stringify(record, null, 1)}\n`, { flag: 'wx' });
    renameSync(tmp, path.resolve(opts.out));
  }
  return exit;
}

const realOr = (p) => { try { return realpathSync(p); } catch { return p; } };
if (process.argv[1] && realOr(process.argv[1]) === realOr(new URL(import.meta.url).pathname)) process.exit(main(process.argv.slice(2)));
