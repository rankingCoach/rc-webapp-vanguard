// The Next.js side of bundle-diff.mjs and dup-check.mjs (plan 02 §1 and §3; Dineful, BL-G8 and BL-G10). Never shipped.
//
// Reads a production build of Next.js 16 with Turbopack (the dist dir of `NEXT_DIST_DIR=<dir> next build`):
//   <dist>/diagnostics/route-bundle-stats.json      per route: firstLoadChunkPaths (relative to the app dir,
//                                                   "<distName>/static/chunks/<hash>.js") and the uncompressed sum
//   <dist>/app-path-routes-manifest.json            app path ("/(group)/x/page") -> route ("/x"); the client reference
//                                                   manifests are keyed by app path, the statistics by route
//   <dist>/server/app/**/*_client-reference-manifest.js
//                                                   per route: entryCSSFiles (the stylesheets of each layout and page)
//   <dist>/build-manifest.json                      polyfillFiles (the one JS file without a source map that is code)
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
//                                 first load contains a module of @rankingcoach/vanguard or an unresolved chunk (one
//                                 that could hide it). Also `unresolved` per build that contains it: every JS chunk
//                                 whose modules cannot be counted (see "Unmapped chunks"); and `evidence` (adapter,
//                                 lockfile, every unmapped chunk with its class, unattributedBytes). A lockfile is
//                                 required.
//   pnpmLockVersions(file)     -> Map<name, Set<version>> from a pnpm lockfile (v9, single or multi-document)
//   readNextBuild(dir)         -> the parsed build (dist, routes, css per route, chunk -> modules) for other scripts
//
// The build is refused (an Error is thrown) when the evidence does not add up: a route of the statistics that no client
// reference manifest describes (joined through app-path-routes-manifest.json, so route groups such as "(venue-layout)"
// resolve), an app path the routes manifest does not know, a route listed twice in the statistics, a route of the
// statistics that app-path-routes-manifest.json does not list, a page of app-path-routes-manifest.json ("…/page", Next's
// own "/_…" pages excepted) that the statistics do not list (route handlers, "…/route", have no client bundle), a
// first-load chunk or a listed stylesheet that is not in static/, or a route whose first-load chunks do not sum to
// Next's own firstLoadUncompressedJsBytes.
//
// Every call reads the build from disk again (no cache: a file removed or changed between two calls is seen).
//
// Unmapped chunks (`unmapped`, class per JS file whose modules are not counted from a usable source map):
//   polyfill        Next's polyfill (build-manifest.json polyfillFiles), no source map
//   next-manifest   static/<build id>/_*Manifest.js, no source map
//   no-module       a source map that lists no source and maps nothing (Turbopack's chunk-loader stubs and runtime)
//   app-unmapped    a source map that lists only app sources (no node_modules) and attributes no byte (Turbopack
//                   writes no mappings for JSON modules); no package module can hide there
//   unresolved      everything else: no source map, a map that cannot be used (not JSON, index sections, an invalid
//                   VLQ segment, a source index outside its sources, a negative column), or a map that lists a
//                   node_modules source and attributes no byte. Its modules cannot be counted: dup-check reports it.
// Known limit: the classes are decided from the map. A map that says "no source" for a chunk that carries package code
// (a broken bundler, or an edited map) is taken at its word; a map that maps some bytes is used as it is (a package
// source listed in a map with zero bytes is normal, re-exports and type-only modules render nothing).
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
// a source are not attributed. Per chunk `unattributed`; the build's total over every JS chunk (unmapped chunks with
// all their bytes) is `unattributedBytes` of readNextBuild and of dupCheckBuilds' evidence.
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

/** Bytes of generated code per source index of one flat map, for the given generated text. Throws on a map that cannot
 * be used: an invalid segment, a source index outside map.sources, a negative column. */
