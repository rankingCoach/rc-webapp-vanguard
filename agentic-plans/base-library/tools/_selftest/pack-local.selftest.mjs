// pack-local.mjs self-test (review m0-part1 findings 1, 2, 13, 14): `node _selftest/pack-local.selftest.mjs`.
// No build, no network, nothing written outside a scratch directory. Two fake sides (tiny archives, files.json,
// manifests, measure results that carry the current tool fingerprints) are paired and compared with
// `--check-pair` and `--compare`; the commits are real (HEAD and its merge base with origin/release/5.0), because
// pairing asks git for the merge base. The build-input check runs on a throw-away git repository.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { toolFingerprint } from '../lib/tool-common.mjs';
import { REPO, TOOLS, expect, finish, makeArchive, runTool, scratch, sha256, sha256File, writeJson } from './lib.mjs';

const T = 'pack-local.mjs';
const dir = scratch('pack-local');
const p = (...f) => path.join(dir, ...f);
const git = (...a) => spawnSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }).stdout.trim();
const CANDIDATE = git('rev-parse', 'HEAD');
const CONTROL = git('merge-base', 'HEAD', 'origin/release/5.0');
if (!CONTROL || CONTROL === CANDIDATE) { console.error(`self-test needs HEAD ahead of its merge base with origin/release/5.0 (HEAD ${CANDIDATE}, merge base ${CONTROL})`); process.exit(2); }
const TOOLS_LIST = { 'css-stats': 'css-stats.mjs', 'package-footprint': 'package-footprint.mjs', 'vite-probe': 'vite-probe/index.mjs', 'treeshake-probe': 'treeshake-probe.mjs' };
const FP = Object.fromEntries(Object.entries(TOOLS_LIST).map(([n, f]) => [n, toolFingerprint(path.join(TOOLS, f)).sha256]));
const CSS = { 'dist/vanguard.css': '.vg-a{color:red}\n', 'dist-wordpress/vanguard.css': '.vg-w{margin:0}\n' };

function results(sideDir, archiveSha, css, edit = {}) {
  const sheets = Object.entries(css).map(([f, c]) => ({ path: f, sha256: sha256(Buffer.from(c)), bytes: c.length, gzip: 30, brotli: 20, important: 0, muiTokens: 0, unanchoredSelectors: 0, collidingClassTokens: null }));
  const cases = [{ case: 'Button', eagerGzipBytes: 100000, lazyChunks: 2, lazyRawBytes: 5000 }, { case: 'core: Drawer (import *)', eagerGzipBytes: 30000, lazyChunks: 0, lazyRawBytes: 0 }];
  const docs = {
    'css-stats': { tool: 'css-stats', archive: { sha256: archiveSha }, definitions: { gzip: 'level 9' }, sheets },
    'package-footprint': { tool: 'package-footprint', archive: { sha256: archiveSha, bytes: 1000, unpackedBytes: 5000, files: 3, folders: { dist: { files: 2, bytes: 4000 } } }, install: { steps: { archive: { bytes: 100000, packages: 20 } }, vanguard: { bytes: 5000 } } },
    'vite-probe': { tool: 'vite-probe', source: { sha256: archiveSha }, caseInventory: { tiersSha256: 't'.repeat(64) }, cases: structuredClone(cases), errors: [] },
    'treeshake-probe': { tool: 'treeshake-probe', source: { sha256: archiveSha }, caseInventory: { tiersSha256: 't'.repeat(64) }, cases: structuredClone(cases), errors: [] },
  };
  const out = {};
  for (const [name, doc] of Object.entries(docs)) {
    doc.toolFingerprint = { sha256: FP[name] };
    edit[name]?.(doc);
    const file = writeJson(path.join(sideDir, 'measure', `${name}.json`), doc);
    out[name] = { status: 'ok', out: file, outSha256: sha256File(file), fingerprint: FP[name], archiveSha256: archiveSha };
  }
  return out;
}

