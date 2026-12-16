// Small fixtures for the self-tests of bundle-diff.mjs, dup-check.mjs and next-adapter.mjs. No build, no network:
// every fixture is written into a fresh directory under the OS temp folder and removed by the caller.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import * as BD from '../bundle-diff.mjs';

export const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const sha256 = (s) => createHash('sha256').update(s).digest('hex');

export function tempDir(label) {
  return mkdtempSync(path.join(os.tmpdir(), `vg-selftest-${label}-`));
}
export const cleanup = (dir) => rmSync(dir, { recursive: true, force: true });

export function write(file, content) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content, null, 1));
  return file;
}

// Runs a tool as a child process; returns { status, out } (stdout and stderr together).
export function runTool(tool, args) {
  const r = spawnSync(process.execPath, [path.join(TOOLS, tool), ...args], { encoding: 'utf8' });
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
}

// The cases of one self-test; prints one line per case and exits 0 only when every case holds.
export function reporter(name) {
  const results = [];
  return {
    expect(label, ok, detail = '') { results.push({ label, ok: Boolean(ok), detail }); },
    finish() {
      for (const r of results) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.label}${r.ok ? '' : `\n     ${String(r.detail).split('\n').slice(-14).join('\n     ')}`}`);
      const failed = results.filter((r) => !r.ok).length;
      console.log(`${name}: ${results.length - failed}/${results.length} cases pass`);
      process.exit(failed ? 1 : 0);
    },
  };
}

export const ROLLUP_BUILDS = [
  ['B1', 'app-build'], ['B2', 'build-nexus'], ['B3', 'build'], ['B4', 'build-widgets'], ['B5', 'build-editor-bridge'],
  ['B6', 'widget-image-build'], ['B7', 'widget-preview-build'], ['B8', 'design-runtime'], ['B9', 'design-runtime-screens'],
];

// One rc-webapp side as build-all.sh writes it: builds/builds.json (format 2), builds/manifests/<B>.json (format 3,
// vg-identity-2) beside the real files of each built build in builds/<folder>/, and stats/<folder>.json (visualizer
// raw data). The manifests are computed from the files on disk with the tool's own identity block (bundle-diff.mjs);
// that block is cross-checked against the real build-manifest.mjs by build-all.sh --self-test.
// opts.failed: ids that failed; opts.files(id): the file spec of a built build (see defaultFiles); opts.modules(id):
// module ids of the visualizer record ([[id, bytes]]); opts.discarded(id): chunk paths proven discarded;
// opts.tamper(sideDir): change something after writing (the manifests are not recomputed).
export function rollupSide(root, label, opts = {}) {
  const side = path.join(root, label);
  const builds = path.join(side, 'builds');
  const stats = path.join(side, 'stats');
  const run = opts.run ?? `run-${label}`;
  const rows = [];
  for (const [id, folder] of ROLLUP_BUILDS) {
    if ((opts.failed ?? []).includes(id)) {
      rows.push({ id, folder, script: id, status: 'failed', exit: 1, run, failureSignature: { source: 'first line after "error during build:"', line: 'x' } });
      continue;
    }
    const spec = opts.files?.(id) ?? defaultFiles(id);
    const manifest = manifestOf(path.join(builds, folder), spec, { id, run, discarded: opts.discarded?.(id) ?? [] });
    write(path.join(builds, 'manifests', `${id}.json`), manifest);
    const metas = {}; const parts = {};
    (opts.modules?.(id) ?? [[`/src/${id}/main.ts`, 10]]).forEach(([mid, bytes], i) => {
      metas[`m${i}`] = { id: mid, moduleParts: { 'assets/index-AbC12345.js': `p${i}` }, imported: [] };
      parts[`p${i}`] = { renderedLength: bytes };
    });
    const statsText = JSON.stringify({ nodeMetas: metas, nodeParts: parts });
    write(path.join(stats, `${folder}.json`), statsText);
    rows.push({ id, folder, script: id, status: 'built', exit: 0, run, manifestDigest: manifest.digest, stats: { file: `stats/${folder}.json`, sha256: sha256(statsText) } });
  }
  write(path.join(builds, 'builds.json'), { format: 2, side: label, run, complete: true, expected: ROLLUP_BUILDS.map(([id]) => id), builds: rows });
  opts.tamper?.(side);
  return { side, builds, stats };
}

// Writes the files of a spec into dir and returns their format-3 manifest. A spec entry: { path, content, kind,
// logical, bundle?, hashedAs? } (hashedAs: the identity basename when the name carries a Rollup hash).
export function manifestOf(dir, spec, { id, run, discarded = [], stamp = null }) {
  const id2 = BD.IDENTITY_METHOD;
  for (const f of spec) write(path.join(dir, f.path), f.content);
  const files = spec.map((f) => ({ normPath: f.path, buf: Buffer.from(f.content, 'latin1') }));
  const hashed = Object.fromEntries(spec.filter((f) => f.hashedAs).map((f) => [f.path, f.hashedAs]));
  const rows = spec.map((f) => ({ path: f.path, normPath: f.path, logical: f.logical ?? f.path, kind: f.kind, raw: Buffer.byteLength(f.content, 'latin1'), sha256: sha256(Buffer.from(f.content, 'latin1')), ...(f.bundle ? { bundle: f.bundle } : {}) }));
  const ident = BD.vgIdentity(files, hashed, BD.idMetaEdges(rows), new Set(discarded));
  if (ident.problems.length) throw new Error(`fixture ${id}: ${ident.problems.join('; ')}`);
  for (const r of rows) {
    const x = ident.per.get(r.normPath);
    r.idPath = x.idPath; r.idSha256 = x.idSha256; r.gzip = gzipSync(x.idBuf, { level: 9 }).length;
  }
  return { format: 3, build: id, run, stamp, token: stamp ? 'VG_BUILD_VERSION' : null, identity: { method: id2, hashed, edges: ident.edges.length }, bundleMeta: { chunks: rows.filter((r) => r.bundle?.type === 'chunk').length }, stats: { discardedEmptyChunks: discarded.map((file) => ({ file })) }, digest: ident.digest, files: rows };
}

const pad = (text, n) => text + ' '.repeat(Math.max(0, n - Buffer.byteLength(text)));
// The file spec of a built build: an entry chunk that imports a shared chunk, dynamically imports a lazy chunk and a
// stylesheet, its source map; with runtimeCss the shared chunk imports a second stylesheet.
export function defaultFiles(id, { mapSha = 'map-a', runtimeCss = false, entryExtra = '' } = {}) {
  const chunk = (name, extra = {}) => ({ type: 'chunk', name, isEntry: false, isDynamicEntry: false, facade: null, imports: [], dynamicImports: [], importedCss: [], importedAssets: [], modules: 1, ...extra });
  return [
    { path: 'assets/index-AbC12345.js', kind: 'js', logical: 'assets/index.js', hashedAs: 'index-VG_HASH_.js',
      content: `import "./shared-QwE98765.js";import("./lazy-ZxC11111.js");console.log("${id}");${entryExtra}\n//# sourceMappingURL=index-AbC12345.js.map`,
      bundle: chunk('index', { isEntry: true, facade: `src/${id}/main.ts`, imports: ['assets/shared-QwE98765.js'], dynamicImports: ['assets/lazy-ZxC11111.js'], importedCss: ['assets/index-Css00000.css'], sourcemap: 'assets/index-AbC12345.js.map' }) },
    { path: 'assets/shared-QwE98765.js', kind: 'js', logical: 'assets/shared.js', hashedAs: 'shared-VG_HASH_.js', content: pad('export const s=1;', 500), bundle: chunk('shared', { importedCss: runtimeCss ? ['assets/runtime-Rt000000.css'] : [] }) },
    { path: 'assets/lazy-ZxC11111.js', kind: 'js', logical: 'assets/lazy.js', hashedAs: 'lazy-VG_HASH_.js', content: pad('export const l=1;', 300), bundle: chunk('lazy') },
    { path: 'assets/index-Css00000.css', kind: 'css', logical: 'assets/index.css', hashedAs: 'index-VG_HASH_.css', content: pad('a{color:red}', 200), bundle: { type: 'asset', names: ['index.css'] } },
    ...(runtimeCss ? [{ path: 'assets/runtime-Rt000000.css', kind: 'css', logical: 'assets/runtime.css', hashedAs: 'runtime-VG_HASH_.css', content: pad('b{color:blue}', 150), bundle: { type: 'asset', names: ['runtime.css'] } }] : []),
    { path: 'assets/index-AbC12345.js.map', kind: 'map', logical: 'assets/index.js.map', hashedAs: 'index-VG_HASH_.js.map', content: JSON.stringify({ version: 3, file: 'index-AbC12345.js', seed: `${id}:${mapSha}`, sources: [], mappings: '' }) },
  ];
}

