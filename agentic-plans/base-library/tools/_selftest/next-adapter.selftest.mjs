#!/usr/bin/env node
// Self-test of next-adapter.mjs: the false greens of review m0-part1 finding 7 and the Next side of finding 12 are
// now reported.
//   node agentic-plans/base-library/tools/_selftest/next-adapter.selftest.mjs
// No build, no network. Exit 0 only when every case holds. (The real Dineful builds are checked in the lane report.)
import path from 'node:path';
import { bundleDiffBuilds, dupCheckBuilds, readNextBuild } from '../next-adapter.mjs';
import { cleanup, nextDist, reporter, runTool, tempDir } from './fixtures.mjs';

const t = reporter('next-adapter.selftest');
const root = tempDir('next-adapter');
const throws = (fn, re) => {
  try { fn(); return false; } catch (e) { return re.test(e.message) ? true : e.message; }
};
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
  (await import('node:fs')).writeFileSync(notices, `${'='.repeat(80)}\nreact@19.0.0 (MIT)\n`);
  let r = runTool('dup-check.mjs', ['--adapter', 'next', '--consumer', unmapped.app, '--stats', unmapped.dist, '--notices', notices]);
  t.expect('finding 12: dup-check reports the unresolved chunk and exits 1', r.status === 1 && /nomap999\.js/.test(r.out), r.out);
  r = runTool('dup-check.mjs', ['--adapter', 'next', '--consumer', ok.app, '--stats', ok.dist, '--notices', notices]);
  t.expect('a complete Next build: dup-check exits 0', r.status === 0, r.out);
  const noLock = nextDist(path.join(root, 'nolock'), { noLock: true });
  r = runTool('dup-check.mjs', ['--adapter', 'next', '--consumer', noLock.app, '--stats', noLock.dist, '--notices', notices]);
  t.expect('finding 6 (Next side): no lockfile is an evidence error, not a dropped multi-version list', r.status === 2 && /lockfile is required/.test(r.out), r.out);
} finally {
  cleanup(root);
}
t.finish();
