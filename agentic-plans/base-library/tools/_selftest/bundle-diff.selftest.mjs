#!/usr/bin/env node
// Self-test of bundle-diff.mjs: every false green of review m0-part1 (findings 6, 19, 20, 21) and of the closure
// review m0-part2d-a (findings 7, 19, 21, 27 and the self-test audit) is reported.
//   node agentic-plans/base-library/tools/_selftest/bundle-diff.selftest.mjs
// No build, no network. Every built build has real files on disk; each case asserts the exit status AND the message
// that names the reason, so a crash (exit 1 or 2 without it) never passes. Exit 0 only when every case holds.
import { existsSync, linkSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { cleanup, defaultFiles, manifestOf, nextDist, reporter, rollupSide, runTool, tempDir, write } from './fixtures.mjs';

const t = reporter('bundle-diff.selftest');
const root = tempDir('bundle-diff');
const RED = ['B6', 'B7', 'B8', 'B9'];
const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
// rewrites one build's manifest from a spec and keeps builds.json in step (a consistent but different build)
const rebuild = (side, id, folder, spec, discarded = []) => {
  const run = json(path.join(side, 'builds/builds.json')).run;
  rmSync(path.join(side, 'builds', folder), { recursive: true, force: true });
  const m = manifestOf(path.join(side, 'builds', folder), spec, { id, run, discarded });
  write(path.join(side, 'builds/manifests', `${id}.json`), m);
  const inv = json(path.join(side, 'builds/builds.json'));
  inv.builds.find((b) => b.id === id).manifestDigest = m.digest;
  write(path.join(side, 'builds/builds.json'), inv);
};
try {
  // ---------------------------------------------------------------- finding 6 (part 1): missing evidence
  write(path.join(root, 'empty-a/manifests/.keep'), '');
  let r = runTool('bundle-diff.mjs', ['--record', path.join(root, 'empty-a')]);
  t.expect('finding 6: a builds folder without an inventory is an evidence error (exit 2)', r.status === 2 && /EVIDENCE ERROR: .*builds\.json does not exist/.test(r.out), r.out);

  const control = rollupSide(root, 'control', { failed: RED });
  const controlRec = path.join(root, 'control.json');
  r = runTool('bundle-diff.mjs', ['--record', control.builds, '--out', controlRec]);
  t.expect('a control with B6 to B9 failed is recorded and reported red (exit 1)', r.status === 1 && /RED on this side: B6 widget-image-build/.test(r.out) && json(controlRec).format === 3, r.out);

  const noB5 = rollupSide(root, 'no-b5', { failed: RED, tamper: (side) => {
    const f = path.join(side, 'builds/builds.json');
    const inv = json(f);
    inv.builds = inv.builds.filter((b) => b.id !== 'B5');
    write(f, inv);
  } });
  r = runTool('bundle-diff.mjs', ['--record', noB5.builds, '--check', controlRec]);
  t.expect('finding 6: an expected build missing from the inventory is an evidence error', r.status === 2 && /expected build B5/.test(r.out), r.out);
  const stale = rollupSide(root, 'stale', { failed: RED, tamper: (side) => {
    const f = path.join(side, 'builds/manifests/B2.json');
    write(f, { ...json(f), run: 'an-older-run' });
  } });
  r = runTool('bundle-diff.mjs', ['--record', stale.builds]);
  t.expect('a manifest of an earlier run is an evidence error', r.status === 2 && /stale manifest/.test(r.out), r.out);
  const failedWithManifest = rollupSide(root, 'failed-manifest', { failed: RED, tamper: (side) => write(path.join(side, 'builds/manifests/B6.json'), { format: 3 }) });
  r = runTool('bundle-diff.mjs', ['--record', failedWithManifest.builds]);
  t.expect('a failed build with a manifest left over is an evidence error', r.status === 2 && /B6: failed, but/.test(r.out), r.out);

  // ---------------------------------------------------------------- red on both sides, status against status
  const same = rollupSide(root, 'same', { failed: RED });
  r = runTool('bundle-diff.mjs', ['--record', same.builds, '--check', controlRec, '--require-identical', '--out', path.join(root, 'same.json')]);
  const sameRec = json(path.join(root, 'same.json'));
  t.expect('builds failing on both sides: gate "pass, with builds red on both sides", exit 0', r.status === 0 && sameRec.check.gate === 'pass, with builds red on both sides' && sameRec.check.redOnBothSides.length === 4, r.out);
  r = runTool('bundle-diff.mjs', ['--record', rollupSide(root, 'new-red', { failed: [...RED, 'B3'] }).builds, '--check', controlRec]);
  t.expect('a build that fails only on the candidate fails the check', r.status === 1 && /B3 build: failed here, built on the control/.test(r.out), r.out);
  r = runTool('bundle-diff.mjs', ['--record', rollupSide(root, 'healed', { failed: ['B7', 'B8', 'B9'] }).builds, '--check', controlRec]);
  t.expect('a build that builds only on the candidate fails the check', r.status === 1 && /B6 widget-image-build: built here, failed on the control/.test(r.out), r.out);

  // ---------------------------------------------------------------- finding 19 (2d-a): recomputed from the folder
  const gone = rollupSide(root, 'gone', { failed: RED });
  rmSync(path.join(gone.builds, 'app-build'), { recursive: true });
  r = runTool('bundle-diff.mjs', ['--record', gone.builds, '--check', controlRec, '--require-identical']);
  t.expect('finding 19: a removed build folder is an evidence error, not identical', r.status === 2 && /B1: the build folder .* is missing/.test(r.out), r.out);
  const changed = rollupSide(root, 'changed', { failed: RED });
  writeFileSync(path.join(changed.builds, 'build/assets/lazy-ZxC11111.js'), readFileSync(path.join(changed.builds, 'build/assets/lazy-ZxC11111.js'), 'latin1').replace('l=1', 'l=2'));
  r = runTool('bundle-diff.mjs', ['--record', changed.builds, '--check', controlRec, '--require-identical']);
  t.expect('finding 19: a file changed after the manifest was written is an evidence error', r.status === 2 && /B3: assets\/lazy-ZxC11111\.js is not the file the manifest recorded/.test(r.out), r.out);
  const extra = rollupSide(root, 'extra', { failed: RED });
  write(path.join(extra.builds, 'build-nexus/assets/stray.js'), 'x');
  r = runTool('bundle-diff.mjs', ['--record', extra.builds]);
  t.expect('finding 19: a file in the folder that the manifest does not list is an evidence error', r.status === 2 && /B2: 1 files in .* are not in the manifest/.test(r.out), r.out);
  const copied = rollupSide(root, 'copied', { failed: RED, tamper: (side) => {
    const f = path.join(side, 'builds/manifests/B1.json');
    const inv = path.join(side, 'builds/builds.json');
    const d = 'f'.repeat(64);
    write(f, { ...json(f), digest: d });
    const i = json(inv); i.builds.find((b) => b.id === 'B1').manifestDigest = d; write(inv, i);
  } });
  r = runTool('bundle-diff.mjs', ['--record', copied.builds]);
  t.expect('finding 19: a digest copied into manifest and inventory but not computed from the files is an evidence error', r.status === 2 && /B1: the recomputed digest .* is not the manifest's/.test(r.out), r.out);
  const badMap = rollupSide(root, 'bad-map', { failed: RED, files: (id) => (id === 'B4' ? defaultFiles(id).filter((f) => f.kind !== 'map').map((f) => (f.bundle?.sourcemap ? { ...f, bundle: { ...f.bundle, sourcemap: undefined } } : f)) : defaultFiles(id)) });
  r = runTool('bundle-diff.mjs', ['--record', badMap.builds]);
  t.expect('finding 19: a sourceMappingURL naming a map that is not in the build is an evidence error', r.status === 2 && /B4: assets\/index-AbC12345\.js names the source map index-AbC12345\.js\.map/.test(r.out), r.out);
  let threw = '';
  try { rollupSide(root, 'bad-asset', { failed: RED, files: (id) => defaultFiles(id).map((f) => (id === 'B2' && f.bundle?.isEntry ? { ...f, bundle: { ...f.bundle, importedAssets: ['assets/logo-Lg000000.png'] } } : f)) }); } catch (e) { threw = e.message; }
  t.expect('finding 19: an imported asset that is not in the build is refused by the identity block', /bundler edge assets\/index-AbC12345\.js -> assets\/logo-Lg000000\.png/.test(threw), threw);

  // ---------------------------------------------------------------- finding 7 (2d-a): which same-named chunk
  const twin = (target) => [
    ...defaultFiles('B1', { entryExtra: `import "./dup-${target}.js";` }).map((f) => (f.bundle?.isEntry ? { ...f, bundle: { ...f.bundle, imports: [...f.bundle.imports, `assets/dup-${target}.js`] } } : f)),
    { path: 'assets/dup-aaaaaaaa.js', kind: 'js', logical: 'assets/dup.js', hashedAs: 'dup-VG_HASH_.js', content: 'export const v=1;', bundle: { type: 'chunk', name: 'dup', isEntry: false, imports: [], dynamicImports: [], importedCss: [], importedAssets: [] } },
    { path: 'assets/dup-bbbbbbbb.js', kind: 'js', logical: 'assets/dup.js', hashedAs: 'dup-VG_HASH_.js', content: 'export const v=2;', bundle: { type: 'chunk', name: 'dup', isEntry: false, imports: [], dynamicImports: [], importedCss: [], importedAssets: [] } },
  ];
  const twinA = rollupSide(root, 'twin-a', { failed: RED, files: (id) => (id === 'B1' ? twin('aaaaaaaa') : defaultFiles(id)) });
  const twinB = rollupSide(root, 'twin-b', { failed: RED, files: (id) => (id === 'B1' ? twin('bbbbbbbb') : defaultFiles(id)) });
  runTool('bundle-diff.mjs', ['--record', twinA.builds, '--out', path.join(root, 'twin-a.json')]);
  r = runTool('bundle-diff.mjs', ['--record', twinB.builds, '--check', path.join(root, 'twin-a.json'), '--require-identical', '--out', path.join(root, 'twin-b.json')]);
  t.expect('finding 7: importing the other of two same-named chunks is not identical (M0 fails, the edges are listed)', r.status === 1 && /B1 app-build: normalised digest .* differs/.test(r.out) && json(path.join(root, 'twin-b.json')).check.changes.some((c) => c.file === '(reference edges)'), r.out);

  // ---------------------------------------------------------------- finding 20 (part 1)
  const mapOnly = rollupSide(root, 'map-only', { failed: RED, files: (id) => defaultFiles(id, { mapSha: id === 'B1' ? 'map-b' : 'map-a' }) });
  r = runTool('bundle-diff.mjs', ['--record', mapOnly.builds, '--check', controlRec, '--out', path.join(root, 'map.json')]);
  const mapRec = json(path.join(root, 'map.json'));
  t.expect('finding 20: a changed source map is a changed logical file and the build is not identical', r.status === 0 && mapRec.check.changes.some((c) => c.file === 'assets/index.js.map') && mapRec.check.notIdenticalBuilds.includes('B1 app-build'), r.out);
  r = runTool('bundle-diff.mjs', ['--record', mapOnly.builds, '--check', controlRec, '--require-identical']);
  t.expect('finding 20: with --require-identical (M0) a source-map-only difference fails', r.status === 1 && /M0 requires byte-identical/.test(r.out), r.out);
  const withRuntime = rollupSide(root, 'runtime-css', { failed: RED, files: (id) => defaultFiles(id, { runtimeCss: id === 'B1' }) });
  r = runTool('bundle-diff.mjs', ['--record', withRuntime.builds, '--out', path.join(root, 'rt.json')]);
  const e = json(path.join(root, 'rt.json')).builds.find((b) => b.build === 'B1 app-build').entries['entry src/B1/main.ts'];
  t.expect('finding 20: the eager CSS of an entry includes the stylesheet a statically imported chunk imports', e?.eagerCss.files === 2 && e.eagerCss.raw === 350 && e.eagerJs.files === 2 && e.lazyJs.files === 1, JSON.stringify(e));

  // ---------------------------------------------------------------- HTML entries, either quote style
  const html = (body) => [...defaultFiles('B2'), { path: 'index.html', kind: 'html', logical: 'index.html', content: body }];
  const single = rollupSide(root, 'single', { failed: RED, files: (id) => (id === 'B2' ? html("<script type='module' src='./assets/index-AbC12345.js'></script><link href='./assets/index-Css00000.css' rel='stylesheet'>") : defaultFiles(id)) });
  r = runTool('bundle-diff.mjs', ['--record', single.builds, '--out', path.join(root, 'single.json')]);
  const he = json(path.join(root, 'single.json')).builds.find((b) => b.build === 'B2 build-nexus').entries['html index.html'];
  t.expect('finding 19: single-quoted HTML script and stylesheet links are read', r.status === 1 && he?.eagerJs.files === 2 && he.eagerCss.files === 1, `${r.out}\n${JSON.stringify(he)}`);
  const singleMissing = rollupSide(root, 'single-missing', { failed: RED, files: (id) => (id === 'B2' ? html("<link rel='stylesheet' href='./assets/gone-XXXX0000.css'>") : defaultFiles(id)) });
  r = runTool('bundle-diff.mjs', ['--record', singleMissing.builds]);
  t.expect('finding 19: a single-quoted link to a missing file is an evidence error', r.status === 2 && /gone-XXXX0000\.css, which is not in the build/.test(r.out), r.out);

  // ---------------------------------------------------------------- entries on one side only
  const candOnly = rollupSide(root, 'cand-only', { failed: RED, files: (id) => (id === 'B3' ? [...defaultFiles(id), { path: 'assets/other-OtH00000.js', kind: 'js', logical: 'assets/other.js', hashedAs: 'other-VG_HASH_.js', content: 'console.log(2)', bundle: { type: 'chunk', name: 'other', isEntry: true, facade: 'src/other.ts', imports: [], dynamicImports: [], importedCss: [], importedAssets: [] } }] : defaultFiles(id)) });
  r = runTool('bundle-diff.mjs', ['--record', candOnly.builds, '--check', controlRec]);
  t.expect('finding 19: an entry present on the candidate only fails (plan 02 §1)', r.status === 1 && /B3 build entry entry src\/other\.ts: only on this side/.test(r.out), r.out);

  // ---------------------------------------------------------------- discarded chunks
  const withDiscard = (proven) => rollupSide(root, `discard-${proven}`, { failed: RED, files: (id) => defaultFiles(id).map((f) => (id === 'B1' && f.bundle?.isEntry ? { ...f, bundle: { ...f.bundle, dynamicImports: [...f.bundle.dynamicImports, 'assets/katex.min-K0000000.js'] } } : f)), discarded: (id) => (id === 'B1' && proven ? ['assets/katex.min-K0000000.js'] : []) });
  r = runTool('bundle-diff.mjs', ['--record', withDiscard(true).builds]);
  t.expect('an import of a chunk proven discarded is accepted (the record is only red for B6 to B9)', r.status === 1 && /RED on this side: B6/.test(r.out) && !/EVIDENCE/.test(r.out), r.out);
  threw = '';
  try { withDiscard(false); } catch (err) { threw = err.message; }
  t.expect('the same import without that proof is refused', /bundler edge assets\/index-AbC12345\.js -> assets\/katex\.min-K0000000\.js/.test(threw), threw);

  // ---------------------------------------------------------------- finding 21 (2d-a): arguments and output
  r = runTool('bundle-diff.mjs', ['--record', same.builds, '--check', '']);
  t.expect('finding 21: an empty --check value is a usage error, not a recording', r.status === 2 && /--check needs a value/.test(r.out), r.out);
  r = runTool('bundle-diff.mjs', ['--record', same.builds, '--out']);
  t.expect('finding 21: a trailing --out without a value is a usage error', r.status === 2 && /--out needs a value/.test(r.out), r.out);
  const ctlCopy = path.join(root, 'ctl-copy.json');
  writeFileSync(ctlCopy, readFileSync(controlRec));
  const hard = path.join(root, 'hard.json');
  linkSync(ctlCopy, hard);
  const before = readFileSync(ctlCopy, 'utf8');
  r = runTool('bundle-diff.mjs', ['--record', same.builds, '--check', ctlCopy, '--out', hard]);
  t.expect('finding 21: an --out hard-linked to the control is refused and the control is untouched', r.status === 2 && readFileSync(ctlCopy, 'utf8') === before, r.out);
  const soft = path.join(root, 'soft.json');
  symlinkSync(ctlCopy, soft);
  r = runTool('bundle-diff.mjs', ['--record', same.builds, '--check', ctlCopy, '--out', soft]);
  t.expect('finding 21: an --out that is a symlink is refused', r.status === 2 && /symbolic link/.test(r.out) && readFileSync(ctlCopy, 'utf8') === before, r.out);
  // narrow review B1, finding 21: a mistyped --out naming other evidence (another side's inventory), on a call that
  // then refuses, is not deleted
  const otherInv = path.join(control.builds, 'builds.json');
  const invBefore = readFileSync(otherInv, 'utf8');
  r = runTool('bundle-diff.mjs', ['--record', same.builds, '--check', path.join(root, 'no-such-control.json'), '--out', otherInv]);
  t.expect('B1 finding 21: an --out naming another side\'s builds.json is refused and that evidence survives', r.status === 2 && /is not an earlier output of bundle-diff\.mjs; nothing was touched/.test(r.out) && readFileSync(otherInv, 'utf8') === invBefore, r.out);
  r = runTool('bundle-diff.mjs', ['--record', same.builds, '--out', path.join(same.builds, 'x.json')]);
  t.expect('finding 21: an --out inside the record folder is refused', r.status === 2 && /inside the --record folder/.test(r.out), r.out);
  const earlier = path.join(root, 'earlier.json');
  writeFileSync(earlier, '{"tool":"bundle-diff.mjs","check":{"gate":"pass"}}');
  write(path.join(root, 'old-control.json'), { tool: 'bundle-diff.mjs', format: 2, adapter: 'rollup', builds: [] });
  r = runTool('bundle-diff.mjs', ['--record', same.builds, '--check', path.join(root, 'old-control.json'), '--out', earlier]);
  t.expect('finding 21/27: a control of an older record format is a usage error, and no earlier verdict stays under --out', r.status === 2 && /record format 2, expected 3/.test(r.out) && !existsSync(earlier), r.out);

  // ---------------------------------------------------------------- finding 21/27 (part 1 and 2d-a): next adapter
  const n1 = nextDist(path.join(root, 'next-a'));
  const n2 = nextDist(path.join(root, 'next-b'));
  const nextRec = path.join(root, 'next-a.json');
  r = runTool('bundle-diff.mjs', ['--adapter', 'next', '--record', n1.dist, '--out', nextRec]);
  t.expect('next adapter: a record is written', r.status === 0 && existsSync(nextRec), r.out);
  r = runTool('bundle-diff.mjs', ['--adapter', 'next', '--record', n2.dist, '--check', nextRec]);
  t.expect('finding 21: --check with the next adapter refuses without --policy report (exit 2)', r.status === 2 && /G10\.7/.test(r.out), r.out);
  r = runTool('bundle-diff.mjs', ['--adapter', 'next', '--record', n2.dist, '--check', nextRec, '--policy', 'report', '--out', path.join(root, 'next-b.json')]);
  const nb = json(path.join(root, 'next-b.json'));
  t.expect('finding 27: --policy report gives no verdict and exits 4, never 0', r.status === 4 && /NO VERDICT/.test(r.out) && nb.check.verdict === null && nb.check.routes.length === 3, r.out);
  r = runTool('bundle-diff.mjs', ['--adapter', 'next', '--record', n2.dist, '--check', controlRec, '--policy', 'report']);
  t.expect('finding 27: a rollup record as the control of the next adapter is a usage error', r.status === 2 && /rollup adapter, this run uses next/.test(r.out), r.out);
  t.expect('finding 7 (part 1, via bundle-diff): the route inside a route group carries its two stylesheets', nb.builds[0].entries['/dashboard/floor-plans'].eagerCss.files === 2, JSON.stringify(nb.builds[0].entries['/dashboard/floor-plans']));
} finally {
  cleanup(root);
}
t.finish();