// A Next.js 16 dist dir with three routes, one of them inside a route group, and source-mapped chunks.
// opts.sumOffset: added to one route's firstLoadUncompressedJsBytes; opts.missingChunk: list a chunk that is not
// in static/; opts.unmapped: add a JS chunk without a source map to a route's first load.
export function nextDist(root, opts = {}) {
  const app = path.join(root, 'app');
  const dist = path.join(app, '.next-vg');
  const buildId = 'BUILDID123';
  write(path.join(dist, 'BUILD_ID'), buildId);
  write(path.join(app, 'node_modules/@rankingcoach/vanguard/package.json'), { name: '@rankingcoach/vanguard', version: '5.0.0' });
  write(path.join(app, 'node_modules/react/package.json'), { name: 'react', version: '19.0.0' });
  const chunk = (name, sources) => {
    const code = `${sources.map((_, i) => `var m${i}=1;`).join('\n')}\n//# sourceMappingURL=${name}.js.map`;
    // one segment per line: generated column 0, source i, line i, column 0
    const vlq = (n) => { const B = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'; let v = n < 0 ? (-n << 1) | 1 : n << 1; let s = ''; do { let d = v & 31; v >>>= 5; if (v) d |= 32; s += B[d]; } while (v); return s; };
    const mappings = sources.map((_, i) => `A${vlq(i === 0 ? 0 : 1)}${vlq(i === 0 ? 0 : 1)}A`).join(';');
    write(path.join(dist, 'static/chunks', `${name}.js`), code);
    write(path.join(dist, 'static/chunks', `${name}.js.map`), { version: 3, sources: sources.map((s) => `turbopack:///[project]/${s}`), mappings, names: [] });
    return { path: `.next-vg/static/chunks/${name}.js`, bytes: Buffer.byteLength(code) };
  };
  const main = chunk('mainaaaa', ['node_modules/react/index.js']);
  const vg = chunk('vgbbbbbb', ['node_modules/@rankingcoach/vanguard/dist/index-Button.js']);
  const page = chunk('pagecccc', ['src/app/page.tsx']);
  write(path.join(dist, 'static/chunks/styles111.css'), 'a{color:red}');
  write(path.join(dist, 'static/chunks/floor222.css'), 'b{color:blue}'.repeat(10));
  write(path.join(dist, `static/${buildId}/_buildManifest.js`), 'self.__BUILD_MANIFEST={}');
  const extra = [];
  if (opts.unmapped) { write(path.join(dist, 'static/chunks/nomap999.js'), 'var x=1;'); extra.push({ path: '.next-vg/static/chunks/nomap999.js', bytes: 8 }); }
  if (opts.missingChunk) extra.push({ path: '.next-vg/static/chunks/missing0.js', bytes: 900 });
  const route = (r, list) => ({ route: r, firstLoadUncompressedJsBytes: list.reduce((s, c) => s + c.bytes, 0), firstLoadChunkPaths: list.map((c) => c.path) });
  const stats = [
    route('/', [main, page, ...extra]),
    route('/admin', [main, vg]),
    route('/dashboard/floor-plans', [main, vg, page]),
  ];
  if (opts.sumOffset) stats[1].firstLoadUncompressedJsBytes += opts.sumOffset;
  write(path.join(dist, 'diagnostics/route-bundle-stats.json'), stats);
  write(path.join(dist, 'app-path-routes-manifest.json'), { '/page': '/', '/admin/page': '/admin', '/dashboard/(venue-layout)/floor-plans/page': '/dashboard/floor-plans' });
  write(path.join(dist, 'build-manifest.json'), { polyfillFiles: [] });
  const crm = (appPath, css) => `globalThis.__RSC_MANIFEST=(globalThis.__RSC_MANIFEST||{});globalThis.__RSC_MANIFEST[${JSON.stringify(appPath)}]=${JSON.stringify({ entryCSSFiles: { '[project]/src/app/layout': css.map((p) => ({ path: p })) } })};`;
  write(path.join(dist, 'server/app/page_client-reference-manifest.js'), crm('/page', ['.next-vg/static/chunks/styles111.css']));
  write(path.join(dist, 'server/app/admin/page_client-reference-manifest.js'), crm('/admin/page', ['.next-vg/static/chunks/styles111.css']));
  write(path.join(dist, 'server/app/dashboard/(venue-layout)/floor-plans/page_client-reference-manifest.js'), crm('/dashboard/(venue-layout)/floor-plans/page', ['.next-vg/static/chunks/styles111.css', '.next-vg/static/chunks/floor222.css']));
  write(path.join(app, 'package.json'), { name: 'web', dependencies: { react: '19.0.0' } });
  if (!opts.noLock) write(path.join(app, 'pnpm-lock.yaml'), "lockfileVersion: '9.0'\n\npackages:\n\n  react@19.0.0:\n    resolution: {}\n\n  '@rankingcoach/vanguard@5.0.0':\n    resolution: {}\n");
  return { app, dist };
}
