#!/usr/bin/env node
// Self-test of dup-check.mjs: every false green of review m0-part1 (findings 6, 11, 12) and of the closure review
// m0-part2d-a (findings 8, 18, 21 and the self-test audit) is reported.
//   node agentic-plans/base-library/tools/_selftest/dup-check.selftest.mjs
// No build, no network. Each case asserts the exit status and the message naming the reason (a crash never passes).
// Exit 0 only when every case holds.
import { linkSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { cleanup, reporter, rollupSide, runTool, sha256, tempDir, write } from './fixtures.mjs';

const t = reporter('dup-check.selftest');
const root = tempDir('dup-check');
const RED = ['B6', 'B7', 'B8', 'B9'];
const SEP = '='.repeat(80);
const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
// a tool output that may be missing (an older tool refused the run): {} instead of a crash, so every case is reported
const out = (f) => (existsSync(f) ? json(f) : {});
try {
  // a consumer with one copy of classnames, a nested second copy, Vanguard with two dist chunks, three copies of "x"
  const C = path.join(root, 'consumer');
  write(path.join(C, 'package.json'), { name: 'consumer', dependencies: { classnames: '^2.5.1', '@rankingcoach/vanguard': '5.0.0' } });
  const pkg = (dir, name, version) => write(path.join(C, dir, 'package.json'), { name, version });
  pkg('node_modules/classnames', 'classnames', '2.5.1');
  pkg('node_modules/other/node_modules/classnames', 'classnames', '2.3.0');
  pkg('node_modules/@rankingcoach/vanguard', '@rankingcoach/vanguard', '5.0.0');
  for (const d of ['a', 'b', 'c']) pkg(`node_modules/${d}/node_modules/x`, 'x', '1.0.0');
  const notices = write(path.join(C, 'node_modules/@rankingcoach/vanguard/dist/THIRD_PARTY_NOTICES.txt'), `${SEP}\nclassnames@2.5.1 (MIT)\ntext\n`);
  const button = write(path.join(C, 'node_modules/@rankingcoach/vanguard/dist/index-Button.js'), 'export const Button = 1;');
  const card = write(path.join(C, 'node_modules/@rankingcoach/vanguard/dist/index-Card.js'), 'export const Card = 1;');
  // generated forwarders (dist/subpaths/*.js): re-exports only, never in the inlined map
  const fwd = write(path.join(C, 'node_modules/@rankingcoach/vanguard/dist/subpaths/Button.js'), "export { Button } from '../index-Button.js';\nexport * from '../index-Card.js';\n");
  const fwdCode = write(path.join(C, 'node_modules/@rankingcoach/vanguard/dist/subpaths/Odd.js'), "export { Button } from '../index-Button.js';\nexport const odd = 1;\n");
  const fwdGone = write(path.join(C, 'node_modules/@rankingcoach/vanguard/dist/subpaths/Gone.js'), "export { Gone } from '../index-Gone.js';\n");
  // since the archive of 74f27c24 (fast track F1) every component forwarder opens with the 'use client' directive
  const fwdClient = write(path.join(C, 'node_modules/@rankingcoach/vanguard/dist/subpaths/Client.js'), "'use client';\nexport { Button } from '../index-Button.js';\n");
  const fwdClientCode = write(path.join(C, 'node_modules/@rankingcoach/vanguard/dist/subpaths/ClientOdd.js'), "'use client';\nexport { Button } from '../index-Button.js';\nexport const odd = 1;\n");
  const fwdClientOnly = write(path.join(C, 'node_modules/@rankingcoach/vanguard/dist/subpaths/ClientOnly.js'), "'use client';\n");
  const fwdClientLate = write(path.join(C, 'node_modules/@rankingcoach/vanguard/dist/subpaths/ClientLate.js'), "export { Button } from '../index-Button.js';\n'use client';\n");
  const fwdServer = write(path.join(C, 'node_modules/@rankingcoach/vanguard/dist/subpaths/Server.js'), "'use server';\nexport { Button } from '../index-Button.js';\n");
  const INTEGRITY = 'sha512-THEARCHIVE';
  const ARCHIVE_SHA = 'e'.repeat(64);
  // npm lockfiles: foo in the given versions; Vanguard from the registry or from the local archive
  const lock = (versionsOfFoo, vg = 'registry') => write(path.join(root, `lock-${versionsOfFoo.join('-')}-${vg}.json`), {
    lockfileVersion: 3,
    packages: {
      '': {},
      'node_modules/classnames': { version: '2.5.1' },
      'node_modules/@rankingcoach/vanguard': vg === 'registry' ? { version: '5.0.0-rc.1', resolved: 'https://registry.example/vanguard.tgz', integrity: 'sha512-REGISTRY' } : { version: '5.0.0', resolved: 'file:../packs/vanguard.tgz', integrity: vg === 'local' ? INTEGRITY : 'sha512-OTHER' },
      ...Object.fromEntries(versionsOfFoo.map((v, i) => [`${'node_modules/z/'.repeat(i)}node_modules/foo`, { version: v }])),
    },
  });
  const LOCK = lock(['1', '2', '3']);
  const LOCAL = lock(['1', '2', '3'], 'local');
  const m = (rel) => `/${rel}`; // the visualizer writes module ids relative to the build root, with a leading "/"
  const VGMOD = [m('node_modules/@rankingcoach/vanguard/dist/index-Button.js'), 100];
  const base = { B1: [[m('node_modules/classnames/index.js'), 50], VGMOD, [m('node_modules/a/node_modules/x/i.js'), 1], [m('node_modules/b/node_modules/x/i.js'), 1], [m('node_modules/c/node_modules/x/i.js'), 1]] };
  const modules = (over) => (id) => (over[id] ?? base[id] ?? [[m('src/main.ts'), 10]]);
  const dup = (side, extra = [], lockFile = LOCK) => runTool('dup-check.mjs', ['--consumer', C, '--stats', side.stats, '--notices', notices, '--lock', lockFile, ...extra]);
  // an archive: its inlined map, its files manifest (installed dist hashes) and its manifest
  const archive = (files, over = {}) => {
    const k = Math.random().toString(36).slice(2);
    const inl = write(path.join(root, `inlined-${k}.json`), { schema: 2, sha: 'a'.repeat(40), outputs: { dist: { unresolvedNameGroups: over.unresolvedNameGroups ?? [], files } } });
    const listed = { 'dist/THIRD_PARTY_NOTICES.txt': { sha256: sha256(readFileSync(notices)) }, 'dist/index-Button.js': { sha256: over.buttonSha ?? sha256(readFileSync(button)) }, 'dist/index-Card.js': { sha256: sha256(readFileSync(card)) },
      ...(over.withForwarders ? Object.fromEntries([fwd, fwdCode, fwdGone, fwdClient, fwdClientCode, fwdClientOnly, fwdClientLate, fwdServer].map((f) => [`dist/subpaths/${path.basename(f)}`, { sha256: sha256(readFileSync(f)) }])) : {}) };
    // the shapes pack-local.mjs writes: files.json { sha, archiveSha256, files } and archive.filesManifest { path, sha256, count }
    const fj = write(path.join(root, `files-${k}.json`), { sha: 'a'.repeat(40), archiveSha256: ARCHIVE_SHA, files: listed });
    const filesManifest = { path: fj, sha256: sha256(readFileSync(fj)), count: Object.keys(listed).length, ...(over.filesManifest ?? {}) };
    const man = write(path.join(root, `manifest-${k}.json`), { sha: 'a'.repeat(40), complete: true, inlinedModules: { sha256: sha256(readFileSync(inl)) }, archive: { sha256: ARCHIVE_SHA, filesManifest, integrity: INTEGRITY }, ...(over.manifest ?? {}) });
    return ['--inlined', inl, '--pack-manifest', man];
  };
  const CLASSNAMES = { 'index-Button.js': { packages: [{ name: 'classnames', version: '2.5.1' }] }, 'index-Card.js': { packages: [] } };

  // the R0-like baseline: the registry package, notices only
  const control = rollupSide(root, 'control', { failed: RED, modules: modules({}) });
  const baseline = path.join(root, 'baseline.json');
  let r = dup(control, ['--out', baseline]);
  const b = json(baseline);
  t.expect('baseline: classnames is a possible Vanguard duplicate in B1, the red builds are recorded (exit 1)', r.status === 1 && b.format === 3 && b.keys.vanguardPossible.includes('B1 app-build|classnames') && b.keys.vanguardPossibleVersions.includes('B1 app-build|classnames@2.5.1') && /RED on this side/.test(r.out), r.out);

  // ---------------------------------------------------------------- finding 6 (part 1)
  write(path.join(root, 'lonely/stats/app-build.json'), { nodeMetas: {}, nodeParts: {} });
  r = runTool('dup-check.mjs', ['--consumer', C, '--stats', path.join(root, 'lonely/stats'), '--notices', notices, '--lock', LOCK, '--check', baseline]);
  t.expect('finding 6: a stats folder without the build inventory is an evidence error (exit 2)', r.status === 2 && /builds\.json does not exist/.test(r.out), r.out);
  r = dup(rollupSide(root, 'empty', { failed: RED, modules: modules({ B2: [] }) }), ['--check', baseline]);
  t.expect('finding 6: an empty module list of a built build is an evidence error', r.status === 2 && /no rendered module/.test(r.out), r.out);
  r = dup(rollupSide(root, 'other-run', { failed: RED, modules: modules({}), tamper: (side) => write(path.join(side, 'stats/build.json'), { nodeMetas: {}, nodeParts: {} }) }), ['--check', baseline]);
  t.expect('finding 6/19: a module list that is not the run\'s (sha256) is an evidence error', r.status === 2 && /not the module list of this run/.test(r.out), r.out);
  r = runTool('dup-check.mjs', ['--consumer', C, '--stats', control.stats, '--notices', notices]);
  t.expect('finding 6: omitting the lockfile is a usage error', r.status === 2 && /--lock/.test(r.out), r.out);
  r = dup(rollupSide(root, 'red-more', { failed: [...RED, 'B2'], modules: modules({}) }), ['--check', baseline]);
  t.expect('finding 6: a build that failed only here is not comparable (exit 1)', r.status === 1 && /B2 build-nexus: failed here, built in the baseline/.test(r.out), r.out);
  const same = rollupSide(root, 'same', { failed: RED, modules: modules({}) });
  r = dup(same, ['--check', baseline]);
  t.expect('the same evidence passes, with the builds red on both sides said', r.status === 0 && /gate: pass, with builds red on both sides/.test(r.out), r.out);

  // ---------------------------------------------------------------- finding 18 (2d-a): dangling parts
  const dangling = rollupSide(root, 'dangling', { failed: RED, modules: modules({}), tamper: (side) => {
    const f = path.join(side, 'stats/app-build.json');
    const d = json(f);
    d.nodeMetas.extra = { id: '/src/x.ts', moduleParts: { 'assets/index-AbC12345.js': 'pGone' } };
    write(f, d);
    const inv = path.join(side, 'builds/builds.json');
    const i = json(inv); i.builds.find((x) => x.id === 'B1').stats.sha256 = sha256(readFileSync(f)); write(inv, i);
  } });
  r = dup(dangling, ['--check', baseline]);
  t.expect('finding 18: a module part that does not exist is an evidence error, not zero bytes', r.status === 2 && /part pGone of \/src\/x\.ts does not exist/.test(r.out), r.out);

  // ---------------------------------------------------------------- finding 11 (part 1)
  const nested = rollupSide(root, 'nested', { failed: RED, modules: modules({ B1: [...base.B1, [m('node_modules/other/node_modules/classnames/index.js'), 40]] }) });
  r = dup(nested, [...archive(CLASSNAMES), '--check', baseline, '--out', path.join(root, 'nested.json')], LOCAL);
  const n = out(path.join(root, 'nested.json'));
  t.expect('finding 11: a nested second classnames path is new although classnames was a possible duplicate', r.status === 1 && (n.check?.newEntries ?? []).some((e) => e.entry.includes('node_modules/other/node_modules/classnames')), r.out);
  t.expect('finding 11: the newly confirmed synthetic inlined path of the noticed version is the one exemption', !(n.check?.newEntries ?? []).some((e) => e.entry.includes('(inlined')) && !(n.check?.newEntries ?? []).some((e) => e.list === 'vanguardConfirmed'), JSON.stringify((n.check?.newEntries ?? [])));
  r = dup(rollupSide(root, 'confirmed', { failed: RED, modules: modules({}) }), [...archive(CLASSNAMES), '--check', baseline], LOCAL);
  t.expect('finding 11: the same overlap, now confirmed through the inlined map, passes', r.status === 0 && /gate: pass/.test(r.out), r.out);
  r = dup(rollupSide(root, 'shrink', { failed: RED, modules: modules({ B1: base.B1.filter(([id]) => !id.includes('/c/node_modules/x')) }) }), ['--check', baseline]);
  t.expect('finding 11: a duplicate that shrinks from three paths to two does not fail', r.status === 0, r.out);
  r = dup(same, ['--check', baseline], lock(['1', '2']));
  t.expect('multi-version: a package installed in fewer versions does not fail', r.status === 0, r.out);
  r = dup(same, ['--check', baseline], lock(['1', '2', '4']));
  t.expect('multi-version: a version the baseline does not have fails', r.status === 1 && /foo@4/.test(r.out), r.out);
  r = dup(rollupSide(root, 'new-path', { failed: RED, modules: modules({ B2: [[m('src/main.ts'), 10], [m('node_modules/classnames/index.js'), 50]] }) }), ['--check', baseline]);
  t.expect('plan §8: a package bundled from a path the control does not have in that build fails, even without a duplicate', r.status === 1 && /B2 build-nexus\|classnames\|node_modules\/classnames@2\.5\.1/.test(r.out), r.out);

  // ---------------------------------------------------------------- finding 8 (2d-a): unresolved, versions, binding
  const partialArgs = archive({ 'index-Other.js': { packages: [] }, 'index-Card.js': { packages: [] } });
  const unresolvedBase = path.join(root, 'unresolved-base.json');
  r = dup(rollupSide(root, 'unres-c', { failed: RED, modules: modules({}) }), [...partialArgs, '--out', unresolvedBase], LOCAL);
  t.expect('finding 8: a bundled Vanguard file the map does not attribute is red when recorded', r.status === 1 && /UNRESOLVED ATTRIBUTION/.test(r.out) && (out(unresolvedBase).keys?.unresolved ?? []).some((k) => k.includes('index-Button.js')), r.out);
  r = dup(rollupSide(root, 'unres-k', { failed: RED, modules: modules({}) }), [...partialArgs, '--check', unresolvedBase], LOCAL);
  t.expect('finding 8: the same unresolved attribution on both sides never passes (the control is incomplete: not judged, exit 2)', r.status === 2 && /carries 1 unresolved attributions, so the comparison is not judged/.test(r.out) && !/gate: pass/.test(r.out), r.out);
  // narrow review B1, finding 8: only the control has unresolved attribution (the candidate no longer bundles the file)
  r = dup(rollupSide(root, 'unres-gone', { failed: RED, modules: modules({ B1: base.B1.filter(([id]) => !id.includes('index-Button.js')) }) }), [...partialArgs, '--check', unresolvedBase, '--out', path.join(root, 'unres-gone.json')], LOCAL);
  t.expect('B1 finding 8: a control with unresolved attribution cannot be compared against (exit 2, no verdict), even when the candidate has none', r.status === 2 && /baseline .* carries 1 unresolved attributions, so the comparison is not judged: B1 app-build\|.*index-Button\.js/.test(r.out) && !existsSync(path.join(root, 'unres-gone.json')), r.out);
  const cardBase = path.join(root, 'card-base.json');
  dup(rollupSide(root, 'card-c', { failed: RED, modules: modules({}) }), [...archive(CLASSNAMES), '--out', cardBase], LOCAL);
  const two = archive({ 'index-Button.js': { packages: [{ name: 'classnames', version: '2.5.1' }] }, 'index-Card.js': { packages: [{ name: 'classnames', version: '9.0.0' }] } });
  r = dup(rollupSide(root, 'card-k', { failed: RED, modules: modules({ B1: [...base.B1, [m('node_modules/@rankingcoach/vanguard/dist/index-Card.js'), 20]] }) }), [...two, '--check', cardBase, '--out', path.join(root, 'card-k.json')], LOCAL);
  t.expect('finding 8: a second inlined version on the candidate is a new duplicate path', r.status === 1 && (out(path.join(root, 'card-k.json')).check?.newEntries ?? []).some((e) => e.entry.includes('(inlined classnames@9.0.0)')), r.out);
  r = dup(same, archive(CLASSNAMES, { buttonSha: 'f'.repeat(64) }), LOCAL);
  t.expect('finding 8: an installed dist file that is not the archive\'s is an evidence error', r.status === 2 && /bundled Vanguard dist files are not the archive's/.test(r.out), r.out);
  r = dup(same, archive(CLASSNAMES), lock(['1', '2', '3'], 'other'));
  t.expect('finding 8: a lockfile integrity that is not the archive\'s is an evidence error', r.status === 2 && /integrity of @rankingcoach\/vanguard .* is not the archive's/.test(r.out), r.out);
  r = dup(same, [], LOCAL);
  t.expect('finding 8: a local-archive install without its inlined map is an evidence error (notices-only is for the registry side)', r.status === 2 && /from a local archive/.test(r.out), r.out);

  // ---------------------------------------------------------------- the files manifest as pack-local.mjs records it
  // (side C0, 2026-12-17: every real archive was refused with "files manifest [object Object] is missing")
  r = dup(same, [...archive(CLASSNAMES), '--out', path.join(root, 'real-shape.json')], LOCAL);
  t.expect('files manifest: the real shape { path, sha256, count } is accepted (recorded, red only for B6 to B9)', r.status === 1 && !/EVIDENCE/.test(r.out) && /RED on this side: B6/.test(r.out) && out(path.join(root, 'real-shape.json')).headline?.inlinedSource === 'inlined-modules.json', r.out);
  r = dup(same, archive(CLASSNAMES, { filesManifest: { sha256: 'd'.repeat(64) } }), LOCAL);
  t.expect('files manifest: a file whose sha256 is not the recorded one is refused, naming both hashes', r.status === 2 && /files manifest .*files-[a-z0-9]+\.json has sha256 [0-9a-f]{64}, the archive manifest records d{64}/.test(r.out), r.out);
  r = dup(same, archive(CLASSNAMES, { filesManifest: { path: path.join(root, 'no-such-files.json') } }), LOCAL);
  t.expect('files manifest: a missing file is refused, naming its path', r.status === 2 && /files manifest .*no-such-files\.json is missing/.test(r.out), r.out);
  // side C0, 2026-12-17: the real archive's dist/subpaths/*.js forwarders are bundled but never in the inlined map
  const VGF = (n) => [m(`node_modules/@rankingcoach/vanguard/dist/subpaths/${n}.js`), 0];
  r = dup(rollupSide(root, 'fwd', { failed: RED, modules: modules({ B1: [...base.B1, VGF('Button')] }) }), [...archive(CLASSNAMES, { withForwarders: true }), '--out', path.join(root, 'fwd.json')], LOCAL);
  t.expect('forwarders: a re-export-only dist file missing from the map is attributed, not unresolved', r.status === 1 && !/UNRESOLVED/.test(r.out) && out(path.join(root, 'fwd.json')).headline?.forwardersAttributed === 1 && out(path.join(root, 'fwd.json')).headline?.unresolved === 0, r.out);
  r = dup(rollupSide(root, 'fwd-code', { failed: RED, modules: modules({ B1: [...base.B1, VGF('Odd')] }) }), archive(CLASSNAMES, { withForwarders: true }), LOCAL);
  t.expect('forwarders: a dist file missing from the map with code of its own stays unresolved', r.status === 1 && /UNRESOLVED/.test(r.out) && /subpaths\/Odd\.js/.test(r.out), r.out);
  r = dup(rollupSide(root, 'fwd-gone', { failed: RED, modules: modules({ B1: [...base.B1, VGF('Gone')] }) }), archive(CLASSNAMES, { withForwarders: true }), LOCAL);
  t.expect('forwarders: a re-export of a file that is not in the map stays unresolved', r.status === 1 && /UNRESOLVED/.test(r.out) && /subpaths\/Gone\.js/.test(r.out), r.out);
  // side F1, 2026-12-19: the forwarders of the candidate archive open with 'use client' and were reported unresolved
  r = dup(rollupSide(root, 'fwd-client', { failed: RED, modules: modules({ B1: [...base.B1, VGF('Client')] }) }), [...archive(CLASSNAMES, { withForwarders: true }), '--out', path.join(root, 'fwd-client.json')], LOCAL);
  t.expect("forwarders: a re-export-only file that opens with 'use client' is attributed, not unresolved", r.status === 1 && !/UNRESOLVED/.test(r.out) && out(path.join(root, 'fwd-client.json')).headline?.forwardersAttributed === 1 && out(path.join(root, 'fwd-client.json')).headline?.unresolved === 0, r.out);
  for (const [n, why] of [['ClientOdd', 'with code of its own'], ['ClientOnly', 'that forwards nothing'], ['ClientLate', 'whose directive is not the first statement'], ['Server', 'with another directive']]) {
    r = dup(rollupSide(root, `fwd-${n}`, { failed: RED, modules: modules({ B1: [...base.B1, VGF(n)] }) }), archive(CLASSNAMES, { withForwarders: true }), LOCAL);
    t.expect(`forwarders: a 'use client' file ${why} stays unresolved`.replace("a 'use client' file with another directive", 'a file with another directive'), r.status === 1 && /UNRESOLVED/.test(r.out) && new RegExp(`subpaths/${n}\\.js`).test(r.out), r.out);
  }
  r = dup(same, archive(CLASSNAMES, { filesManifest: { count: 99 } }), LOCAL);
  t.expect('files manifest: a count that is not the file\'s is refused', r.status === 2 && /lists 3 files, the archive manifest records 99/.test(r.out), r.out);

  // ---------------------------------------------------------------- finding 12 (part 1)
  r = dup(same, archive({}), LOCAL);
  t.expect('finding 12: an empty --inlined map is an evidence error', r.status === 2 && /no chunk of outputs\.dist/.test(r.out), r.out);
  const loneInl = archive(CLASSNAMES)[1];
  r = dup(same, ['--inlined', loneInl, '--check', baseline], LOCAL);
  t.expect('finding 12: --inlined without the archive manifest is a usage error', r.status === 2 && /--pack-manifest/.test(r.out), r.out);
  r = dup(same, archive(CLASSNAMES, { manifest: { sha: 'b'.repeat(40) } }), LOCAL);
  t.expect('finding 12: an inlined map of another commit is an evidence error', r.status === 2 && /is not the archive's/.test(r.out), r.out);
  r = dup(same, archive(CLASSNAMES, { manifest: { inlinedModules: { sha256: 'c'.repeat(64) } } }), LOCAL);
  t.expect('finding 12: an inlined map the archive manifest does not record is an evidence error', r.status === 2 && /not the one the archive manifest records/.test(r.out), r.out);
  r = dup(same, archive(CLASSNAMES, { unresolvedNameGroups: [['index-A.js', 'index-A2.js']] }), LOCAL);
  t.expect('finding 12: an unresolved naming group of the packer is reported, not ignored', r.status === 1 && /unresolved chunk naming group/.test(r.out), r.out);

  // ---------------------------------------------------------------- evidence types and formats
  const inlBaseline = path.join(root, 'inl-baseline.json');
  dup(rollupSide(root, 'inl-c', { failed: RED, modules: modules({}) }), [...archive(CLASSNAMES), '--out', inlBaseline], LOCAL);
  r = dup(same, ['--check', inlBaseline]);
  t.expect('evidence: notices only against an inlined-map baseline is not comparable', r.status === 1 && /weaker evidence/.test(r.out), r.out);
  write(path.join(root, 'old-baseline.json'), { tool: 'dup-check.mjs', format: 2, adapter: 'rollup', keys: {} });
  const earlier = path.join(root, 'earlier.json');
  writeFileSync(earlier, '{"tool":"dup-check.mjs","check":{"gate":"pass"}}');
  r = dup(same, ['--check', path.join(root, 'old-baseline.json'), '--out', earlier]);
  t.expect('finding 21: a baseline of an older format is a usage error, and no earlier verdict stays under --out', r.status === 2 && /report format 2, expected 3/.test(r.out) && !existsSync(earlier), r.out);

  // ---------------------------------------------------------------- finding 21 (2d-a): arguments and output
  r = dup(same, ['--check', '']);
  t.expect('finding 21: an empty --check value is a usage error, not a recording', r.status === 2 && /--check needs a value/.test(r.out), r.out);
  r = dup(same, ['--out']);
  t.expect('finding 21: a trailing --out without a value is a usage error', r.status === 2 && /--out needs a value/.test(r.out), r.out);
  const baseCopy = path.join(root, 'base-copy.json');
  writeFileSync(baseCopy, readFileSync(baseline));
  const hard = path.join(root, 'hard.json');
  linkSync(baseCopy, hard);
  const before = readFileSync(baseCopy, 'utf8');
  r = dup(same, ['--check', baseCopy, '--out', hard]);
  t.expect('finding 21: an --out hard-linked to the baseline is refused and the baseline is untouched', r.status === 2 && readFileSync(baseCopy, 'utf8') === before, r.out);
  // narrow review B1, finding 21: an --out that names an input the tool reads indirectly (the archive's files manifest,
  // named inside --pack-manifest), on a call that then refuses, is not deleted
  const bound = archive(CLASSNAMES);
  const filesManifest = json(bound[3]).archive.filesManifest.path;
  const filesBefore = readFileSync(filesManifest, 'utf8');
  r = dup(same, [...bound, '--check', path.join(root, 'no-such-baseline.json'), '--out', filesManifest], LOCAL);
  t.expect('B1 finding 21: an --out naming the archive\'s files manifest is refused and that input survives', r.status === 2 && /is not an earlier output of dup-check\.mjs; nothing was touched/.test(r.out) && existsSync(filesManifest) && readFileSync(filesManifest, 'utf8') === filesBefore, r.out);
  r = dup(same, ['--out', path.join(same.stats, 'x.json')]);
  t.expect('finding 21: an --out inside an input folder is refused', r.status === 2 && /inside an input folder/.test(r.out), r.out);
} finally {
  cleanup(root);
}
t.finish();