/** One side: archive, files.json, build and gate logs, measure results, manifest. Returns the manifest path. */
function side(name, { label, sha, css = CSS, edit, resultEdit } = {}) {
  const d = p(name);
  mkdirSync(d, { recursive: true });
  const content = { 'package.json': '{"name":"@rankingcoach/vanguard","version":"5.0.0-rc.1"}', ...css };
  const archive = makeArchive(path.join(d, 'v.tgz'), content);
  const archiveSha = sha256File(archive);
  const files = Object.fromEntries(Object.entries(content).map(([k, v]) => [k, { bytes: v.length, sha256: sha256(Buffer.from(v)) }]));
  const fj = writeJson(path.join(d, 'files.json'), { sha, archiveSha256: archiveSha, files });
  writeFileSync(path.join(d, 'build.log'), 'vite build\n✓ built in 60s\n');
  writeFileSync(path.join(d, 'gate.log'), 'package.sh: all green\n');
  const m = {
    schema: 2, complete: true, sha, sha8: sha.slice(0, 8), labels: [label],
    tools: { node: 'v24.14.1', pnpm: '11.5.1', npm: '11.11.0', platform: 'darwin', arch: 'arm64' },
    steps: { build: { status: 'ok', exitCode: 0, tsErrorLines: 0, log: path.join(d, 'build.log') } },
    gate: { status: 'done', passed: true, exitCode: 0, node: 'v22.20.0', env: { pnpmPinned: '11.5.1', npmIgnoreScripts: 'false (forced)' }, archiveSha256: archiveSha, log: path.join(d, 'gate.log') },
    archive: { file: 'v.tgz', path: archive, sha256: archiveSha, filesManifest: { path: fj, sha256: sha256File(fj), count: Object.keys(files).length } },
    stylesheets: Object.fromEntries(Object.entries(css).map(([f, c]) => [f, { bytes: c.length, sha256: sha256(Buffer.from(c)) }])),
    measure: { status: 'done', results: results(d, archiveSha, css, resultEdit) },
  };
  edit?.(m);
  return writeJson(path.join(d, 'manifest.json'), m);
}
const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
/** A copy of a manifest with an edit, written beside it. */
const variant = (file, name, edit) => { const m = read(file); edit(m); return writeJson(path.join(path.dirname(file), `${name}.json`), m); };

const ctrl = side('control', { label: 'control', sha: CONTROL });
const cand = side('candidate', { label: 'candidate', sha: CANDIDATE });

