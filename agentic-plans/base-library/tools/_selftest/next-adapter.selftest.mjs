#!/usr/bin/env node
// Self-test of next-adapter.mjs: the false greens of review m0-part1 finding 7 and the Next side of finding 12 are
// now reported; review 2d-a finding 20 (unusable maps, routes against Next's inventory, no stale cache,
// unattributedBytes).
//   node agentic-plans/base-library/tools/_selftest/next-adapter.selftest.mjs
// No build, no network. Exit 0 only when every case holds. (The real Dineful builds are checked in the lane report.)
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { bundleDiffBuilds, dupCheckBuilds, readNextBuild } from '../next-adapter.mjs';
import { cleanup, nextDist, reporter, runTool, tempDir } from './fixtures.mjs';

const t = reporter('next-adapter.selftest');
const root = tempDir('next-adapter');
const throws = (fn, re) => {
  try { fn(); return false; } catch (e) { return re.test(e.message) ? true : e.message; }
};
const editJson = (file, fn) => writeFileSync(file, JSON.stringify(fn(JSON.parse(readFileSync(file, 'utf8')))));
const VG_CHUNK = 'static/chunks/vgbbbbbb.js';
try {
  const ok = nextDist(path.join(root, 'ok'));
  const b = readNextBuild(ok.dist);
  const floor = b.routes.find((r) => r.route === '/dashboard/floor-plans');
  t.expect('finding 7: a route inside a route group joins its client reference manifest (two stylesheets)', floor.css.length === 2, JSON.stringify(floor));
  t.expect('finding 7: every route\'s first-load chunks sum to Next\'s own statistics', b.routes.every((r) => r.firstLoadJsSum === r.firstLoadUncompressedJsBytes));
  t.expect('Next\'s static manifests are classified, not unresolved', b.unmapped.every((u) => u.class === 'next-manifest') && b.unmapped.length === 1, JSON.stringify(b.unmapped));
  const entry = bundleDiffBuilds(ok.dist)[0].entries.find((e) => e.name === '/dashboard/floor-plans');
  t.expect('finding 7: bundle-diff gets the route group\'s stylesheets', entry.css.length === 2);

  const missing = nextDist(path.join(root, 'missing'), { missingChunk: true });
  t.expect('finding 7: a first-load chunk that is not in static/ is refused (it used to give empty JS and CSS)', throws(() => readNextBuild(missing.dist), /references static\/chunks\/missing0\.js, which is not in static/) === true);
  const sum = nextDist(path.join(root, 'sum'), { sumOffset: 900 });
  t.expect('finding 7: first-load chunks that do not sum to Next\'s statistics are refused', throws(() => readNextBuild(sum.dist), /Next's statistics say/) === true);

  // finding 12 (Next side): a chunk without a source map used to become zero modules
  const unmapped = nextDist(path.join(root, 'unmapped'), { unmapped: true });
  const d = dupCheckBuilds({ stats: unmapped.dist, consumer: unmapped.app });
  t.expect('finding 12: a JS chunk without a source map is an explicit unresolved finding of the client build', d.builds[0].unresolved.some((u) => u.path === 'static/chunks/nomap999.js'), JSON.stringify(d.builds[0].unresolved));
  const notices = `${root}/notices.txt`;
  writeFileSync(notices, `${'='.repeat(80)}\nreact@19.0.0 (MIT)\n`);
  const dup = (side, extra = []) => runTool('dup-check.mjs', ['--adapter', 'next', '--consumer', side.app, '--stats', side.dist, '--notices', notices, ...extra]);
  let r = dup(unmapped);
  t.expect('finding 12: dup-check reports the unresolved chunk and exits 1', r.status === 1 && /nomap999\.js/.test(r.out), r.out);
  r = dup(ok);
  t.expect('a complete Next build: dup-check exits 0', r.status === 0, r.out);
  const noLock = nextDist(path.join(root, 'nolock'), { noLock: true });
  r = dup(noLock);
  t.expect('finding 6 (Next side): no lockfile is an evidence error, not a dropped multi-version list', r.status === 2 && /lockfile is required/.test(r.out), r.out);

  // ---------------------------------------------------------------- review 2d-a finding 20
  // an unusable map of the Vanguard chunk: empty mappings, a source index outside its sources, an invalid segment
  const unusable = (label, mappings) => {
    const side = nextDist(path.join(root, label));
    editJson(path.join(side.dist, `${VG_CHUNK}.map`), (m) => ({ ...m, mappings }));
    return side;
  };
  for (const [label, mappings, why] of [['emptymap', '', /node_modules sources and attributes no byte/], ['oorindex', 'AKAA', /source index 5 outside the 1 sources/], ['badvlq', 'A!AA', /invalid VLQ segment/]]) {
    const side = unusable(label, mappings);
    let res;
    try { res = dupCheckBuilds({ stats: side.dist, consumer: side.app }); } catch (e) { res = e; }
    const vgRoutes = res instanceof Error ? [] : res.builds.filter((x) => x.name === 'route /admin' || x.name === 'route /dashboard/floor-plans');
    t.expect(`finding 20: ${label === 'emptymap' ? 'empty mappings' : label === 'oorindex' ? 'a source index outside the sources' : 'an invalid VLQ segment'} in the Vanguard chunk's map: the chunk is unresolved in the client build and in both Vanguard routes (the route rows stay)`,
      !(res instanceof Error) && res.builds[0].unresolved.some((u) => u.path === VG_CHUNK && why.test(u.reason ?? '')) && vgRoutes.length === 2 && vgRoutes.every((x) => x.unresolved.some((u) => u.path === VG_CHUNK)),
      res instanceof Error ? `threw ${res.constructor.name}: ${res.message}` : JSON.stringify(res.builds.map((x) => [x.name, x.unresolved])));
  }
  const emptyCli = nextDist(path.join(root, 'emptymap-cli'));
  editJson(path.join(emptyCli.dist, `${VG_CHUNK}.map`), (m) => ({ ...m, mappings: '' }));
  r = dup(emptyCli);
  t.expect('finding 20: dup-check on a build whose Vanguard chunk has empty mappings exits 1 naming the chunk (it exited 0)', r.status === 1 && /vgbbbbbb\.js/.test(r.out), r.out);
  // the real shapes that are not failures: Turbopack's loader stubs (no source, nothing mapped) and app-only JSON modules
  const shapes = nextDist(path.join(root, 'shapes'));
  writeFileSync(path.join(shapes.dist, 'static/chunks/loader77.js'), '(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push([0,1,e=>{e.v(o=>Promise.all(["static/chunks/x.js"].map(o=>e.l(o))).then(()=>o(2)))}]);\n//# sourceMappingURL=loader77.js.map');
  writeFileSync(path.join(shapes.dist, 'static/chunks/loader77.js.map'), JSON.stringify({ version: 3, sources: [], names: [], mappings: '' }));
  writeFileSync(path.join(shapes.dist, 'static/chunks/json88.js'), 'x={"a":"b"};\n//# sourceMappingURL=json88.js.map');
  writeFileSync(path.join(shapes.dist, 'static/chunks/json88.js.map'), JSON.stringify({ version: 3, sources: ['turbopack:///[project]/src/messages/es.json'], names: [], mappings: '' }));
  const sb = readNextBuild(shapes.dist);
  const cls = (p) => sb.unmapped.find((u) => u.path === p)?.class;
  t.expect('finding 20: a loader stub whose map lists no source is "no-module", an app JSON module without mappings is "app-unmapped"; neither is unresolved', cls('static/chunks/loader77.js') === 'no-module' && cls('static/chunks/json88.js') === 'app-unmapped', JSON.stringify(sb.unmapped));
  r = dup(shapes);
  t.expect('finding 20: dup-check accepts those two shapes (exit 0)', r.status === 0, r.out);
  // routes complete and unique against app-path-routes-manifest.json
  const dupRoute = nextDist(path.join(root, 'duproute'));
  editJson(path.join(dupRoute.dist, 'diagnostics/route-bundle-stats.json'), (s) => [...s, s[1]]);
  t.expect('finding 20: a route listed twice in the statistics is refused', throws(() => readNextBuild(dupRoute.dist), /route \/admin: listed twice/) === true);
  const goneRoute = nextDist(path.join(root, 'goneroute'));
  editJson(path.join(goneRoute.dist, 'diagnostics/route-bundle-stats.json'), (s) => s.filter((x) => x.route !== '/admin'));
  rmSync(path.join(goneRoute.dist, 'server/app/admin'), { recursive: true });
  t.expect('finding 20: a page of app-path-routes-manifest.json missing from the statistics is refused', throws(() => readNextBuild(goneRoute.dist), /page \/admin\/page \(route \/admin\): not in route-bundle-stats\.json/) === true);
  const handler = nextDist(path.join(root, 'handler'));
  editJson(path.join(handler.dist, 'app-path-routes-manifest.json'), (m) => ({ ...m, '/api/x/route': '/api/x', '/_global-error/page': '/_global-error' }));
  t.expect('finding 20: a route handler and Next\'s own /_ pages are not required in the statistics', readNextBuild(handler.dist).routes.length === 3);
  // no stale cache: a second read sees what changed on disk
  const cache = nextDist(path.join(root, 'cache'));
  readNextBuild(cache.dist);
  rmSync(path.join(cache.dist, 'static/chunks/floor222.css'));
  t.expect('finding 20: a stylesheet removed after the first read: the second read in the same process refuses the build', throws(() => readNextBuild(cache.dist), /floor222\.css, which is not in static/) === true);
  const cache2 = nextDist(path.join(root, 'cache2'));
  const first = readNextBuild(cache2.dist).files.find((f) => f.path === 'static/chunks/styles111.css').sha256;
  writeFileSync(path.join(cache2.dist, 'static/chunks/styles111.css'), 'a{color:green}');
  t.expect('finding 20: a stylesheet changed after the first read: the second read returns the new bytes', readNextBuild(cache2.dist).files.find((f) => f.path === 'static/chunks/styles111.css').sha256 !== first);
  // unattributedBytes: in the fixture every code line is mapped from column 0, so the unattributed bytes are the
  // sourceMappingURL lines of the mapped chunks plus every byte of the files without a map (counted here independently)
  const expectedUnattributed = b.files.filter((f) => f.kind === 'js').reduce((s, f) => {
    const text = f.buf.toString('utf8');
    const m = text.match(/\/\/# sourceMappingURL=\S+\s*$/);
    return s + (m ? m[0].length : f.raw);
  }, 0);
  t.expect('finding 20: the build\'s unattributedBytes is the sum the header promises (also in dup-check\'s evidence)', b.unattributedBytes === expectedUnattributed && dupCheckBuilds({ stats: ok.dist, consumer: ok.app }).evidence.unattributedBytes === expectedUnattributed, `${b.unattributedBytes} vs ${expectedUnattributed}`);
} finally {
  cleanup(root);
}
t.finish();
