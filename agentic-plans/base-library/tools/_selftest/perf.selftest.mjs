// perf self-test (review m0-part2a findings 6, 7, 15, 16, 17): `node _selftest/perf.selftest.mjs`.
// No browser, no install, no network: the verdict rules are called with small in-memory records (core.mjs), and
// run.mjs is started only on paths that end before anything is measured (argument and evidence guards, provenance,
// the offline --from comparisons, a forged cached install with VG_PERF_NO_NPM set). Each case is one false green the
// review reproduced on the code before the repair; each must stay closed.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { expect, expectTrue, finish, makeArchive, REPO, runTool, scratch, sha256, writeJson } from './lib.mjs';
import {
  MANIFEST, PRESCRIBED, SCENARIOS, INFORMATIONAL, compareAttempt, compareStored, gateValidity, limitFor, metricKeys, pairExit,
  pairKind, pairVerdict, thirdParty, thirdPartyDiff, validateRecords, validateStored,
  UNITS, unitsFor, unitOrder, pairWord, validateAaReference, loadSummary,
} from '../perf/core.mjs';

const T = 'perf/run.mjs';
const dir = scratch('perf');
const p = (...f) => path.join(dir, ...f);
const env = { VG_PACKS: p('packs'), VG_PERF_NO_NPM: '1' };
const run = (args) => runTool(T, args, { env });

// ------------------------------------------------------------------------------------------------ record fixtures
/** Records of one side: every scenario of `scenarios`, rounds, warm-ups + perRound runs; value(key, round, index). */
function side(name, { rounds = [1, 2, 3], warmups = 1, perRound = 5, scenarios = SCENARIOS, value = () => 10 } = {}) {
  const recs = [];
  for (const round of rounds) {
    for (const s of scenarios) {
      for (let index = 0; index < warmups + perRound; index++) {
        const sample = Object.fromEntries(Object.entries(MANIFEST[s]).map(([m, kind]) => [m, kind === 'count' ? 0 : value(`${s}/${m}`, round, index)]));
        recs.push({ scenario: s, side: name, round, warmup: index < warmups, index, sample });
      }
    }
  }
  return recs;
}
const expectFor = (sideName, o = {}) => ({ side: sideName, rounds: [1, 2, 3], warmups: 1, perRound: 5, scenarios: SCENARIOS, ...o });
const has = (problems, re) => problems.some((x) => re.test(x));
const K = 'mount-button-500/actualMs';
const full = { runs: PRESCRIBED.runs, warmups: PRESCRIBED.warmups, rounds: PRESCRIBED.rounds, only: [] };
const AC = ['AC Power', 'AC Power', 'AC Power'];