// ---------------------------------------------------------------- finding 1: pairing
expect('a correct pair is pairable', runTool(T, ['--check-pair', ctrl, cand]), 0, 'pairable');
expect('the order of the two manifests does not matter', runTool(T, ['--check-pair', cand, ctrl]), 0, 'pairable');
const pairFails = (title, file, pattern, which = 'cand') => expect(`not pairable: ${title}`, runTool(T, ['--check-pair', which === 'cand' ? ctrl : file, which === 'cand' ? file : cand]), 3, pattern);
pairFails('an unrelated commit (deadbeef)', variant(cand, 'm-sha', (m) => { m.sha = `deadbeef${m.sha.slice(8)}`; m.sha8 = 'deadbeef'; }), 'no merge base');
pairFails('a candidate whose merge base is not the control', variant(ctrl, 'm-mb', (m) => { m.sha = CANDIDATE; }), 'not the control', 'ctrl');
pairFails('gate under another Node', variant(cand, 'm-node', (m) => { m.gate.node = 'v24.14.1'; }), 'gate environment node');
pairFails('gate with machine-default install scripts', variant(cand, 'm-scripts', (m) => { m.gate.env.npmIgnoreScripts = 'machine default'; }), 'gate environment install scripts');
pairFails('a failed candidate gate', variant(cand, 'm-gate', (m) => { m.gate.passed = false; m.gate.exitCode = 1; }), 'BL-G2 (package.sh) failed');
pairFails('a failed control gate', variant(ctrl, 'm-cgate', (m) => { m.gate.passed = false; m.gate.exitCode = 1; }), 'BL-G2 (package.sh) failed', 'ctrl');
pairFails('a gate that ran on another archive', variant(cand, 'm-garch', (m) => { m.gate.archiveSha256 = 'b'.repeat(64); }), 'the gate ran on archive');
pairFails('an incomplete manifest', variant(cand, 'm-inc', (m) => { m.complete = false; }), 'not complete');
pairFails('a control labelled candidate', variant(ctrl, 'm-lab', (m) => { m.labels = ['candidate']; }), 'not labelled control', 'ctrl');
pairFails('empty tool records on both sides', variant(cand, 'm-tools', (m) => { m.tools = {}; }), 'build tool node not recorded');
pairFails('other build tools', variant(cand, 'm-pnpm', (m) => { m.tools.pnpm = '12.16.1'; }), 'build tool pnpm');
pairFails('an archive with other bytes than recorded', variant(cand, 'm-arch', (m) => { m.archive.sha256 = 'c'.repeat(64); }), 'has sha256');
pairFails('a missing archive', variant(cand, 'm-noarch', (m) => { m.archive.path = p('nope.tgz'); }), 'is missing');
pairFails('a manifest stylesheet record that is not the archive', variant(cand, 'm-css', (m) => { m.stylesheets['dist/vanguard.css'].sha256 = '0'.repeat(64); }), 'manifest records stylesheet dist/vanguard.css');
pairFails('a files.json that is not the recorded one', variant(cand, 'm-files', (m) => { m.archive.filesManifest.sha256 = 'f'.repeat(64); }), 'files.json digest');
// Finding 13: TS errors in the build log.
pairFails('a recorded "error TS" line', variant(cand, 'm-ts', (m) => { m.steps.build.tsErrorLines = 1; }), '"error TS" line');
writeFileSync(p('candidate', 'build-ts.log'), 'vite build\nsrc/x.ts(3,1): error TS4023: Exported variable has or is using name\n✓ built\n');
pairFails('an "error TS4023" line in a build log that exited 0', variant(cand, 'm-tslog', (m) => { m.steps.build.log = p('candidate', 'build-ts.log'); }), 'build-ts.log has 1 "error TS" line');