function bytesPerSource(map, code) {
  if (typeof map.mappings !== 'string' || !Array.isArray(map.sources)) throw new Error('no mappings string or no sources array');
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
      if (/[^A-Za-z0-9+/]/.test(s)) throw new Error(`invalid VLQ segment ${s.slice(0, 20)}`);
      const v = decodeVlqSegment(s);
      if (![1, 4, 5].includes(v.length)) throw new Error(`a segment with ${v.length} fields`);
      column += v[0];
      if (column < 0) throw new Error(`a negative generated column on line ${li + 1}`);
      if (v.length >= 4) {
        source += v[1];
        if (source < 0 || source >= map.sources.length) throw new Error(`source index ${source} outside the ${map.sources.length} sources`);
      }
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
export function readNextBuild(dir) {
  const dist = resolveDist(dir);
  const appDir = path.dirname(dist);
  const distName = path.basename(dist);
  const stats = JSON.parse(readFileSync(path.join(dist, 'diagnostics', 'route-bundle-stats.json'), 'utf8'));
  const relToDist = (p) => {
    const norm = p.split(path.sep).join('/');
    return norm.startsWith(`${distName}/`) ? norm.slice(distName.length + 1) : norm.replace(/^\.\//, '');
  };

  // app path -> route (route groups and the trailing /page or /route segment removed by Next itself)
  const appPathRoutesFile = path.join(dist, 'app-path-routes-manifest.json');
  if (!existsSync(appPathRoutesFile)) throw new Error(`${dist}: no app-path-routes-manifest.json (needed to join routes with their manifests)`);
  const appPathRoutes = JSON.parse(readFileSync(appPathRoutesFile, 'utf8'));

  // entryCSSFiles per route
  const cssByRoute = new Map(); // route -> [{ entry, path }]
  const manifestsDir = path.join(dist, 'server', 'app');
  const manifests = existsSync(manifestsDir) ? walk(manifestsDir).filter((f) => f.endsWith('_client-reference-manifest.js')) : [];
  const unknownAppPaths = [];
  for (const file of manifests) {
    const sandbox = {};
    sandbox.globalThis = sandbox;
    vm.runInNewContext(readFileSync(file, 'utf8'), sandbox);
    for (const [appPath, manifest] of Object.entries(sandbox.__RSC_MANIFEST ?? {})) {
      const route = appPathRoutes[appPath];
      if (route === undefined) { unknownAppPaths.push(appPath); continue; }
      const list = [];
      for (const [entry, files] of Object.entries(manifest.entryCSSFiles ?? {})) {
        for (const item of files) list.push({ entry, path: relToDist(typeof item === 'string' ? item : item.path) });
      }
      if (cssByRoute.has(route)) throw new Error(`${dist}: two client reference manifests for route ${route}`);
      cssByRoute.set(route, list);
    }
  }
  if (unknownAppPaths.length) throw new Error(`${dist}: client reference manifests for app paths app-path-routes-manifest.json does not list: ${unknownAppPaths.join(', ')}`);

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
    let map;
    let counted;
    try {
      map = JSON.parse(byPath.get(mapPath).buf.toString('utf8'));
      if (map.sections) throw new Error('index source maps (sections) are not supported');
      if (map.sources?.some((x) => typeof x !== 'string')) throw new Error('a source that is not a string');
      counted = bytesPerSource(map, code);
    } catch (e) {
      chunks.set(f.path, { map: mapPath, modules: [], unattributed: f.raw, unusable: `unusable source map ${mapPath}: ${e.message}` });
      continue;
    }
    if (map.sources.length) projectRoot ??= findProjectRoot(appDir, map.sources);
    const { perSource, unattributed } = counted;
    const modules = [...perSource.entries()].map(([i, bytes]) => {
      const source = map.sources[i];
      const id = PROJECT_PREFIX.test(source) ? path.join(projectRoot, source.replace(PROJECT_PREFIX, '')) : source;
      return { source, id, bytes };
    });
    const attributed = modules.reduce((sum, x) => sum + x.bytes, 0);
    chunks.set(f.path, { map: mapPath, modules, attributed, unattributed: attributed ? unattributed : f.raw, sources: map.sources });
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

  if (!Array.isArray(stats) || !stats.length) throw new Error(`${dist}: route-bundle-stats.json lists no route`);
  const problems = [];
  // the routes against Next's own inventory: unique, known, complete
  const knownRoutes = new Set(Object.values(appPathRoutes));
  const seenRoutes = new Set();
  for (const r of stats) {
    if (seenRoutes.has(r.route)) problems.push(`route ${r.route}: listed twice in route-bundle-stats.json`);
    seenRoutes.add(r.route);
    if (!knownRoutes.has(r.route)) problems.push(`route ${r.route}: not in app-path-routes-manifest.json`);
  }
  for (const [appPath, route] of Object.entries(appPathRoutes)) {
    if (appPath.endsWith('/page') && !appPath.startsWith('/_') && !seenRoutes.has(route)) problems.push(`page ${appPath} (route ${route}): not in route-bundle-stats.json`);
  }
  const routes = stats.map((r) => {
    if (!Array.isArray(r.firstLoadChunkPaths)) { problems.push(`route ${r.route}: no firstLoadChunkPaths`); return { route: r.route, js: [], css: [] }; }
    const js = r.firstLoadChunkPaths.map(relToDist);
    if (!cssByRoute.has(r.route)) problems.push(`route ${r.route}: no client reference manifest joins it`);
    const css = [...new Set((cssByRoute.get(r.route) ?? []).map((x) => x.path))];
    for (const p of [...js, ...css]) if (!byPath.has(p)) problems.push(`route ${r.route}: references ${p}, which is not in static/`);
    const sum = js.reduce((acc, p) => acc + (byPath.get(p)?.raw ?? 0), 0);
    if (sum !== r.firstLoadUncompressedJsBytes) problems.push(`route ${r.route}: first-load chunks sum to ${sum} B, Next's statistics say ${r.firstLoadUncompressedJsBytes} B`);
    return { route: r.route, firstLoadUncompressedJsBytes: r.firstLoadUncompressedJsBytes, firstLoadJsSum: sum, js, css };
  });
  if (problems.length) throw new Error(`${dist}: the build evidence does not add up:\n  ${problems.join('\n  ')}`);

  // JS files whose modules are not counted from a usable map (see "Unmapped chunks" above)
  const buildManifestFile = path.join(dist, 'build-manifest.json');
  const polyfills = new Set(existsSync(buildManifestFile) ? (JSON.parse(readFileSync(buildManifestFile, 'utf8')).polyfillFiles ?? []).map(relToDist) : []);
  const nextManifest = buildId ? new RegExp(`^static/${buildId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/_[A-Za-z]+Manifest\\.js$`) : null;
  const classOf = (p, c) => {
    if (!c.map) return polyfills.has(p) ? ['polyfill'] : nextManifest?.test(p) ? ['next-manifest'] : ['unresolved', 'no source map'];
    if (c.unusable) return ['unresolved', c.unusable];
    if (!c.sources.length) return ['no-module', 'the source map lists no source and maps nothing'];
    if (c.sources.some((x) => x.includes('/node_modules/'))) return ['unresolved', `the source map lists ${c.sources.filter((x) => x.includes('/node_modules/')).length} node_modules sources and attributes no byte`];
    return ['app-unmapped', `the source map lists ${c.sources.length} app sources and attributes no byte`];
  };
  const unmapped = [...chunks].filter(([, c]) => !c.attributed).map(([p, c]) => {
    const [cls, reason] = classOf(p, c);
    return { path: p, bytes: byPath.get(p).raw, class: cls, ...(reason ? { reason } : {}) };
  });
  const unattributedBytes = [...chunks.values()].reduce((s, c) => s + c.unattributed, 0);

  return { dist, appDir, distName, buildId, projectRoot, files, byPath, chunks, logicalOf, routes, cssByRoute, unmapped, unattributedBytes };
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
  return [{ name: `next ${b.distName}`, status: 'built', files, entries, lazy, digest: sha256(b.files.map((f) => `${f.path}\t${f.sha256}`).sort().join('\n')) }];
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
  const unresolvedIn = (paths) => b.unmapped.filter((u) => u.class === 'unresolved' && paths.includes(u.path));
  const all = [...b.chunks.keys()];
  const builds = [{ name: 'client', status: 'built', modules: modulesOf(all), unresolved: unresolvedIn(all) }];
  for (const r of b.routes) {
    const hasVanguard = r.js.some((p) => (b.chunks.get(p)?.modules ?? []).some((m) => m.id.includes(`/node_modules/${VG}/`)));
    // an unresolved chunk could hide Vanguard: the route is listed, with that finding
    if (hasVanguard || unresolvedIn(r.js).length) builds.push({ name: `route ${r.route}`, status: 'built', modules: modulesOf(r.js), unresolved: unresolvedIn(r.js) });
  }
  const lock = opts.lock ?? (opts.consumer && existsSync(path.join(opts.consumer, 'pnpm-lock.yaml')) ? path.join(opts.consumer, 'pnpm-lock.yaml') : null);
  if (!lock || !existsSync(lock)) throw new Error('next adapter: a pnpm lockfile is required (--lock, or pnpm-lock.yaml in --consumer)');
  const installed = pnpmLockVersions(lock);
  if (!installed.size) throw new Error(`next adapter: ${lock} lists no package`);
  return {
    builds,
    installed,
    evidence: { adapter: 'next', lockKind: 'pnpm', lock: path.resolve(lock), unmappedJs: b.unmapped, unattributedBytes: b.unattributedBytes },
  };
}
