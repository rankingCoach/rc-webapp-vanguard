#!/usr/bin/env node
// Self-test of bundle-diff.mjs: every false green of review m0-part1 findings 6, 19, 20 and 21 is now reported.
//   node agentic-plans/base-library/tools/_selftest/bundle-diff.selftest.mjs
// No build, no network. Exit 0 only when every case holds.
import { existsSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { cleanup, defaultFiles, nextDist, reporter, rollupSide, runTool, tempDir, write } from './fixtures.mjs';

const t = reporter('bundle-diff.selftest');
const root = tempDir('bundle-diff');
const RED = ['B6', 'B7', 'B8', 'B9'];
try {
  // finding 6: two empty manifests/ directories were "0 changed logical files, 0 failures", exit 0
  write(path.join(root, 'empty-a/manifests/.keep'), '');
  write(path.join(root, 'empty-b/manifests/.keep'), '');
  let r = runTool('bundle-diff.mjs', ['--record', path.join(root, 'empty-a')]);
  t.expect('finding 6: a builds folder without an inventory is an evidence error (exit 2)', r.status === 2 && /builds\.json/.test(r.out), r.out);

  const control = rollupSide(root, 'control', { failed: RED });
  const controlRec = path.join(root, 'control.json');
  r = runTool('bundle-diff.mjs', ['--record', control.builds, '--out', controlRec]);
  t.expect('a control with B6 to B9 failed is recorded and reported red (exit 1)', r.status === 1 && /RED on this side: B6 widget-image-build/.test(r.out) && existsSync(controlRec), r.out);

  // finding 6: a missing build is never "nothing to compare"
  const noB5 = rollupSide(root, 'no-b5', { failed: RED, tamper: (side) => {
    const f = path.join(side, 'builds/builds.json');
    const inv = JSON.parse(readFileSync(f, 'utf8'));
    inv.builds = inv.builds.filter((b) => b.id !== 'B5');
    write(f, inv);
  } });
  r = runTool('bundle-diff.mjs', ['--record', noB5.builds, '--check', controlRec]);
  t.expect('finding 6: an expected build missing from the inventory is an evidence error', r.status === 2 && /expected build B5/.test(r.out), r.out);

  const stale = rollupSide(root, 'stale', { failed: RED, tamper: (side) => {
    const f = path.join(side, 'builds/manifests/B2.json');
    write(f, { ...JSON.parse(readFileSync(f, 'utf8')), run: 'an-older-run' });
  } });
  r = runTool('bundle-diff.mjs', ['--record', stale.builds]);
  t.expect('finding 6/17: a manifest of an earlier run is an evidence error', r.status === 2 && /stale manifest/.test(r.out), r.out);

  const failedWithManifest = rollupSide(root, 'failed-manifest', { failed: RED, tamper: (side) => write(path.join(side, 'builds/manifests/B6.json'), { format: 2 }) });
  r = runTool('bundle-diff.mjs', ['--record', failedWithManifest.builds]);
  t.expect('finding 6/17: a failed build with a manifest left over is an evidence error', r.status === 2 && /B6: failed, but/.test(r.out), r.out);

  const emptyManifest = rollupSide(root, 'empty-manifest', { failed: RED, files: (id) => (id === 'B3' ? [] : defaultFiles(id)) });
  r = runTool('bundle-diff.mjs', ['--record', emptyManifest.builds]);
  t.expect('finding 6: a built build with an empty manifest is an evidence error', r.status === 2 && /no file/.test(r.out), r.out);

  // decision: status compared with status; red on both sides is said
  const same = rollupSide(root, 'same', { failed: RED });
  r = runTool('bundle-diff.mjs', ['--record', same.builds, '--check', controlRec, '--require-identical', '--out', path.join(root, 'same.json')]);
  const sameRec = JSON.parse(readFileSync(path.join(root, 'same.json'), 'utf8'));
  t.expect('builds failing on both sides: gate "pass, with builds red on both sides", exit 0', r.status === 0 && sameRec.check.gate === 'pass, with builds red on both sides' && sameRec.check.redOnBothSides.length === 4 && /red on both sides/.test(r.out), r.out);
  const newRed = rollupSide(root, 'new-red', { failed: [...RED, 'B3'] });
  r = runTool('bundle-diff.mjs', ['--record', newRed.builds, '--check', controlRec]);
  t.expect('a build that fails only on the candidate fails the check', r.status === 1 && /B3 build: failed here, built on the control/.test(r.out), r.out);
  const healed = rollupSide(root, 'healed', { failed: ['B7', 'B8', 'B9'] });
  r = runTool('bundle-diff.mjs', ['--record', healed.builds, '--check', controlRec]);
  t.expect('a build that builds only on the candidate is not compared silently either', r.status === 1 && /B6 widget-image-build: built here, failed on the control/.test(r.out), r.out);

  // finding 20: different source-map bytes were "0 changed logical files", identicalBuilds, exit 0
  const mapOnly = rollupSide(root, 'map-only', { failed: RED, files: (id) => defaultFiles(id, { mapSha: id === 'B1' ? 'map-b' : 'map-a' }) });
  r = runTool('bundle-diff.mjs', ['--record', mapOnly.builds, '--check', controlRec, '--out', path.join(root, 'map.json')]);
  const mapRec = JSON.parse(readFileSync(path.join(root, 'map.json'), 'utf8'));
  t.expect('finding 20: a changed source map is a changed logical file and the build is not identical', mapRec.check.changes.some((c) => c.file === 'assets/index.js.map') && mapRec.check.notIdenticalBuilds.includes('B1 app-build') && !mapRec.check.identicalBuilds.includes('B1 app-build'), JSON.stringify(mapRec.check));
  r = runTool('bundle-diff.mjs', ['--record', mapOnly.builds, '--check', controlRec, '--require-identical']);
  t.expect('finding 20: with --require-identical (M0) a source-map-only difference fails', r.status === 1 && /M0 requires byte-identical/.test(r.out), r.out);

  // finding 20: entry CSS imported by a chunk of the eager closure (runtime.css) is counted
  const withRuntime = rollupSide(root, 'runtime-css', { failed: RED, files: (id) => defaultFiles(id, { runtimeCss: id === 'B1' }) });
  r = runTool('bundle-diff.mjs', ['--record', withRuntime.builds, '--out', path.join(root, 'rt.json')]);
  const rt = JSON.parse(readFileSync(path.join(root, 'rt.json'), 'utf8'));
  const e = rt.builds.find((b) => b.build === 'B1 app-build').entries['entry src/B1/main.ts'];
  t.expect('finding 20: the eager CSS of an entry includes the stylesheet a statically imported chunk imports', e?.eagerCss.files === 2 && e.eagerCss.raw === 350 && e.eagerJs.files === 2 && e.lazyJs.files === 1, JSON.stringify(e));

  // finding 20: unresolved referenced assets are rejected
  const badRef = rollupSide(root, 'bad-ref', { failed: RED, files: (id) => (id === 'B2'
    ? [...defaultFiles(id), { path: 'index.html', normPath: 'index.html', logical: 'index.html', kind: 'html', raw: 80, gzip: 60, sha256: 'h', content: '<script type="module" src="/assets/gone-XXXX0000.js"></script>' }]
    : defaultFiles(id)) });
  r = runTool('bundle-diff.mjs', ['--record', badRef.builds]);
  t.expect('finding 20: an HTML entry referencing a file that is not in the build is an evidence error', r.status === 2 && /gone-XXXX0000\.js/.test(r.out), r.out);
  const badImport = rollupSide(root, 'bad-import', { failed: RED, files: (id) => defaultFiles(id).map((f) => (id === 'B4' && f.bundle?.isEntry ? { ...f, bundle: { ...f.bundle, importedCss: ['assets/missing.css'] } } : f)) });
  r = runTool('bundle-diff.mjs', ['--record', badImport.builds]);
  t.expect('finding 20: bundle metadata naming a missing stylesheet is an evidence error', r.status === 2 && /assets\/missing\.css/.test(r.out), r.out);

  // real R0 evidence: Rollup's chunk records still import the CSS-only chunks Vite discarded (katex.min-*.js)
  const withDiscarded = (listDiscarded) => (side) => {
    const f = path.join(side, 'builds/manifests/B1.json');
    const m = JSON.parse(readFileSync(f, 'utf8'));
    m.files = m.files.map((x) => (x.bundle?.isEntry ? { ...x, bundle: { ...x.bundle, imports: [...x.bundle.imports, 'assets/katex.min-K0000000.js'] } } : x));
    if (listDiscarded) m.stats = { discardedEmptyChunks: [{ file: 'assets/katex.min-K0000000.js', modules: 1 }] };
    write(f, m);
  };
  r = runTool('bundle-diff.mjs', ['--record', rollupSide(root, 'discarded-ok', { failed: RED, tamper: withDiscarded(true) }).builds]);
  t.expect('an import of a chunk Vite discarded with nothing rendered (proven by the manifest) is accepted', r.status === 1 && !/EVIDENCE/.test(r.out), r.out);
  r = runTool('bundle-diff.mjs', ['--record', rollupSide(root, 'discarded-unproven', { failed: RED, tamper: withDiscarded(false) }).builds]);
  t.expect('the same import without that proof is still an evidence error', r.status === 2 && /katex\.min-K0000000\.js/.test(r.out), r.out);

  // finding 19: a manifest digest that is not the one build-all.sh recorded (another build) is refused
  const otherDigest = rollupSide(root, 'other-digest', { failed: RED, tamper: (side) => {
    const f = path.join(side, 'builds/manifests/B1.json');
    write(f, { ...JSON.parse(readFileSync(f, 'utf8')), digest: 'f'.repeat(64) });
  } });
  r = runTool('bundle-diff.mjs', ['--record', otherDigest.builds]);
  t.expect('finding 19: a manifest whose digest is not the run\'s is an evidence error', r.status === 2 && /not the one builds.json recorded/.test(r.out), r.out);

  // an old (format 1) control is not compared silently
  write(path.join(root, 'old-control.json'), { tool: 'bundle-diff.mjs', totals: { js: { raw: 0, gzip: 0 }, css: { raw: 0, gzip: 0 } }, builds: [] });
  r = runTool('bundle-diff.mjs', ['--record', same.builds, '--check', path.join(root, 'old-control.json')]);
  t.expect('a control record of the old format fails the check', r.status === 1 && /format none, expected 2/.test(r.out), r.out);

  // finding 21: the next adapter refuses a verdict
  const n1 = nextDist(path.join(root, 'next-a'));
  const n2 = nextDist(path.join(root, 'next-b'));
  const nextRec = path.join(root, 'next-a.json');
  r = runTool('bundle-diff.mjs', ['--adapter', 'next', '--record', n1.dist, '--out', nextRec]);
  t.expect('next adapter: a record is written', r.status === 0 && existsSync(nextRec), r.out);
  r = runTool('bundle-diff.mjs', ['--adapter', 'next', '--record', n2.dist, '--check', nextRec]);
  t.expect('finding 21: --check with the next adapter refuses without --policy report (exit 2)', r.status === 2 && /G10\.7/.test(r.out), r.out);
  r = runTool('bundle-diff.mjs', ['--adapter', 'next', '--record', n2.dist, '--check', nextRec, '--policy', 'report', '--out', path.join(root, 'next-b.json')]);
  const nb = JSON.parse(readFileSync(path.join(root, 'next-b.json'), 'utf8'));
  t.expect('finding 21: --policy report prints per-route rows and no verdict', r.status === 0 && /NO VERDICT/.test(r.out) && nb.check.verdict === null && nb.check.routes.length === 3 && !/gate: pass/.test(r.out), r.out);
  t.expect('finding 7 (via bundle-diff): the route inside a route group carries its two stylesheets', nb.builds[0].entries['/dashboard/floor-plans'].eagerCss.files === 2, JSON.stringify(nb.builds[0].entries['/dashboard/floor-plans']));
  rmSync(path.join(n2.dist, 'app-path-routes-manifest.json'));
  r = runTool('bundle-diff.mjs', ['--adapter', 'next', '--record', n2.dist]);
  t.expect('next adapter: no app-path-routes-manifest.json is an evidence error', r.status === 2 && /app-path-routes-manifest/.test(r.out), r.out);
} finally {
  cleanup(root);
}
t.finish();