// ------------------------------------------------------------------------------------------------ finding 6
console.log('finding 6: a verdict needs the declared manifest, complete, on both sides');
expectTrue('the manifest is declared once: 12 scenarios, 38 metrics', SCENARIOS.length === 12 && metricKeys().length === 38, `${SCENARIOS.length} scenarios, ${metricKeys().length} metrics`);
{
  const c = side('control');
  const k = side('candidate');
  expectTrue('a complete pair validates', !validateRecords(c, expectFor('control')).length && !validateRecords(k, expectFor('candidate')).length, validateRecords(c, expectFor('control')).join('; '));
  expectTrue('an identical complete pair passes', compareAttempt(c, k).verdict === 'pass');
  // Review: candidate warm-ups only gave a null median, -100 % and "ok".
  const warmOnly = k.map((r) => ({ ...r, warmup: true }));
  const pw = validateRecords(warmOnly, expectFor('candidate'));
  expectTrue('candidate with warm-ups only is rejected (warm-up flag at a measured index)', has(pw, /warmup flag/), pw.slice(0, 2).join('; '));
  expectTrue('candidate with warm-ups only: the comparison has no pass', compareAttempt(c, warmOnly).verdict === 'invalid', compareAttempt(c, warmOnly).verdict);
  // Review: an empty control against a candidate metric gave zero rows and no failure.
  expectTrue('an empty control side is rejected', has(validateRecords([], expectFor('control')), /no sample records/));
  expectTrue('an empty control side has no pass', compareAttempt([], k).verdict === 'invalid');
  // Review: a null sample became zero.
  const nulls = k.map((r) => (r.scenario === 'mount-button-500' ? { ...r, sample: { ...r.sample, actualMs: null } } : r));
  expectTrue('a null sample is rejected', has(validateRecords(nulls, expectFor('candidate')), /not a finite number/));
  const nan = k.map((r) => (r.scenario === 'modal-20' ? { ...r, sample: { ...r.sample, retainedNodes: 0.5 } } : r));
  expectTrue('a fractional count is rejected', has(validateRecords(nan, expectFor('candidate')), /is not a count/));
  const missingMetric = k.map((r) => (r.scenario === 'select-1000' ? { ...r, sample: { ...r.sample, type3WallMs: undefined } } : r));
  expectTrue('a missing metric is rejected', has(validateRecords(missingMetric, expectFor('candidate')), /type3WallMs is undefined/));
  const extra = k.map((r) => (r.scenario === 'select-1000' ? { ...r, sample: { ...r.sample, bonusMs: 1 } } : r));
  expectTrue('a metric outside the manifest is rejected', has(validateRecords(extra, expectFor('candidate')), /bonusMs is not in the manifest/));
  const noScenario = k.filter((r) => r.scenario !== 'modal-20');
  expectTrue('a scenario missing on one side is rejected', has(validateRecords(noScenario, expectFor('candidate')), /modal-20 round 1 has 0 of 6/));
  expectTrue('a scenario missing on one side has no pass', compareAttempt(c, noScenario).verdict === 'invalid');
  expectTrue('a record of the other side is rejected', has(validateRecords(k.map((r, i) => (i === 3 ? { ...r, side: 'control' } : r)), expectFor('candidate')), /side "control"/));
  expectTrue('a record without its round is rejected', has(validateRecords(k.map((r, i) => (i === 3 ? { ...r, round: undefined } : r)), expectFor('candidate')), /round undefined/));
  expectTrue('a duplicate index is rejected', has(validateRecords(k.map((r, i) => (i === 3 ? { ...r, index: 2 } : r)), expectFor('candidate')), /reported twice/));
  const short = side('candidate', { perRound: 4 });
  expectTrue('fewer measured runs per round than asked are rejected', has(validateRecords(short, expectFor('candidate')), /has 5 of 6 runs/));
  // Review: --only mount-button-500 --runs 1 --rounds 1 --warmups 0 produced a normal pair pass.
  const restricted = { runs: 1, warmups: 0, rounds: 1, only: ['mount-button-500'] };
  const reasons = gateValidity({ settings: restricted, power: AC });
  expectTrue('--only, --runs 1, --rounds 1, --warmups 0: four reasons it is not a gate verdict', reasons.length === 4, reasons.join('; '));
  expectTrue('a restricted pass exits 3 (not a gate verdict), not 0', pairExit('pass', reasons) === 3);
  expectTrue('a full pair on mains is a gate verdict', gateValidity({ settings: full, power: AC }).length === 0);
}

