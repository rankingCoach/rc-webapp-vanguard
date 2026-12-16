#!/usr/bin/env node
// Self-test of dup-check.mjs: every false green of review m0-part1 findings 6, 11 and 12 (dup-check side) is now
// reported.
//   node agentic-plans/base-library/tools/_selftest/dup-check.selftest.mjs
// No build, no network. Exit 0 only when every case holds.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { cleanup, reporter, rollupSide, runTool, sha256, tempDir, write } from './fixtures.mjs';

const t = reporter('dup-check.selftest');
const root = tempDir('dup-check');
const RED = ['B6', 'B7', 'B8', 'B9'];
const SEP = '='.repeat(80);
try {
  // a consumer with one copy of classnames, a nested second copy, Vanguard with one dist chunk, three copies of "x"
  const C = path.join(root, 'consumer');
  write(path.join(C, 'package.json'), { name: 'consumer', dependencies: { classnames: '^2.5.1', '@rankingcoach/vanguard': '5.0.0' } });
  const pkg = (dir, name, version) => write(path.join(C, dir, 'package.json'), { name, version });
  pkg('node_modules/classnames', 'classnames', '2.5.1');
  pkg('node_modules/other/node_modules/classnames', 'classnames', '2.3.0');
  pkg('node_modules/@rankingcoach/vanguard', '@rankingcoach/vanguard', '5.0.0');
  for (const d of ['a', 'b', 'c']) pkg(`node_modules/${d}/node_modules/x`, 'x', '1.0.0');
  const notices = write(path.join(C, 'node_modules/@rankingcoach/vanguard/dist/THIRD_PARTY_NOTICES.txt'), `${SEP}\nclassnames@2.5.1 (MIT)\ntext\n`);
  const noticesSha = sha256(readFileSync(notices));
  const lock = (versionsOfFoo) => write(path.join(root, `lock-${versionsOfFoo.join('-')}.json`), {
    lockfileVersion: 3,
    packages: { '': {}, 'node_modules/classnames': { version: '2.5.1' }, ...Object.fromEntries(versionsOfFoo.map((v, i) => [`${'node_modules/z/'.repeat(i)}node_modules/foo`, { version: v }])) },
  });
  const LOCK = lock(['1', '2', '3']);
  const m = (rel) => `/${rel}`; // the visualizer writes module ids relative to the build root, with a leading "/"
  const VGMOD = [m('node_modules/@rankingcoach/vanguard/dist/index-Button.js'), 100];
  const base = { B1: [[m('node_modules/classnames/index.js'), 50], VGMOD, [m('node_modules/a/node_modules/x/i.js'), 1], [m('node_modules/b/node_modules/x/i.js'), 1], [m('node_modules/c/node_modules/x/i.js'), 1]] };
  const modules = (over) => (id) => (over[id] ?? base[id] ?? [[m('src/main.ts'), 10]]);
  const dup = (side, extra = [], lockFile = LOCK) => runTool('dup-check.mjs', ['--consumer', C, '--stats', side.stats, '--notices', notices, '--lock', lockFile, ...extra]);

  // the R0-like baseline: notices only
  const control = rollupSide(root, 'control', { failed: RED, modules: modules({}) });
  const baseline = path.join(root, 'baseline.json');
  let r = dup(control, ['--out', baseline]);
  const b = JSON.parse(readFileSync(baseline, 'utf8'));
  t.expect('baseline: classnames is a possible Vanguard duplicate in B1, the red builds are recorded (exit 1)', r.status === 1 && b.keys.vanguardPossible.includes('B1 app-build|classnames') && b.headline.failedBuilds === 4, r.out);

  // finding 6: one empty visualizer record against a real report was "no new duplicate", exit 0
  write(path.join(root, 'lonely/stats/app-build.json'), { nodeMetas: {}, nodeParts: {} });
  r = runTool('dup-check.mjs', ['--consumer', C, '--stats', path.join(root, 'lonely/stats'), '--notices', notices, '--lock', LOCK, '--check', baseline]);
  t.expect('finding 6: a stats folder without the build inventory is an evidence error (exit 2)', r.status === 2 && /builds\.json/.test(r.out), r.out);
  const empty = rollupSide(root, 'empty', { failed: RED, modules: modules({ B2: [] }) });
  r = dup(empty, ['--check', baseline]);
  t.expect('finding 6: an empty module list of a built build is an evidence error', r.status === 2 && /no rendered module/.test(r.out), r.out);
  const otherRun = rollupSide(root, 'other-run', { failed: RED, modules: modules({}), tamper: (side) => write(path.join(side, 'stats/build.json'), { nodeMetas: {}, nodeParts: {} }) });
  r = dup(otherRun, ['--check', baseline]);
  t.expect('finding 6/19: a module list that is not the run\'s (sha256) is an evidence error', r.status === 2 && /not the module list of this run/.test(r.out), r.out);
  r = runTool('dup-check.mjs', ['--consumer', C, '--stats', control.stats, '--notices', notices]);
  t.expect('finding 6: omitting the lockfile is a usage error, not a silently dropped multi-version check', r.status === 2 && /--lock/.test(r.out), r.out);
  const redMore = rollupSide(root, 'red-more', { failed: [...RED, 'B2'], modules: modules({}) });
  r = dup(redMore, ['--check', baseline]);
  t.expect('finding 6: a build that failed only here is not comparable (exit 1)', r.status === 1 && /B2 build-nexus: failed here, built in the baseline/.test(r.out), r.out);
  const same = rollupSide(root, 'same', { failed: RED, modules: modules({}) });
  r = dup(same, ['--check', baseline, '--out', path.join(root, 'same.json')]);
  t.expect('the same evidence passes, with the builds red on both sides said', r.status === 0 && /red on both sides: B6 widget-image-build/.test(r.out) && /gate: pass, with builds red on both sides/.test(r.out), r.out);

  // finding 12: an inlined map bound to the archive
  const inlined = (files, extra = {}) => write(path.join(root, `inlined-${Math.random().toString(36).slice(2)}.json`), { schema: 2, sha: 'a'.repeat(40), outputs: { dist: { unresolvedNameGroups: [], files } }, ...extra });
  const packManifest = (inl, over = {}) => {
    const filesJson = write(path.join(root, 'files.json'), { files: { 'dist/THIRD_PARTY_NOTICES.txt': { sha256: noticesSha } } });
    return write(path.join(root, `manifest-${Math.random().toString(36).slice(2)}.json`), { sha: 'a'.repeat(40), complete: true, inlinedModules: { sha256: sha256(readFileSync(inl)) }, archive: { filesManifest: filesJson }, ...over });
  };
  const goodInl = inlined({ 'index-Button.js': { packages: [{ name: 'classnames', version: '2.5.1' }] } });
  const goodManifest = packManifest(goodInl);

  // finding 11: classnames from the consumer, from a nested directory and inlined; R0 listed it as possible
  const nested = rollupSide(root, 'nested', { failed: RED, modules: modules({ B1: [...base.B1, [m('node_modules/other/node_modules/classnames/index.js'), 40]] }) });
  r = dup(nested, ['--inlined', goodInl, '--pack-manifest', goodManifest, '--check', baseline, '--out', path.join(root, 'nested.json')]);
  const n = JSON.parse(readFileSync(path.join(root, 'nested.json'), 'utf8'));
  t.expect('finding 11: a nested second classnames path is new although classnames was a possible duplicate', r.status === 1 && n.check.newEntries.some((e) => e.entry.includes('node_modules/other/node_modules/classnames')), r.out);
  t.expect('finding 11: the newly confirmed synthetic inlined path is the one exemption', !n.check.newEntries.some((e) => e.entry.includes('(inlined)')) && !n.check.newEntries.some((e) => e.list === 'vanguardConfirmed'), JSON.stringify(n.check.newEntries));
  const confirmedOnly = rollupSide(root, 'confirmed', { failed: RED, modules: modules({}) });
  r = dup(confirmedOnly, ['--inlined', goodInl, '--pack-manifest', goodManifest, '--check', baseline]);
  t.expect('finding 11: the same overlap, now confirmed through the inlined map, passes', r.status === 0, r.out);
  const shrink = rollupSide(root, 'shrink', { failed: RED, modules: modules({ B1: base.B1.filter(([id]) => !id.includes('/c/node_modules/x')) }) });
  r = dup(shrink, ['--check', baseline]);
  t.expect('finding 11: a duplicate that shrinks from three paths to two does not fail', r.status === 0, r.out);
  r = dup(same, ['--check', baseline], lock(['1', '2']));
  t.expect('multi-version: a package installed in fewer versions does not fail', r.status === 0, r.out);
  r = dup(same, ['--check', baseline], lock(['1', '2', '4']));
  t.expect('multi-version: a version the baseline does not have fails', r.status === 1 && /foo@4/.test(r.out), r.out);
  const newPath = rollupSide(root, 'new-path', { failed: RED, modules: modules({ B2: [[m('src/main.ts'), 10], [m('node_modules/classnames/index.js'), 50]] }) });
  r = dup(newPath, ['--check', baseline]);
  t.expect('plan §8: a package bundled from a path the control does not have in that build fails, even without a duplicate', r.status === 1 && /B2 build-nexus\|classnames\|node_modules\/classnames@2\.5\.1/.test(r.out), r.out);

  // finding 12: an empty inlined document used to switch the notices fallback off and confirm nothing
  const emptyInl = write(path.join(root, 'inlined-empty.json'), {});
  r = dup(same, ['--inlined', emptyInl, '--pack-manifest', packManifest(emptyInl), '--check', baseline]);
  t.expect('finding 12: an empty --inlined document is an evidence error', r.status === 2 && /schema/.test(r.out), r.out);
  r = dup(same, ['--inlined', goodInl, '--check', baseline]);
  t.expect('finding 12: --inlined without the archive manifest is a usage error', r.status === 2 && /--pack-manifest/.test(r.out), r.out);
  r = dup(same, ['--inlined', goodInl, '--pack-manifest', packManifest(goodInl, { sha: 'b'.repeat(40) })]);
  t.expect('finding 12: an inlined map of another commit is an evidence error', r.status === 2 && /is not the archive's/.test(r.out), r.out);
  r = dup(same, ['--inlined', goodInl, '--pack-manifest', packManifest(goodInl, { inlinedModules: { sha256: 'c'.repeat(64) } })]);
  t.expect('finding 12: an inlined map the archive manifest does not record is an evidence error', r.status === 2 && /not the one the archive manifest records/.test(r.out), r.out);
  const partial = inlined({ 'index-Other.js': { packages: [] } });
  r = dup(same, ['--inlined', partial, '--pack-manifest', packManifest(partial), '--check', baseline, '--out', path.join(root, 'partial.json')]);
  const p = JSON.parse(readFileSync(path.join(root, 'partial.json'), 'utf8'));
  t.expect('finding 12: a bundled Vanguard file the inlined map does not attribute is an explicit unresolved finding that fails', r.status === 1 && p.keys.unresolved.some((k) => k.includes('index-Button.js')), r.out);
  const unresolvedGroups = inlined({ 'index-Button.js': { packages: [] } }, {});
  const ug = JSON.parse(readFileSync(unresolvedGroups, 'utf8'));
  ug.outputs.dist.unresolvedNameGroups = [['index-A.js', 'index-A2.js']];
  write(unresolvedGroups, ug);
  r = dup(same, ['--inlined', unresolvedGroups, '--pack-manifest', packManifest(unresolvedGroups)]);
  t.expect('finding 12: an unresolved naming group of the packer is reported, not ignored', r.status === 1 && /unresolved chunk naming group/.test(r.out), r.out);

  // evidence types
  const inlBaseline = path.join(root, 'inl-baseline.json');
  dup(confirmedOnly, ['--inlined', goodInl, '--pack-manifest', goodManifest, '--out', inlBaseline]);
  r = dup(same, ['--check', inlBaseline]);
  t.expect('evidence: notices only against an inlined-map baseline is not comparable', r.status === 1 && /weaker evidence/.test(r.out), r.out);
  write(path.join(root, 'old-baseline.json'), { tool: 'dup-check.mjs', keys: { duplicates: [] } });
  r = dup(same, ['--check', path.join(root, 'old-baseline.json')]);
  t.expect('a baseline of the old format is not comparable', r.status === 1 && /format none, expected 2/.test(r.out), r.out);
} finally {
  cleanup(root);
}
t.finish();
