// The Next.js side of bundle-diff.mjs and dup-check.mjs (plan 02 §1 and §3; Dineful, BL-G8 and BL-G10). Never shipped.
//
// Reads a production build of Next.js 16 with Turbopack (the dist dir of `NEXT_DIST_DIR=<dir> next build`):
//   <dist>/diagnostics/route-bundle-stats.json      per route: firstLoadChunkPaths (relative to the app dir,
//                                                   "<distName>/static/chunks/<hash>.js") and the uncompressed sum
//   <dist>/server/app/**/*_client-reference-manifest.js
//                                                   per route: entryCSSFiles (the stylesheets of each layout and page)
//   <dist>/static/**                                the files the browser loads; each JS chunk names its source map in
//                                                   its last line (`//# sourceMappingURL=<other hash>.js.map`)
//   the source maps                                 `sources` (turbopack:///[project]/<path from the Turbopack root>)
//                                                   and `mappings`, from which each module's rendered bytes are counted
//   the pnpm lockfile                               installed versions per package (`packages:` section)
// It does not need `next analyze`.
//
// Exports (synchronous, no side effects on import):
//   bundleDiffBuilds(dir)      -> Build[] in the shape bundle-diff.mjs documents for its adapters:
//                                 { name, files: [{ path, logical, kind, raw, gzip, sha256 }],
//                                   entries: [{ name, js, css }], lazy: { [entry]: [] } }
//                                 `dir` is the dist dir (or the app dir holding exactly one dist dir with
//                                 diagnostics). One build, named "next <distName>". Entries are the routes of
//                                 route-bundle-stats.json: js = the route's first-load chunks, css = every file in the
//                                 route's entryCSSFiles. `lazy` is empty: Turbopack's chunk loading is not read here.
//   dupCheckBuilds(opts)       -> { builds, installed } in the shape dup-check.mjs documents:
//                                 builds = [{ name, modules: [{ id: <absolute file path>, bytes }] }]
//                                 opts.stats = the dist dir (or app dir), opts.consumer = the app dir,
//                                 opts.lock = the pnpm lockfile (default <consumer>/pnpm-lock.yaml when it exists).
//                                 Builds: "client" (every JS chunk in static/) and one "route <path>" per route whose
//                                 first load contains a module of @rankingcoach/vanguard.
//   pnpmLockVersions(file)     -> Map<name, Set<version>> from a pnpm lockfile (v9, single or multi-document)
//   readNextBuild(dir)         -> the parsed build (dist, routes, css per route, chunk -> modules) for other scripts
//
// Logical file names (bundle-diff matches files by logical name, and Turbopack names are pure content hashes):
//   JS chunk   "js[<first package or app folder>+<n> modules]#<sha256 of its sorted module paths, 10 hex>"; the same
//              set of modules gives the same name on both sides, so a changed module body shows as "other bytes",
//              a changed module set as removed + new
//   its map    the chunk's logical name + ".map"
//   CSS        "css[<first entry that lists it>]#<position in that entry's list>"
//   other      the path with hex-like hash segments and the build id replaced
//   Limitation: a JS file without a source map (Turbopack's small loader stubs, whose text lists other chunks' hashed
//   names) is named "js[unmapped]#<content hash>", so it shows as removed + new whenever a chunk it names changes.
//   Turbopack's numeric module ids also change when a module is added anywhere, so "other bytes" on files whose
//   modules did not change is expected; compare with numbers masked before calling it a code change.
// Module bytes: the generated characters each mapping segment covers (up to the next segment on the line or the end
// of the line), attributed to the segment's source. Characters before a line's first segment or in segments without
// a source are not attributed; their total is reported per build as `unattributedBytes` in the record of
// readNextBuild (dup-check reads modules only).
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { gzipSync } from 'node:zlib';

const VG = '@rankingcoach/vanguard';
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// ───────────────────────────── locating the build ─────────────────────────────
function resolveDist(dir) {
  const abs = path.resolve(dir);
  if (existsSync(path.join(abs, 'diagnostics', 'route-bundle-stats.json'))) return abs;
  const found = readdirSync(abs)
    .filter((n) => n.startsWith('.next'))
    .map((n) => path.join(abs, n))
    .filter((d) => existsSync(path.join(d, 'diagnostics', 'route-bundle-stats.json')));
  if (found.length === 1) return found[0];
  throw new Error(
    found.length
      ? `${abs} holds several Next builds (${found.map((d) => path.basename(d)).join(', ')}); pass the dist dir itself`
      : `${abs}: no diagnostics/route-bundle-stats.json (not a Next.js 16 production build?)`,
  );
}

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