// ---------------------------------------------------------------- finding 2: the comparison
expect('comparison of equal sides passes', runTool(T, ['--compare', cand, '--pair-with', ctrl]), 0, 'COMPARISON PASSED');
const otherCss = side('candidate-css', { label: 'candidate', sha: CANDIDATE, css: { ...CSS, 'dist/vanguard.css': '.vg-a{color:blue}\n' } });
expect('BL-G2: a changed stylesheet fails the comparison', runTool(T, ['--compare', otherCss, '--pair-with', ctrl]), 1, 'BL-G2: stylesheet dist/vanguard.css sha256 differs');
const extraCss = side('candidate-extra', { label: 'candidate', sha: CANDIDATE, css: { ...CSS, 'dist/new.css': '.n{}\n' } });
expect('BL-G2: a stylesheet shipped by one side only fails', runTool(T, ['--compare', extraCss, '--pair-with', ctrl]), 1, 'shipped by the candidate only');
const scratchResults = (name, edit) => {
  const d = p(name);
  cpSync(p('candidate', 'measure'), d, { recursive: true });
  edit(d);
  return d;
};
const bigger = scratchResults('r-bigger', (d) => { const f = path.join(d, 'treeshake-probe.json'); const doc = read(f); doc.cases[0].eagerGzipBytes = Math.round(doc.cases[0].eagerGzipBytes * 1.05); writeJson(f, doc); });
expect('BL-G3: one import case 5 % larger fails', runTool(T, ['--compare', cand, '--pair-with', ctrl, '--results', bigger]), 1, 'BL-G3 treeshake-probe: exit 1: worse than the control');
const missing = scratchResults('r-missing', (d) => rmSync(path.join(d, 'vite-probe.json')));
expect('BL-G3: a missing tool result fails', runTool(T, ['--compare', cand, '--pair-with', ctrl, '--results', missing]), 1, 'BL-G3 vite-probe: candidate result missing');
const newCase = scratchResults('r-newcase', (d) => { const f = path.join(d, 'vite-probe.json'); const doc = read(f); doc.cases.push({ case: 'core: Menu (import *)', eagerGzipBytes: 1, lazyChunks: 0, lazyRawBytes: 0 }); writeJson(f, doc); });
expect('BL-G3: a case measured on one side only fails', runTool(T, ['--compare', cand, '--pair-with', ctrl, '--results', newCase]), 1, 'BL-G3 vite-probe');
const hash = scratchResults('r-hash', (d) => { const f = path.join(d, 'css-stats.json'); const doc = read(f); doc.sheets[0].sha256 = '1'.repeat(64); writeJson(f, doc); });
expect('BL-G2: a css-stats result with another stylesheet hash fails', runTool(T, ['--compare', cand, '--pair-with', ctrl, '--results', hash]), 1, /css-stats (result )?records dist\/vanguard\.css sha256 1111/);
const oldTool = scratchResults('r-oldtool', (d) => { const f = path.join(d, 'package-footprint.json'); const doc = read(f); doc.toolFingerprint.sha256 = 'c6ce00cb'.padEnd(64, '0'); writeJson(f, doc); });
// Finding 14: stale evidence.
expect('BL-G3: a result of another tool version fails', runTool(T, ['--compare', cand, '--pair-with', ctrl, '--results', oldTool]), 1, 'produced by another tool version');
expect('BL-G3: a control measured with another tool version fails', runTool(T, ['--compare', cand, '--pair-with', variant(ctrl, 'm-fp', (m) => { m.measure.results['css-stats'].fingerprint = '466712ee'.padEnd(64, '0'); })]), 1, 'control measured with another tool version');
const otherArchive = scratchResults('r-arch', (d) => { const f = path.join(d, 'css-stats.json'); const doc = read(f); doc.archive.sha256 = 'd'.repeat(64); writeJson(f, doc); });
expect('BL-G3: a result measured on another archive fails', runTool(T, ['--compare', cand, '--pair-with', ctrl, '--results', otherArchive]), 1, 'result measured archive dddd');
const edited = variant(cand, 'm-edited', () => {});
const recorded = read(edited).measure.results['treeshake-probe'].out;
const keep = readFileSync(recorded);
const doc = JSON.parse(keep); doc.cases[0].eagerGzipBytes -= 1; writeFileSync(recorded, JSON.stringify(doc));
expect('BL-G3: a recorded result changed after it was recorded fails', runTool(T, ['--compare', edited, '--pair-with', ctrl]), 1, 'changed after it was recorded');
writeFileSync(recorded, keep);
expect('comparison of an unpairable candidate fails', runTool(T, ['--compare', variant(cand, 'm-cmpgate', (m) => { m.gate.passed = false; m.gate.exitCode = 2; }), '--pair-with', ctrl]), 1, 'pairing: candidate');

// ---------------------------------------------------------------- finding 14: build inputs in a reused worktree
const wt = p('wt');
mkdirSync(wt);
const g = (...a) => spawnSync('git', ['-C', wt, ...a], { encoding: 'utf8' });
g('init', '-q'); writeFileSync(path.join(wt, '.gitignore'), 'dist/\nnode_modules/\n.env\n'); writeFileSync(path.join(wt, 'a.txt'), 'a');
g('add', '.'); g('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'x');
mkdirSync(path.join(wt, 'dist')); writeFileSync(path.join(wt, 'dist/index.js'), '');
expect('a worktree with only build outputs is accepted', runTool(T, ['--check-worktree', wt]), 0, 'no untracked or ignored file');
writeFileSync(path.join(wt, '.env'), 'VITE_GOOGLE_MAPS_API_KEY=\n');
expect('an ignored .env is refused', runTool(T, ['--check-worktree', wt]), 4, 'ignored file that is not a known build output: .env');
rmSync(path.join(wt, '.env'));
writeFileSync(path.join(wt, '.vanguardrc'), '{}');
expect('an untracked .vanguardrc is refused', runTool(T, ['--check-worktree', wt]), 4, 'untracked file: .vanguardrc');
rmSync(path.join(wt, '.vanguardrc'));
writeFileSync(path.join(wt, 'a.txt'), 'b');
expect('a modified tracked file is refused', runTool(T, ['--check-worktree', wt]), 4, 'modified tracked file');
finish('pack-local');