// ------------------------------------------------------------------------------------------------ finding 15
console.log('\nfinding 15: power and noise decide validity');
{
  expectTrue('battery throughout is not a gate verdict', has(gateValidity({ settings: full, power: ['Battery Power', 'Battery Power'] }), /not on mains/));
  expectTrue('a change of power source during the pair is not a gate verdict', has(gateValidity({ settings: full, power: ['AC Power', 'Battery Power', 'AC Power'] }), /not on mains/));
  expectTrue('an unread power source is not a gate verdict', has(gateValidity({ settings: full, power: [] }), /not read/) && has(gateValidity({ settings: full, power: [null] }), /not on mains/));
  const pass = compareAttempt(side('control'), side('candidate'));
  expectTrue('a pass on battery exits 3', pairExit(pass.verdict, gateValidity({ settings: full, power: ['Battery Power'] })) === 3);
  // Review: control 0.9 ms against candidate 70 ms was classified informational ("below resolution").
  const small = (v) => (key) => (key === 'modal-20/cyclesActualMs' ? v : 10);
  const big = compareAttempt(side('control', { value: small(0.9) }), side('candidate', { value: small(70) }));
  expectTrue('0.9 ms -> 70 ms fails', big.metrics['modal-20/cyclesActualMs'].verdict === 'fail' && big.verdict === 'fail', big.metrics['modal-20/cyclesActualMs'].verdict);
  expectTrue('below 1 ms the allowance is 10 % + 0.2 ms: 0.5 -> 0.75 is the limit', Math.abs(limitFor(K, 0.5) - 0.75) < 1e-9);
  expectTrue('below 1 ms: 0.5 -> 0.8 fails', compareAttempt(side('control', { value: (k) => (k === K ? 0.5 : 10) }), side('candidate', { value: (k) => (k === K ? 0.8 : 10) })).metrics[K].verdict === 'fail');
  expectTrue('from 1 ms the gate is the plain 10 % (no allowance): 10 -> 11.01 fails', compareAttempt(side('control'), side('candidate', { value: (k) => (k === K ? 11.01 : 10) })).metrics[K].verdict === 'fail');
  expectTrue('the informational set is the explicit list (two Select typeahead metrics)', Object.keys(INFORMATIONAL).sort().join() === 'select-1000/type3ActualMs,select-1000/type3SyncMs');
  // Review: the saved A/A gated type3SyncMs only by luck of the list; a noisy metric off the list stays gated.
  const noisy = compareAttempt(side('control', { value: (k) => (k === 'icon-300x30/wallMs' ? 2 : 10) }), side('candidate', { value: (k) => (k === 'icon-300x30/wallMs' ? 2.5 : 10) }));
  expectTrue('a noisy metric that is not on the list is gated (2.0 -> 2.5 ms fails)', noisy.metrics['icon-300x30/wallMs'].verdict === 'fail');
  // Review: candidate modal render round medians 11.3, 10.2, 9.4 ms against 9.9, 11.3, 10.7: pooled within, round 1 +14 %.
  const rv = { 1: [9.9, 11.3], 2: [11.3, 10.2], 3: [10.7, 9.4] };
  const modal = (sideIdx) => (key, round) => (key === 'modal-20/cyclesActualMs' ? rv[round][sideIdx] : 10);
  const inc = compareAttempt(side('control', { value: modal(0) }), side('candidate', { value: modal(1) }));
  const m = inc.metrics['modal-20/cyclesActualMs'];
  expectTrue('pooled within but a paired round +14.1 % is inconclusive, not pass', m.verdict === 'inconclusive' && inc.verdict === 'inconclusive', `${m.verdict}, rounds ${m.paired.map((x) => x.changePct).join('/')}`);
  expectTrue('per-round paired statistics are kept (three rounds, both medians, change)', m.paired.length === 3 && m.paired[0].control === 9.9 && m.paired[0].candidate === 11.3 && m.roundSpreadPct.candidate !== undefined);
  expectTrue('inconclusive exits 5, distinct from pass and fail', pairExit('inconclusive', []) === 5 && pairExit('pass', []) === 0 && pairExit('fail', []) === 1);
  // Bounded repeats: three inconclusive attempts stay inconclusive; a fail in any attempt is final; a later pass
  // counts only when the pooled medians of all attempts are also within.
  const att = (cv, kv, r0) => ({ control: side('control', { rounds: [r0, r0 + 1, r0 + 2], value: cv }), candidate: side('candidate', { rounds: [r0, r0 + 1, r0 + 2], value: kv }) });
  const incAtt = (r0) => att((k, r) => (k === K ? [10, 10, 10][(r - 1) % 3] : 10), (k, r) => (k === K ? [11.5, 10, 9][(r - 1) % 3] : 10), r0);
  const passAtt = (r0) => att(() => 10, () => 10, r0);
  const failAtt = (r0) => att(() => 10, (k) => (k === K ? 12 : 10), r0);
  expectTrue('three inconclusive attempts: inconclusive', pairVerdict([incAtt(1), incAtt(4), incAtt(7)]).verdict === 'inconclusive');
  expectTrue('inconclusive then pass: pass', pairVerdict([incAtt(1), passAtt(4)]).verdict === 'pass');
  expectTrue('fail then pass: fail', pairVerdict([failAtt(1), passAtt(4)]).verdict === 'fail');
  const drift = att(() => 10, (k) => (k === K ? 10.9 : 10), 1);
  const drift2 = att(() => 10, (k) => (k === K ? 11.6 : 10), 4);
  expectTrue('a repeat cannot launder a slower pooled median', pairVerdict([drift, drift2]).verdict === 'fail', pairVerdict([drift, drift2]).verdict);
}