// ───────────────────────────── source maps ─────────────────────────────
const B64 = Object.fromEntries([...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'].map((c, i) => [c, i]));
function decodeVlqSegment(text) {
  const out = [];
  let value = 0;
  let shift = 0;
  for (const ch of text) {
    const digit = B64[ch];
    if (digit === undefined) throw new Error(`invalid VLQ character ${ch}`);
    value += (digit & 31) << shift;
    if (digit & 32) shift += 5;
    else {
      out.push(value & 1 ? -(value >>> 1) : value >>> 1);
      value = 0;
      shift = 0;
    }
  }
  return out;
}

/** Bytes of generated code per source index of one flat map, for the given generated text. */
function bytesPerSource(map, code) {
  const lines = code.split('\n');
  const perSource = new Map();
  let unattributed = 0;
  let source = 0;
  const groups = map.mappings.split(';');
  for (let li = 0; li < lines.length; li++) {
    const lineLength = lines[li].length;
    const segs = li < groups.length && groups[li] ? groups[li].split(',') : [];
    let column = 0;
    const parsed = [];
    for (const s of segs) {
      if (!s) continue;
      const v = decodeVlqSegment(s);
      column += v[0];
      if (v.length >= 4) source += v[1];
      parsed.push({ column, source: v.length >= 4 ? source : null });
    }
    if (!parsed.length) { unattributed += lineLength; continue; }
    unattributed += Math.min(parsed[0].column, lineLength);
    for (let i = 0; i < parsed.length; i++) {
      const end = i + 1 < parsed.length ? parsed[i + 1].column : lineLength;
      const span = Math.max(0, Math.min(end, lineLength) - parsed[i].column);
      if (parsed[i].source === null) unattributed += span;
      else perSource.set(parsed[i].source, (perSource.get(parsed[i].source) ?? 0) + span);
    }
  }
  return { perSource, unattributed };
}

const PROJECT_PREFIX = /^turbopack:\/\/\/\[project\]\//;

/** The Turbopack root: the ancestor of the app dir under which most node_modules sources exist. */
function findProjectRoot(appDir, sampleSources) {
  const rels = sampleSources.filter((s) => PROJECT_PREFIX.test(s) && s.includes('/node_modules/')).slice(0, 40).map((s) => s.replace(PROJECT_PREFIX, ''));
  let best = { root: appDir, hits: -1 };
  let dir = appDir;
  for (let up = 0; up < 6; up++) {
    const hits = rels.filter((r) => existsSync(path.join(dir, r.slice(0, r.lastIndexOf('/node_modules/') + '/node_modules/'.length)))).length;
    if (hits > best.hits) best = { root: dir, hits };
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return best.root;
}

// ───────────────────────────── the build ─────────────────────────────
const buildCache = new Map();

export function readNextBuild(dir) {
  const dist = resolveDist(dir);
  if (buildCache.has(dist)) return buildCache.get(dist);
  const appDir = path.dirname(dist);
  const distName = path.basename(dist);
  const stats = JSON.parse(readFileSync(path.join(dist, 'diagnostics', 'route-bundle-stats.json'), 'utf8'));
  const relToDist = (p) => {
    const norm = p.split(path.sep).join('/');
    return norm.startsWith(`${distName}/`) ? norm.slice(distName.length + 1) : norm.replace(/^\.\//, '');
  };

  // entryCSSFiles per route
  const cssByRoute = new Map(); // route -> [{ entry, path }]
  const manifestsDir = path.join(dist, 'server', 'app');
  const manifests = existsSync(manifestsDir) ? walk(manifestsDir).filter((f) => f.endsWith('_client-reference-manifest.js')) : [];
  for (const file of manifests) {
    const sandbox = {};
    sandbox.globalThis = sandbox;
    vm.runInNewContext(readFileSync(file, 'utf8'), sandbox);
    for (const [manifestRoute, manifest] of Object.entries(sandbox.__RSC_MANIFEST ?? {})) {
      const route = manifestRoute.replace(/\/(page|route)$/, '') || '/';
      const list = [];
      for (const [entry, files] of Object.entries(manifest.entryCSSFiles ?? {})) {
        for (const item of files) list.push({ entry, path: relToDist(typeof item === 'string' ? item : item.path) });
      }
      cssByRoute.set(route, list);
    }
  }

  // files under static/
  const staticDir = path.join(dist, 'static');
  const buildId = existsSync(path.join(dist, 'BUILD_ID')) ? readFileSync(path.join(dist, 'BUILD_ID'), 'utf8').trim() : null;
  const files = walk(staticDir).map((full) => {
    const buf = readFileSync(full);
    const rel = path.relative(dist, full).split(path.sep).join('/');
    const kind = rel.endsWith('.map') ? 'map' : rel.endsWith('.js') ? 'js' : rel.endsWith('.css') ? 'css' : 'other';
    return { path: rel, full, kind, raw: buf.length, gzip: gzipSync(buf, { level: 9 }).length, sha256: sha256(buf), buf };
  });
  const byPath = new Map(files.map((f) => [f.path, f]));

  // modules per JS chunk, from its source map
  let projectRoot = null;
  const chunks = new Map(); // js path -> { map path, modules: [{ source, id, bytes }], unattributed }
  for (const f of files.filter((x) => x.kind === 'js')) {
    const code = f.buf.toString('utf8');
    const m = code.match(/\/\/# sourceMappingURL=(\S+)\s*$/);
    const mapPath = m && !m[1].startsWith('data:') ? path.posix.join(path.posix.dirname(f.path), m[1]) : null;
    if (!mapPath || !byPath.has(mapPath)) { chunks.set(f.path, { map: null, modules: [], unattributed: f.raw }); continue; }
    const map = JSON.parse(byPath.get(mapPath).buf.toString('utf8'));
    if (map.sections) throw new Error(`${mapPath}: index source maps (sections) are not supported`);
    projectRoot ??= findProjectRoot(appDir, map.sources);
    const { perSource, unattributed } = bytesPerSource(map, code);
    const modules = [...perSource.entries()].map(([i, bytes]) => {
      const source = map.sources[i];
      const id = PROJECT_PREFIX.test(source) ? path.join(projectRoot, source.replace(PROJECT_PREFIX, '')) : source;
      return { source, id, bytes };
    });
    chunks.set(f.path, { map: mapPath, modules, unattributed });
  }

  // logical names: a module path relative to the Turbopack root, or the source string itself when it is not a file
  // under it (a package's own map can name `webpack://…` sources), so the name never depends on where the build is
  const stableSource = (id) => (projectRoot && id.startsWith(`${projectRoot}/`) ? id.slice(projectRoot.length + 1) : id);
  const moduleLabel = (id) => {
    const at = id.lastIndexOf('/node_modules/');
    if (at >= 0) {
      const rest = id.slice(at + '/node_modules/'.length).split('/');
      return rest[0].startsWith('@') ? `${rest[0]}/${rest[1]}` : rest[0];
    }
    return stableSource(id).split('/').slice(0, 4).join('/');
  };
  const logicalOf = new Map();
  for (const [js, c] of chunks) {
    if (!c.modules.length) { logicalOf.set(js, `js[unmapped]#${byPath.get(js).sha256.slice(0, 10)}`); continue; }
    const sources = c.modules.map((x) => stableSource(x.id)).sort();
    const top = [...c.modules].sort((a, b) => b.bytes - a.bytes)[0];
    logicalOf.set(js, `js[${moduleLabel(top.id)}+${c.modules.length}]#${sha256(sources.join('\n')).slice(0, 10)}`);
    if (c.map) logicalOf.set(c.map, `${logicalOf.get(js)}.map`);
  }
  const cssFirstEntry = new Map();
  for (const list of cssByRoute.values()) {
    const byEntry = new Map();
    for (const { entry, path: p } of list) {
      if (!byEntry.has(entry)) byEntry.set(entry, []);
      byEntry.get(entry).push(p);
    }
    for (const [entry, paths] of byEntry) {
      paths.forEach((p, i) => {
        const label = `css[${entry.replace(/^\[project\]\//, '')}]#${i}`;
        if (!cssFirstEntry.has(p) || label < cssFirstEntry.get(p)) cssFirstEntry.set(p, label);
      });
    }
  }
  for (const f of files) {
    if (logicalOf.has(f.path)) continue;
    if (f.kind === 'css') logicalOf.set(f.path, cssFirstEntry.get(f.path) ?? `css[unlisted]#${f.sha256.slice(0, 10)}`);
    else {
      let l = f.path;
      if (buildId) l = l.split(buildId).join('<build>');
      l = l.replace(/([./_-])[0-9a-z_-]{8,}(?=\.[a-z0-9]+$)/i, '$1<hash>').replace(/(^|\/)[0-9a-z_-]{12,14}(?=\.[a-z0-9]+(\.map)?$)/, '$1<hash>');
      logicalOf.set(f.path, f.kind === 'map' ? `${l}` : l);
    }
  }

  const routes = stats.map((r) => ({
    route: r.route,
    firstLoadUncompressedJsBytes: r.firstLoadUncompressedJsBytes,
    js: r.firstLoadChunkPaths.map(relToDist),
    css: [...new Set((cssByRoute.get(r.route) ?? []).map((x) => x.path))],
  }));

  const build = { dist, appDir, distName, buildId, projectRoot, files, byPath, chunks, logicalOf, routes, cssByRoute };
  buildCache.set(dist, build);
  return build;
}

// ───────────────────────────── bundle-diff ─────────────────────────────
export function bundleDiffBuilds(dir) {
  const b = readNextBuild(dir);
  const files = b.files.map((f) => ({ path: f.path, logical: b.logicalOf.get(f.path), kind: f.kind, raw: f.raw, gzip: f.gzip, sha256: f.sha256 }));
  const entries = b.routes.map((r) => ({
    name: r.route,
    js: r.js.filter((p) => b.byPath.has(p)),
    css: r.css.filter((p) => b.byPath.has(p)),
  }));
  const lazy = Object.fromEntries(entries.map((e) => [e.name, []]));
  return [{ name: `next ${b.distName}`, files, entries, lazy }];
}

// ───────────────────────────── dup-check ─────────────────────────────
export function pnpmLockVersions(file) {
  const text = readFileSync(file, 'utf8');
  const docs = text.split(/^---\s*$/m);
  // pnpm 11+ writes the package manager's own dependencies as a first document; the project's lockfile is the last
  const doc = [...docs].reverse().find((d) => /^packages:\s*$/m.test(d)) ?? '';
  const lines = doc.split('\n');
  const start = lines.findIndex((l) => /^packages:\s*$/.test(l));
  const map = new Map();
  if (start < 0) return map;
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^\S/.test(line)) break;
    const m = line.match(/^ {2}(['"]?)((?:@[^@/'"\s]+\/)?[^@'"\s]+)@([^'":\s]+)\1:\s*$/);
    if (!m) continue;
    const [, , name, version] = m;
    if (!map.has(name)) map.set(name, new Set());
    map.get(name).add(version);
  }
  return map;
}

export function dupCheckBuilds(opts) {
  if (!opts.stats) throw new Error('next adapter: --stats <dist dir or app dir> is required');
  const b = readNextBuild(opts.stats);
  const modulesOf = (paths) => {
    const acc = new Map();
    for (const p of paths) for (const m of b.chunks.get(p)?.modules ?? []) acc.set(m.id, (acc.get(m.id) ?? 0) + m.bytes);
    return [...acc.entries()].map(([id, bytes]) => ({ id, bytes }));
  };
  const builds = [{ name: 'client', modules: modulesOf([...b.chunks.keys()]) }];
  for (const r of b.routes) {
    const hasVanguard = r.js.some((p) => (b.chunks.get(p)?.modules ?? []).some((m) => m.id.includes(`/node_modules/${VG}/`)));
    if (hasVanguard) builds.push({ name: `route ${r.route}`, modules: modulesOf(r.js) });
  }
  const lock = opts.lock ?? (opts.consumer && existsSync(path.join(opts.consumer, 'pnpm-lock.yaml')) ? path.join(opts.consumer, 'pnpm-lock.yaml') : null);
  return { builds, installed: lock ? pnpmLockVersions(lock) : null };
}