// ------------------------------------------------------------------------------------------------ finding 17 (counts)
console.log('\nfinding 17: counts (the browser-side postconditions are checked by the smoke run)');
{
  const leak = compareAttempt(side('control'), side('candidate').map((r) => (r.scenario === 'modal-20' && r.round === 2 && r.index === 3 ? { ...r, sample: { ...r.sample, retainedNodes: 5 } } : r)));
  expectTrue('one sample retaining nodes fails retainedNodes even with an equal median', leak.metrics['modal-20/retainedNodes'].verdict === 'fail', leak.metrics['modal-20/retainedNodes'].verdict);
  const harness = readFileSync(path.join(REPO, 'agentic-plans/base-library/tools/perf/scenarios/harness.jsx'), 'utf8');
  const modalSrc = readFileSync(path.join(REPO, 'agentic-plans/base-library/tools/perf/scenarios/modal.perf.jsx'), 'utf8');
  const mountSrc = readFileSync(path.join(REPO, 'agentic-plans/base-library/tools/perf/scenarios/mount.perf.jsx'), 'utf8');
  expectTrue('harness: no CDP field defaults to zero', !/\?\?\s*0/.test(harness.slice(harness.indexOf('cdpMetrics'), harness.indexOf('cdpMetrics') + 800)));
  expectTrue('harness: mountOnce requires a postcondition and profiled work', /needs a postcondition/.test(harness) && /requireWork\('the mount'\)/.test(harness));
  expectTrue('every mount scenario passes a postcondition', (mountSrc.match(/mountOnce\(/g) ?? []).length === 7 && (mountSrc.match(/\(host\) => \{/g) ?? []).length === 7);
  expectTrue('modal: retention against the reference taken in setup, not before each run', /reference: elementCount\(\)/.test(modalSrc) && /elementCount\(\) - reference/.test(modalSrc) && !/const before = elementCount/.test(modalSrc));
}

// ------------------------------------------------------------------------------------------------ finding 16
console.log('\nfinding 16: stored results are validated and diagnostic only');
const baselineFile = path.join(REPO, 'agentic-plans/base-library/baseline/perf-2b683654.json');
const stored = (over = {}, median = () => 10) => ({
  tool: 'perf', schema: 2, mode: 'single', settings: { runs: 15, warmups: 5, rounds: 1, repeat: 1, only: [] }, facts: { power: 'AC Power' },
  metrics: Object.fromEntries(metricKeys().map((k) => [k, { median: median(k), runs: 15 }])), ...over,
});
{
  expectTrue('{} is not usable', validateStored({}).length > 0);
  expectTrue('a pair result is not usable as a baseline', has(validateStored({ ...stored(), mode: 'pair' }), /only a single or repeat/));
  expectTrue('a restricted result is not usable', has(validateStored(stored({ settings: { runs: 15, warmups: 5, only: ['modal-20'] } })), /restricted/));
  expectTrue('a short result is not usable', has(validateStored(stored({ settings: { runs: 2, warmups: 0, only: [] } })), /prescribed/));
  const noMetric = stored(); delete noMetric.metrics[K];
  expectTrue('a missing metric makes it unusable', has(validateStored(noMetric), /missing/));
  expectTrue('a non-finite median makes it unusable', has(validateStored(stored({}, (k) => (k === K ? null : 10))), /not a finite number/));
  expectTrue('the stored baseline perf-2b683654.json (schema 1) is a usable smoke reference', validateStored(JSON.parse(readFileSync(baselineFile, 'utf8'))).length === 0, validateStored(JSON.parse(readFileSync(baselineFile, 'utf8'))).join('; '));
  const cmp = compareStored({ [K]: { median: 10 } }, { [K]: { median: 10 }, 'modal-20/cyclesActualMs': { median: 10 } });
  expectTrue('an item on one side only is worse', cmp.worse.includes('modal-20/cyclesActualMs'));

  const fakeArchive = p('a.tgz');
  writeFileSync(fakeArchive, 'not used');
  const empty = writeJson(p('empty.json'), {});
  const pairDoc = writeJson(p('pair.json'), { tool: 'perf', schema: 1, mode: 'pair', settings: full, metrics: { [K]: { control: { median: 1 }, candidate: { median: 1 } } } });
  expect('--check {} is refused before measuring (was "within baseline")', run(['--archive', fakeArchive, '--out', p('o1.json'), '--check', empty]), 2, /REFUSED: baseline .* is not a usable perf result/);
  expect('--check <pair.json> is refused (was "within baseline")', run(['--archive', fakeArchive, '--out', p('o2.json'), '--check', pairDoc]), 2, /only a single or repeat result/);
  const base = writeJson(p('base.json'), stored());
  const baseSha = sha256(readFileSync(base));
  symlinkSync(base, p('base-link.json'));
  expect('--out naming the baseline through a symlink is refused', run(['--archive', fakeArchive, '--out', p('base-link.json'), '--check', base]), 2, /name the same file/);
  expectTrue('the baseline is unchanged', sha256(readFileSync(base)) === baseSha);
  expect('--out naming the archive is refused', run(['--archive', fakeArchive, '--out', fakeArchive]), 2, /--archive .* name the same file/);
  expect('--check with --only is refused (the inventory cannot be exact)', run(['--archive', fakeArchive, '--out', p('o3.json'), '--check', base, '--only', 'modal-20']), 2, /--only restricts it/);
  expect('--baseline-from is gone (informational marks are not copied)', run(['--archive', fakeArchive, '--out', p('o4.json'), '--repeat', '3', '--baseline-from', base]), 2, /removed/);
  // Offline comparison (plan 02 §1: --from <result> --check <baseline>).
  const same = writeJson(p('same.json'), stored());
  expect('--from <result> --check <baseline>: within, and labelled diagnostic', run(['--from', same, '--check', base]), 0, /DIAGNOSTIC ONLY, not a gate verdict[\s\S]*within the stored result/);
  const slower = writeJson(p('slower.json'), stored({}, (k) => (k === K ? 11.5 : 10)));
  expect('--from <slower result> --check <baseline>: worse, exit 1', run(['--from', slower, '--check', base]), 1, /WORSE THAN THE STORED RESULT[\s\S]*mount-button-500\/actualMs/);
  const partial = stored(); delete partial.metrics[K];
  expect('--from <result missing a metric> is refused', run(['--from', writeJson(p('partial.json'), partial), '--check', base]), 2, /metric mount-button-500\/actualMs missing/);
  expect('--from with --out is refused', run(['--from', same, '--check', base, '--out', p('o5.json')]), 2, /takes no --out/);
  expect('--from a schema-1 pair is refused (no per-round records)', run(['--from', pairDoc]), 2, /cannot be judged again/);
  // A stored schema-2 pair is judged again with these rules.
  const storedPair = (power, kv) => writeJson(p(`pair-${power.length}-${kv(K)}.json`), {
    tool: 'perf', schema: 2, mode: 'pair', settings: { ...full, warmups: 1 }, power: { readings: power },
    attempts: [{ rounds: [1, 2, 3], records: { control: side('control', { warmups: 1 }), candidate: side('candidate', { warmups: 1, value: kv }) } }],
  });
  expect('--from <pair with 1 warm-up>: measured but not a gate verdict (exit 3)', run(['--from', storedPair(AC, () => 10)]), 3, /NOT A GATE VERDICT[\s\S]*--warmups 1, the gate prescribes 5/);
}

// ------------------------------------------------------------------------------------------------ finding 7
console.log('\nfinding 7: the archive named is the archive measured');
{
  const lock = (integrity, version = '19.2.0') => ({ packages: { '': {}, 'node_modules/react': { version, integrity }, 'node_modules/@rankingcoach/vanguard': { version: '5.0.0', integrity: 'sha512-V' } } });
  expectTrue('same third-party versions and integrity: no difference', thirdPartyDiff(thirdParty(lock('sha512-A')), thirdParty(lock('sha512-A'))).length === 0);
  expectTrue('same version, other integrity: a difference (was invisible)', thirdPartyDiff(thirdParty(lock('sha512-A')), thirdParty(lock('sha512-B'))).length === 1);
  expectTrue('other version: a difference', thirdPartyDiff(thirdParty(lock('sha512-A')), thirdParty(lock('sha512-A', '19.2.1'))).length === 1);
  expectTrue('the archive itself is not a third-party package', !Object.keys(thirdParty(lock('x'))).some((k) => k.includes('vanguard')));
  const prov = (sha8, sha256Hex, file) => ({ archive: { sha256: sha256Hex, file }, manifest: { sha: sha8.padEnd(40, '0'), sha8 } });
  expectTrue('byte-identical archives with distinct provenance are a valid pair, said so', /byte-identical archives with distinct provenance \(control 2b683654, candidate 60eba4a5\)/.test(pairKind(prov('2b683654', 'f'.repeat(64), '/a/x.tgz'), prov('60eba4a5', 'f'.repeat(64), '/b/x.tgz'))));
  expectTrue('the same archive on both sides is an A/A', /^A\/A/.test(pairKind(prov('2b683654', 'f'.repeat(64), '/a/x.tgz'), prov('2b683654', 'f'.repeat(64), '/a/x.tgz'))));

  // Pair provenance: no manifest, or a manifest that names other bytes, is refused before anything is installed.
  const files = { 'package.json': JSON.stringify({ name: '@rankingcoach/vanguard', version: '5.0.0-rc.1' }), 'dist/index.js': 'export const real = 1;\n' };
  mkdirSync(p('packs/aaaaaaaa'), { recursive: true });
  mkdirSync(p('packs/bbbbbbbb'), { recursive: true });
  const A = makeArchive(p('packs/aaaaaaaa/v.tgz'), files);
  const B = makeArchive(p('packs/bbbbbbbb/v.tgz'), files);
  expect('pair: an archive without a pack manifest is refused', run(['--control', A, '--candidate', B, '--out', p('pair-o.json'), '--work', p('work')]), 2, /no pack manifest/);
  writeJson(p('packs/aaaaaaaa/manifest.json'), { sha: 'a'.repeat(40), sha8: 'aaaaaaaa', archive: { path: A, sha256: sha256(readFileSync(A)) } });
  writeJson(p('packs/bbbbbbbb/manifest.json'), { sha: 'b'.repeat(40), sha8: 'bbbbbbbb', archive: { path: A, sha256: sha256(readFileSync(A)) } });
  expect('pair: a manifest naming another archive file is refused', run(['--control', A, '--candidate', B, '--out', p('pair-o.json'), '--work', p('work')]), 2, /does not vouch for[\s\S]*names archive/);
  writeJson(p('packs/bbbbbbbb/manifest.json'), { sha: 'b'.repeat(40), sha8: 'bbbbbbbb', archive: { path: B, sha256: 'e'.repeat(64) } });
  expect('pair: a manifest recording other bytes is refused', run(['--control', A, '--candidate', B, '--out', p('pair-o.json'), '--work', p('work')]), 2, /records archive sha256/);

  // A cached project whose recipe matches but whose installed bytes are not the archive's is not reused (the
  // review replaced the cached candidate dist and kept the marker). Single mode without a manifest: bytes against the
  // archive itself; with a manifest, verify-install.mjs does the same (its own self-test covers it).
  mkdirSync(p('single'), { recursive: true });
  const S = realpathSync(makeArchive(p('single/v.tgz'), files));
  const sSha = sha256(readFileSync(S));
  const repoRequire = createRequire(path.join(REPO, 'package.json'));
  const v = (n) => JSON.parse(readFileSync(repoRequire.resolve(`${n}/package.json`), 'utf8')).version;
  const npm = spawnSync('npm', ['--version'], { encoding: 'utf8' }).stdout.trim();
  const recipe = { archiveSha256: sSha, archive: S, manifestSha256: null, specs: [`react@${v('react')}`, `react-dom@${v('react-dom')}`], npm, node: process.version };
  const proj = p('work/projects', `archive-nomanifest-${sSha.slice(0, 12)}`);
  const forge = (dist) => {
    const pkgDir = path.join(proj, 'node_modules/@rankingcoach/vanguard');
    mkdirSync(path.join(pkgDir, 'dist'), { recursive: true });
    writeFileSync(path.join(pkgDir, 'package.json'), files['package.json']);
    writeFileSync(path.join(pkgDir, 'dist/index.js'), dist);
    writeJson(path.join(proj, 'package-lock.json'), lock('sha512-A'));
    writeJson(path.join(proj, '.vg-perf-install.json'), { recipe });
  };
  forge(files['dist/index.js']);
  expect('a cached install with the archive bytes is reused', run(['--archive', S, '--install-only', '--work', p('work')]), 0, /install reused; archive bytes: 2 files in the archive; 0 missing, 0 different or extra/);
  forge('export const NOT_THE_ARCHIVE = 1;\n');
  expect('a cached install with other bytes and a matching marker is not reused (was "install reused")', run(['--archive', S, '--install-only', '--work', p('work')]), 4, /does not verify[\s\S]*VG_PERF_NO_NPM/);
  // The scenario directory: run.mjs removes it before copying (checked by reading the code path, the smoke run shows it).
  const src = readFileSync(path.join(REPO, 'agentic-plans/base-library/tools/perf/run.mjs'), 'utf8');
  expectTrue('the scenario directory is removed before each copy, and the optimizer cache once per run', /rmSync\(path\.join\(project\.dir, 'scenarios'\)/.test(src) && /rmSync\(path\.join\(project\.dir, '\.vite'\)/.test(src));
}

// ------------------------------------------------------------------------------------------------ gate pairs 2026-12-16
console.log('\nidentical bytes measured different (orchestrator, 2026-12-16)');
{
  // The units cover the manifest exactly once.
  const covered = Object.values(UNITS).flat();
  expectTrue('the scenario units cover the 12 scenarios exactly once', covered.length === 12 && new Set(covered).size === 12 && SCENARIOS.every((x) => covered.includes(x)));
  expectTrue('--only selects the units that hold the scenarios', unitsFor(['modal-20', 'select-1000']).join() === 'select.perf.jsx,modal.perf.jsx');
  // The failed gate pair: a two-session stretch fell on consecutive control sessions (C,K / K,C / C,K). With units,
  // no side runs more than two units in a row, and every window of four consecutive units holds both sides twice.
  const seq = [1, 2, 3].flatMap((r) => Object.keys(UNITS).flatMap((_, u) => unitOrder(r, u)));
  let streak = 1;
  let maxRun = 1;
  for (let i = 1; i < seq.length; i++) { streak = seq[i] === seq[i - 1] ? streak + 1 : 1; maxRun = Math.max(maxRun, streak); }
  expectTrue('no side runs more than two units in a row over three rounds', maxRun === 2, `longest run ${maxRun}`);
  const windows = seq.slice(0, -3).map((_, i) => seq.slice(i, i + 4).filter((x) => x === 'control').length);
  expectTrue('every four consecutive units hold two of each side', windows.every((n) => n === 2), windows.join(','));
  const per = { control: 0, candidate: 0 };
  seq.forEach((x, i) => { per[x] += i; });
  // 5 units per round: the sums of positions over 30 slots differ by one (mean positions 14.47 and 14.53).
  expectTrue('both sides have nearly the same mean position (a linear drift cancels to 1/15 of a unit)', Math.abs(per.control - per.candidate) <= 1, JSON.stringify(per));
  // Byte-identical sides that differ: a harness difference, never "slower", never a pass.
  expectTrue('identical bytes + fail: exit 6, "harness-difference"', pairExit('fail', [], true) === 6 && pairWord('fail', [], true) === 'harness-difference');
  expectTrue('identical bytes + inconclusive: exit 6', pairExit('inconclusive', [], true) === 6);
  expectTrue('identical bytes + pass: exit 0', pairExit('pass', [], true) === 0);
  expectTrue('distinct bytes + fail: still exit 1 (a real regression stays "slower")', pairExit('fail', [], false) === 1 && pairWord('fail', [], false) === 'fail');
  // A/A reference.
  const facts = { node: 'v24', cpu: 'M', cores: 10, chromium: { revision: '1' } };
  const now = new Date('2026-12-16T05:00:00Z');
  const aa = (o = {}) => ({ tool: 'perf', schema: 2, mode: 'pair', verdict: 'pass', gate: true, measured: '2026-12-16T04:00:00Z', tool_fingerprint: 'F', facts,
    control: { archive: { sha256: 'a' }, fresh: true }, candidate: { archive: { sha256: 'a' }, fresh: true }, ...o });
  const ctx = { controlSha256: 'a', fingerprint: 'F', facts, now };
  expectTrue('a passing fresh A/A of the control, same tool and machine, is a usable reference', validateAaReference(aa(), ctx).length === 0, validateAaReference(aa(), ctx).join('; '));
  expectTrue('an A/A that did not pass is not', validateAaReference(aa({ verdict: 'harness-difference', gate: true }), ctx).length > 0);
  expectTrue('an A/A of another archive is not', validateAaReference(aa({ control: { archive: { sha256: 'b' }, fresh: true }, candidate: { archive: { sha256: 'b' }, fresh: true } }), ctx).length > 0);
  expectTrue('an A/A with a reused project is not', has(validateAaReference(aa({ candidate: { archive: { sha256: 'a' }, fresh: false } }), ctx), /fresh/));
  expectTrue('an A/A of another tool version is not', has(validateAaReference(aa({ tool_fingerprint: 'G' }), ctx), /fingerprint/));
  expectTrue('an A/A older than 24 h is not', has(validateAaReference(aa({ measured: '2026-12-15T04:00:00Z' }), ctx), /24 h/));
  expectTrue('a control/candidate pair (not an A/A) is a reference of nothing', validateAaReference(aa({ candidate: { archive: { sha256: 'b' }, fresh: true } }), ctx).length > 0);
  const ls = loadSummary([{ load1: 4, foreignCpu: 10 }, { load1: 6, foreignCpu: 30 }]);
  expectTrue('load is summarised per unit (mean and maximum)', ls.load1Mean === 5 && ls.foreignCpuMax === 30 && ls.foreignCpuMean === 20);
  // The stored failed pair of 2026-12-16 is judged again: a harness difference, exit 6 (skipped when the file is absent).
  const failed = path.join(process.env.HOME, 'Projects/vanguard-packs/.work/perf/logs/gate-pair-2b683654-60eba4a5.json');
  if (existsSync(failed)) expect('the stored byte-identical pair that "failed" is a harness difference', run(['--from', failed]), 6, /HARNESS DIFFERENCE/);
  const fakeArchive = p('a.tgz');
  expect('--aa applies to pair mode only', run(['--archive', fakeArchive, '--out', p('o6.json'), '--aa', p('base.json')]), 2, /--aa applies to pair mode/);
}

finish('perf');
