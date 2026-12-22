// perf self-test (review m0-part2a findings 6, 7, 15, 16, 17; review m0-part2c findings 9, 10, 11, 12, 29, 30, 35):
// `node _selftest/perf.selftest.mjs`.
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
  SCHEMA, expectedUnits, expectedPowerLabels, thirdPartyDigest, validatePairResult, unitName,
} from '../perf/core.mjs';
import * as checks from '../perf/scenarios/checks.mjs';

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
  expectTrue('a later attempt that fails by itself makes the pair fail', pairVerdict([drift, drift2]).verdict === 'fail', pairVerdict([drift, drift2]).verdict);
  // Review m0-part2c audit: the case above fails as an individual attempt already. Here neither attempt fails on its
  // own (the first is inconclusive, the second passes), and only the pooled medians over both are slower:
  // control 16 x 10 + 14 x 12 (median 10, limit 11), candidate 15 x 11 + 15 x 13.2/13.3 (median 12.1).
  const perRound = (rows) => (k, r) => (k === K ? rows[(r - 1) % 3] : 10);
  const byIndex = (rows) => (k, r, i) => (k === K ? rows[(r - 1) % 3][i - 1] : 10); // index 1..5 = measured runs
  const A = { control: side('control', { rounds: [1, 2, 3], value: byIndex([[10, 10, 10, 10, 10], [10, 10, 10, 10, 12], [12, 12, 12, 12, 12]]) }),
    candidate: side('candidate', { rounds: [1, 2, 3], value: byIndex([[11, 11, 11, 11, 11], [11, 11, 11, 13.2, 13.2], [13.3, 13.3, 13.3, 13.3, 13.3]]) }) };
  const B = { control: side('control', { rounds: [4, 5, 6], value: byIndex([[10, 10, 10, 10, 10], [10, 10, 12, 12, 12], [12, 12, 12, 12, 12]]) }),
    candidate: side('candidate', { rounds: [4, 5, 6], value: byIndex([[11, 11, 11, 11, 11], [11, 11, 13.2, 13.2, 13.2], [13.2, 13.2, 13.2, 13.2, 13.2]]) }) };
  const ja = compareAttempt(A.control, A.candidate);
  const jb = compareAttempt(B.control, B.candidate);
  const pooledOnly = pairVerdict([A, B]);
  expectTrue('pooled-only: attempt 1 inconclusive, attempt 2 pass on their own', ja.verdict === 'inconclusive' && jb.verdict === 'pass', `${ja.verdict}, ${jb.verdict}`);
  expectTrue('pooled-only: the pooled medians over both attempts are slower, so the pair fails', pooledOnly.verdict === 'fail' && pooledOnly.pooled.failed.includes(K), `${pooledOnly.verdict} ${pooledOnly.pooled.failed}`);
  void perRound;
}

// ------------------------------------------------------------------------------------------------ finding 17 (counts)
console.log('\nfinding 17: counts (the browser-side postconditions are under "finding 12" below, in jsdom)');
{
  const leak = compareAttempt(side('control'), side('candidate').map((r) => (r.scenario === 'modal-20' && r.round === 2 && r.index === 3 ? { ...r, sample: { ...r.sample, retainedNodes: 5 } } : r)));
  expectTrue('one sample retaining nodes fails retainedNodes even with an equal median', leak.metrics['modal-20/retainedNodes'].verdict === 'fail', leak.metrics['modal-20/retainedNodes'].verdict);
}

// ------------------------------------------------------------------------------------------------ finding 16
console.log('\nfinding 16: stored results are validated and diagnostic only');
const baselineFile = path.join(REPO, 'agentic-plans/base-library/baseline/perf-2b683654.json');
const stored = (over = {}, median = () => 10) => ({
  tool: 'perf', schema: 2, mode: 'single', settings: { runs: 15, warmups: 5, rounds: 1, repeat: 1, only: [] }, facts: { power: 'AC Power' },
  metrics: Object.fromEntries(metricKeys().map((k) => [k, { median: median(k), max: median(k), runs: 15 }])), ...over,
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
  expect('--out naming the baseline through a symlink is refused', run(['--archive', fakeArchive, '--out', p('base-link.json'), '--check', base]), 2, /--out .* exists/);
  expectTrue('the baseline is unchanged', sha256(readFileSync(base)) === baseSha);
  expect('--out naming the archive is refused', run(['--archive', fakeArchive, '--out', fakeArchive]), 2, /--out .* exists/);
  expect('--check with --only is refused (the inventory cannot be exact)', run(['--archive', fakeArchive, '--out', p('o3.json'), '--check', base, '--only', 'modal-20']), 2, /--only restricts it/);
  expect('--baseline-from is gone (informational marks are not copied)', run(['--archive', fakeArchive, '--out', p('o4.json'), '--repeat', '3', '--baseline-from', base]), 2, /removed/);
  // Offline comparison (plan 02 §1: --from <result> --check <baseline>).
  const same = writeJson(p('same.json'), stored());
  expect('--from <result> --check <baseline>: within, and labelled diagnostic', run(['--from', same, '--check', base]), 7, /DIAGNOSTIC ONLY, not a gate verdict[\s\S]*within the stored result/);
  const slower = writeJson(p('slower.json'), stored({}, (k) => (k === K ? 11.5 : 10)));
  expect('--from <slower result> --check <baseline>: worse, exit 1', run(['--from', slower, '--check', base]), 1, /WORSE THAN THE STORED RESULT[\s\S]*mount-button-500\/actualMs/);
  const partial = stored(); delete partial.metrics[K];
  expect('--from <result missing a metric> is refused', run(['--from', writeJson(p('partial.json'), partial), '--check', base]), 2, /metric mount-button-500\/actualMs missing/);
  expect('--from with --out is refused', run(['--from', same, '--check', base, '--out', p('o5.json')]), 2, /takes no --out/);
  expect('--from a schema-1 pair: a replay that does not validate (exit 3)', run(['--from', pairDoc]), 3, /does not validate[\s\S]*schema 1/);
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
  expect('a cached install with the archive bytes is reused (install only: exit 7, nothing measured)', run(['--archive', S, '--install-only', '--work', p('work')]), 7, /install reused; archive bytes: 2 files in the archive; 0 missing, 0 different or extra/);
  forge('export const NOT_THE_ARCHIVE = 1;\n');
  expect('a cached install with other bytes and a matching marker is not reused (was "install reused")', run(['--archive', S, '--install-only', '--work', p('work')]), 4, /does not verify[\s\S]*VG_PERF_NO_NPM/);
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
  const ls = loadSummary([{ load1: 4, foreignCpu: 10 }, { load1: 6, foreignCpu: 30 }]);
  expectTrue('load is summarised per unit (mean and maximum)', ls.load1Mean === 5 && ls.foreignCpuMax === 30 && ls.foreignCpuMean === 20);
  // The stored failed pair of 2026-12-16 (schema 2) is replayed: it no longer validates, and a replay exits 3.
  // A schema-2 pair (the shape of the stored pair of 2026-12-16), built here so that the case never depends on a file
  // outside the repository (review m0-part2d-a: under another HOME the case was skipped, 149 instead of 150).
  const schema2 = writeJson(p('schema2-pair.json'), { tool: 'perf', schema: 2, mode: 'pair', settings: full, power: { readings: AC }, attempts: [{ rounds: [1, 2, 3], records: { control: side('control'), candidate: side('candidate') } }] });
  expect('a stored schema-2 pair does not validate; replay exits 3', run(['--from', schema2]), 3, /DIAGNOSTIC REPLAY[\s\S]*schema 2/);
  const fakeArchive = p('a.tgz');
  expect('--aa applies to pair mode only', run(['--archive', fakeArchive, '--out', p('o6.json'), '--aa', p('base.json')]), 2, /--aa applies to pair mode/);
}

// ================================================================================================ review m0-part2c
// A complete schema-3 pair result, built the way run.mjs builds one (unit runs in the prescribed order, a session id
// per unit run on every record, power before and after every unit run, two install receipts), so that every mutation
// below removes exactly one thing.
const HEX = (c) => c.repeat(64);
const sideReceipt = (name, sha8, archiveSha, tpDigest, o = {}) => ({
  archive: { file: `/packs/${sha8}/v.tgz`, sha256: archiveSha, bytes: 5966614 },
  manifest: { file: `/packs/${sha8}/manifest.json`, sha256: HEX('d'), sha: sha8.padEnd(40, '0'), sha8 },
  project: `/work/projects/${name}-${sha8}`, fresh: true, installedAt: name === 'control' ? '2026-12-16T03:59:52.000Z' : '2026-12-16T03:59:53.000Z', lockSha256: HEX('e'),
  verifyInstall: { ok: true, tool: 'verify-install.mjs', detail: 'PASS' }, thirdPartyDigest: tpDigest, ...o,
});
const FACTS = { node: 'v24.14.1', cpu: 'Apple M', cores: 10, chromium: { browserVersion: '141.0', revision: '1234', build: 'chromium-headless-shell' }, power: 'AC Power' };
const FP = HEX('f');
/**
 * value(side, key, round, index) for every sample; attempts: number of attempts (rounds 1..3, 4..6, ...).
 * candidateSha8 '2b683654' (same provenance) makes an A/A.
 */
const AA_RECEIPT = { file: '/logs/gate-aa.json', sha256: HEX('b'), measured: '2026-12-16T03:00:00.000Z', problems: [] };
function makePair({ attempts = 1, value = () => 10, candidateSha8 = '2b683654', settings = {}, power = 'AC Power', aaRef = AA_RECEIPT, mutate } = {}) {
  const st = { warmups: 5, runs: 15, rounds: 3, repeat: 1, tolerancePct: 10, only: [], ...settings };
  const per = st.runs / st.rounds;
  const sc = st.only.length ? SCENARIOS.filter((x) => st.only.includes(x)) : SCENARIOS;
  // One time window, as run.mjs writes it: power start, the two installs, measured, the unit runs, final check, end.
  let clock = Date.parse('2026-12-16T03:59:50.000Z');
  const tick = () => new Date((clock += 1000)).toISOString();
  const atts = [];
  const log = [{ when: 'start', at: tick(), power }];
  tick(); tick(); tick(); // 03:59:52 control installed, 03:59:53 candidate installed, 03:59:54 measured
  for (let a = 0; a < attempts; a++) {
    const rounds = Array.from({ length: st.rounds }, (_, r) => a * st.rounds + r + 1);
    const units = [];
    const records = { control: [], candidate: [] };
    for (const r of rounds) {
      for (const u of expectedUnits(r, sc)) {
        const session = `${u.side}-r${u.round}-${unitName(u.unit)}-session`;
        log.push({ when: `before ${u.side} round ${u.round} ${unitName(u.unit)}`, at: tick(), power });
        units.push({ ...u, session, startedAt: tick(), seconds: 3 });
        for (const scen of UNITS[u.unit].filter((x) => sc.includes(x))) {
          for (let index = 0; index < st.warmups + per; index++) {
            const sample = Object.fromEntries(Object.entries(MANIFEST[scen]).map(([m, kind]) => [m, kind === 'count' ? 0 : value(u.side, `${scen}/${m}`, r, index)]));
            records[u.side].push({ scenario: scen, side: u.side, round: r, session, warmup: index < st.warmups, index, sample });
          }
        }
        log.push({ when: `after ${u.side} round ${u.round} ${unitName(u.unit)}`, at: tick(), power });
      }
    }
    atts.push({ attempt: a + 1, rounds, units, records });
  }
  const finalIdentityCheck = { checkedAt: tick(), projects: ['control', 'candidate'], ok: true };
  log.push({ when: 'end', at: tick(), power });
  const tp = HEX('7');
  const doc = {
    tool: 'perf', schema: SCHEMA, mode: 'pair', measured: '2026-12-16T03:59:54.000Z', entry: 'compatible', settings: st, tool_fingerprint: FP, facts: { ...FACTS }, finalIdentityCheck,
    control: sideReceipt('control', '2b683654', HEX('a'), tp), candidate: sideReceipt('candidate', candidateSha8, HEX('a'), tp),
    power: { readings: log.map((x) => x.power), log }, attempts: atts,
  };
  if (candidateSha8 === '2b683654') doc.candidate.archive.file = doc.control.archive.file;
  doc.pair = { kind: pairKind(doc.control, doc.candidate), thirdPartyIdentical: true };
  const v = pairVerdict(atts.map((x) => x.records), sc);
  const reasons = gateValidity({ settings: st, power: doc.power.readings });
  const isAA = doc.pair.kind.startsWith('A/A');
  doc.aaReference = isAA ? 'this pair is an A/A' : aaRef;
  if (!isAA && !(aaRef && !aaRef.problems?.length)) reasons.push('no passing A/A reference');
  const identical = doc.control.archive.sha256 === doc.candidate.archive.sha256;
  Object.assign(doc, {
    identicalBytes: identical, measuredVerdict: v.verdict, attemptVerdicts: v.attempts.map((x) => x.verdict), notAGateVerdict: reasons,
    gate: !reasons.length && v.verdict !== 'invalid', verdict: pairWord(v.verdict, reasons, identical), metrics: v.attempts.at(-1).metrics,
  });
  mutate?.(doc);
  return JSON.parse(JSON.stringify(doc));
}
const valid = (doc) => validatePairResult(doc).problems;

console.log('\nreview m0-part2c finding 9: a stored pair is validated as a whole; a replay is diagnostic');
{
  const good = makePair();
  expectTrue('a complete fixture pair validates and reads pass', valid(good).length === 0 && validatePairResult(good).verdict.verdict === 'pass', valid(good).slice(0, 3).join('; '));
  // The review's fixture: nominal 15/5/3, one attempt with rounds [1], indices 0-9, one AC reading, no receipts.
  const oneRound = { tool: 'perf', schema: SCHEMA, mode: 'pair', settings: { runs: 15, warmups: 5, rounds: 3, only: [] }, power: { readings: ['AC Power'] },
    attempts: [{ rounds: [1], records: { control: side('control', { rounds: [1], warmups: 5, perRound: 5 }), candidate: side('candidate', { rounds: [1], warmups: 5, perRound: 5 }) } }] };
  expectTrue('the one-round stored pair does not validate (rounds derived from the settings)', has(valid(oneRound), /rounds \[1\], expected \[1,2,3\]/), valid(oneRound).slice(0, 3).join('; '));
  const f1 = writeJson(p('c9-one-round.json'), oneRound);
  expect('replay of the one-round pair: exit 3, not 0 (was "attempts: 1 pass", exit 0)', run(['--from', f1]), 3, /DIAGNOSTIC REPLAY[\s\S]*does not validate/);
  expect('replay of a complete passing pair: exit 3, never 0 (a replay is not a gate verdict)', run(['--from', writeJson(p('c9-good.json'), good)]), 3, /validate and read "pass"[\s\S]*exits 3, not a gate verdict/);
  expectTrue('repeated round ids across attempts are refused', has(valid(makePair({ attempts: 2, value: (sd, k, r, i) => (k === K && sd === 'candidate' && r === 1 && i >= 5 ? 12 : 10), mutate: (d) => { d.attempts[1].rounds = [1, 2, 3]; } })), /attempt 2: rounds \[1,2,3\], expected \[4,5,6\]/));
  expectTrue('a fourth attempt is refused', has(valid(makePair({ attempts: 4 })), /4 attempts; 1 to 3 expected/));
  expectTrue('a unit run listed out of order is refused', has(valid(makePair({ mutate: (d) => { const u = d.attempts[0].units; [u[0], u[1]] = [u[1], u[0]]; } })), /unit run 0/));
  expectTrue('samples relabelled from another unit run are refused (session ids)', has(valid(makePair({ mutate: (d) => { for (const r of d.attempts[0].records.control) if (r.round === 2) r.session = d.attempts[0].units[0].session; } })), /do not belong to the unit run/));
  expectTrue('a missing power reading is refused', has(valid(makePair({ mutate: (d) => { d.power.log.splice(3, 1); d.power.readings.splice(3, 1); } })), /power log has/));
  expectTrue('a power reading out of order is refused', has(valid(makePair({ mutate: (d) => { d.power.log[5].at = '2026-12-16T03:00:00.000Z'; } })), /out of order/));
  expectTrue('a missing install receipt is refused', has(valid(makePair({ mutate: (d) => { delete d.candidate.verifyInstall; } })), /candidate: no passing verify-install/));
  expectTrue('a missing pack manifest receipt is refused', has(valid(makePair({ mutate: (d) => { d.control.manifest = null; } })), /control: pack manifest receipt/));
  expectTrue('a pass that went on to a second attempt breaks the stopping rule', has(valid(makePair({ attempts: 2 })), /attempt 1 was pass, yet the run went on/));
  const incon = (sd, k, r, i) => (k === K && sd === 'candidate' && r % 3 === 1 && i >= 5 ? 11.5 : 10);
  expectTrue('one inconclusive attempt on mains with no repeat breaks the stopping rule', has(valid(makePair({ attempts: 1, value: incon })), /stopped after an inconclusive attempt 1 of 3/));
  expectTrue('three inconclusive attempts validate (inconclusive)', valid(makePair({ attempts: 3, value: incon })).length === 0 && validatePairResult(makePair({ attempts: 3, value: incon })).verdict.verdict === 'inconclusive');
  expectTrue('a recorded verdict that is not the recomputed one is refused', has(valid(makePair({ mutate: (d) => { d.measuredVerdict = 'pass'; d.verdict = 'pass'; d.attempts[0].records.candidate.forEach((r) => { if (r.scenario === 'mount-button-500' && !r.warmup) r.sample.actualMs = 12; }); } })), /recorded verdict "pass", recomputed fail/));
  expectTrue('a recorded median that is not the recomputed one is refused', has(valid(makePair({ mutate: (d) => { d.metrics[K].candidate.median = 9; } })), /metric mount-button-500\/actualMs: recorded/));
  expectTrue('a restricted pair must say so (missing reason refused)', has(valid(makePair({ settings: { runs: 3, rounds: 3, warmups: 1 }, mutate: (d) => { d.notAGateVerdict = []; d.gate = true; } })), /missing from notAGateVerdict/));
}

console.log('\nreview m0-part2c finding 10: an A/A reference is a complete live result');
{
  const ctx = { controlSha256: HEX('a'), fingerprint: FP, facts: FACTS, now: new Date('2026-12-16T05:00:00Z') };
  const aa = makePair();
  expectTrue('a complete passing fixture A/A is a usable reference', validateAaReference(aa, ctx).length === 0, validateAaReference(aa, ctx).slice(0, 3).join('; '));
  // The review's header: matching hashes, fresh, recent, machine fields, fingerprint, pass, gate; no measurements.
  const header = { tool: 'perf', schema: SCHEMA, mode: 'pair', verdict: 'pass', gate: true, measured: '2026-12-16T04:00:00.000Z', tool_fingerprint: FP, facts: { ...FACTS, chromium: null },
    control: { archive: { sha256: HEX('a') }, fresh: true }, candidate: { archive: { sha256: HEX('a') }, fresh: true } };
  expectTrue('an A/A header with no measurements is refused (was accepted)', validateAaReference(header, { ...ctx, facts: { ...FACTS, chromium: null } }).length > 0);
  expectTrue('an A/A without browser identity is refused (null no longer matches null)', has(validateAaReference(makePair({ mutate: (d) => { d.facts.chromium = null; } }), { ...ctx, facts: { ...FACTS, chromium: null } }), /browser identity missing/));
  expectTrue('the current run without browser identity cannot use any A/A', has(validateAaReference(aa, { ...ctx, facts: { ...FACTS, chromium: null } }), /browser of this run is not identified/));
  expectTrue('an A/A whose retained metric was changed is refused', validateAaReference(makePair({ mutate: (d) => { d.attempts[0].records.candidate.find((r) => r.scenario === 'modal-20' && !r.warmup).sample.retainedNodes = 3; } }), ctx).length > 0);
  expectTrue('an A/A whose verdict word was changed is refused', has(validateAaReference(makePair({ value: (sd, k) => (sd === 'candidate' && k === K ? 12 : 10), mutate: (d) => { d.verdict = 'pass'; d.gate = true; } }), ctx), /verdict "pass", recomputed harness-difference/));
  expectTrue('both sides in one project directory are refused', has(validateAaReference(makePair({ mutate: (d) => { d.candidate.project = d.control.project; } }), ctx), /same project directory/));
  expectTrue('a pair of distinct provenance is not an A/A', has(validateAaReference(makePair({ candidateSha8: '60eba4a5' }), ctx), /not an A\/A/));
  expectTrue('an A/A not installed fresh is refused', has(validateAaReference(makePair({ mutate: (d) => { d.candidate.fresh = false; } }), ctx), /not installed fresh/));
  expectTrue('an A/A of another archive is refused', has(validateAaReference(aa, { ...ctx, controlSha256: HEX('b') }), /the control is/));
  expectTrue('an A/A of another tool version is refused', has(validateAaReference(aa, { ...ctx, fingerprint: HEX('0') }), /fingerprint/));
  expectTrue('an A/A older than 24 h is refused', has(validateAaReference(aa, { ...ctx, now: new Date('2026-12-17T05:00:00Z') }), /24 h/));
  expectTrue('an A/A on battery is refused (not a gate verdict)', validateAaReference(makePair({ power: 'Battery Power' }), ctx).length > 0);
}

console.log('\nreview m0-part2c finding 11: third parties and measured imports');
{
  const lock = (nested, other = {}) => ({ packages: { '': {}, 'node_modules/@rankingcoach/vanguard': { version: '5' }, ...(nested ? { 'node_modules/@rankingcoach/vanguard/node_modules/foo': nested } : {}), 'node_modules/bar': { version: '1.0.0', integrity: null, resolved: 'file:../a', ...other } } });
  const d = (a, b) => thirdPartyDiff(thirdParty(a), thirdParty(b));
  expectTrue('a nested dependency of another version is a difference (was dropped)', d(lock({ version: '1.0.0', integrity: 'sha512-A' }), lock({ version: '2.0.0', integrity: 'sha512-A' })).length === 1);
  expectTrue('a nested dependency of another integrity is a difference', d(lock({ version: '1.0.0', integrity: 'sha512-A' }), lock({ version: '1.0.0', integrity: 'sha512-B' })).length === 1);
  expectTrue('a nested dependency on one side only is a difference', d(lock({ version: '1.0.0', integrity: 'sha512-A' }), lock(null)).length === 1);
  expectTrue('null integrity with another resolved location is a difference (was equal)', d(lock(null), lock(null, { resolved: 'file:../b' })).length === 1);
  expectTrue('two local links to different places are a difference', d(lock(null, { link: true, resolved: '../x' }), lock(null, { link: true, resolved: '../y' })).length === 1);
  expectTrue('the archive entry itself is still excluded', !Object.keys(thirdParty(lock(null))).includes('node_modules/@rankingcoach/vanguard'));
  expectTrue('the third-party digest changes with a nested difference', thirdPartyDigest(thirdParty(lock({ version: '1' }))) !== thirdPartyDigest(thirdParty(lock({ version: '2' }))));
  expect('--entry is removed (an unchecked alias of the measured imports)', run(['--archive', p('a.tgz'), '--out', p('c11-o.json'), '--entry', '@other/{name}']), 2, /--entry was removed/);
  const cfg = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(path.join(REPO, 'agentic-plans/base-library/tools/perf/vitest.config.mjs'))})`],
    { encoding: 'utf8', env: { ...process.env, VG_PERF_PROJECT: dir, VG_PERF_SAMPLES: p('x.ndjson'), VG_PERF_ENTRY: '@other/{name}' } });
  expectTrue('the Vitest config refuses VG_PERF_ENTRY', cfg.status !== 0 && /VG_PERF_ENTRY was removed/.test(cfg.stderr), cfg.stderr.slice(-200));
}

console.log('\nreview m0-part2c finding 12: postconditions fail on reduced-work components (jsdom)');
{
  const { JSDOM } = createRequire(path.join(REPO, 'package.json'))('jsdom');
  const doc = (html) => { const w = new JSDOM(`<!doctype html><body>${html}</body>`).window; return { w, root: w.document.body }; };
  const geometry = (i) => `<path d="M${i} ${i}h${i + 1}v${i + 2}z"/>`;
  const icons = (svg) => Array.from({ length: 300 }, (_, i) => `<span data-slot="icon">${svg(i)}</span>`).join('');
  expectTrue('300 glyphs, one geometry per name, 30 names: no problem', checks.glyphChecks(doc(icons((i) => `<svg>${geometry(i % 30)}</svg>`)).root, 300).length === 0);
  expectTrue('300 empty SVG elements fail (were accepted)', checks.glyphChecks(doc(icons(() => '<svg></svg>')).root, 300).length > 0);
  expectTrue('the same glyph for every name fails', checks.glyphChecks(doc(icons(() => `<svg>${geometry(1)}</svg>`)).root, 300).length > 0);
  expectTrue('a degenerate path (d="") fails', checks.glyphChecks(doc(icons(() => '<svg><path d=""/></svg>')).root, 300).length > 0);
  const names = Object.fromEntries(checks.ICON_NAMES.map((n) => [n, n]));
  expectTrue('the 30 icon names are pinned and found in IconNames', checks.ICON_NAMES.length === 30 && checks.iconNameChecks(names).length === 0);
  const reordered = Object.fromEntries(['other-1', 'other-2', ...checks.ICON_NAMES.slice(2)].map((n) => [n, n]));
  expectTrue('an enumeration without two pinned names fails (no silent swap of the icons measured)', has(checks.iconNameChecks(reordered), /lacks hamburger-menu, search/));
  const cols = ['A', 'B'];
  const rows = Array.from({ length: 200 }, (_, i) => [`n${i}`, String(i)]);
  const table = (rs, cells = (r) => r) => `<table><thead><tr><th>A</th><th>B</th></tr></thead><tbody>${rs.map((r) => `<tr>${cells(r).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  expectTrue('a complete table: no problem', checks.tableChecks(doc(table(rows)).root, cols, rows).length === 0);
  const firstFull = rows.map((r, i) => (i === 0 ? r : [r[0]]));
  expectTrue('rows without their cells (only the first full) fail (were accepted)', checks.tableChecks(doc(table(firstFull)).root, cols, rows).length > 0);
  const desc = [...rows].reverse();
  const swapped = [rows[199], ...rows.slice(1, 199), rows[0]];
  expectTrue('a "sort" that swaps only the first and last row fails', checks.tableChecks(doc(table(swapped)).root, cols, desc).length > 0);
  expectTrue('a real reverse sort passes', checks.tableChecks(doc(table(desc)).root, cols, desc).length === 0);
  const opt = (style, parent = '') => { const { w, root } = doc(`<div role="listbox" style="${parent}"><div role="option" style="${style}">alpha</div></div>`); w.HTMLElement.prototype.getBoundingClientRect = () => ({ width: 100, height: 20 }); return { w, el: root.querySelector('[role="option"]') }; };
  const vis = (o) => checks.visibleChecks(o.el, o.w);
  expectTrue('a visible option: no problem', vis(opt('color: rgb(0, 0, 0)')).length === 0);
  expectTrue('a transparent option fails (was accepted)', vis(opt('color: transparent')).length > 0);
  expectTrue('an option in a list with opacity 0 fails', vis(opt('color: black', 'opacity: 0')).length > 0);
  expectTrue('a hidden option fails', vis(opt('visibility: hidden')).length > 0);
  const nobox = opt('color: black'); nobox.w.HTMLElement.prototype.getBoundingClientRect = () => ({ width: 0, height: 0 });
  expectTrue('an option without a box fails', vis(nobox).length > 0);
  const st = doc('<button style="color: red">x</button>');
  const before = checks.styleSnapshot([st.root.querySelector('button')], st.w);
  expectTrue('a step that changed no computed style of the probes fails (an unrelated recalculation was accepted)', checks.styleChangedChecks(before, checks.styleSnapshot([st.root.querySelector('button')], st.w), 'look').length > 0);
  st.root.querySelector('button').style.color = 'blue';
  expectTrue('a step that changed a probe\'s computed style passes', checks.styleChangedChecks(before, checks.styleSnapshot([st.root.querySelector('button')], st.w), 'look').length === 0);
  expectTrue('a missing CDP field fails', checks.cdpChecks({ RecalcStyleDuration: 1, LayoutDuration: 1, RecalcStyleCount: 1 }).length === 1);
  expectTrue('no profiled commit fails', checks.workChecks(0, 0, 'mount').length === 1 && checks.workChecks(1, 2.5, 'mount').length === 0);
}

console.log('\nreview m0-part2c finding 35: decisions on raw values; the stored comparison gates a count maximum');
{
  const at = compareAttempt(side('control', { value: () => 1 }), side('candidate', { value: (k) => (k === K ? 1.1004 : 1) }));
  expectTrue('1.000 -> 1.1004 ms (+10.04 %) fails (rounded to 1.100 it passed)', at.metrics[K].verdict === 'fail' && at.metrics[K].candidate.median === 1.1004, `${at.metrics[K].verdict} ${at.metrics[K].candidate.median}`);
  const at2 = compareAttempt(side('control', { value: () => 1 }), side('candidate', { value: (k) => (k === K ? 1.0996 : 1) }));
  expectTrue('1.000 -> 1.0996 ms (+9.96 %) passes', at2.metrics[K].verdict === 'pass');
  const m = (f) => Object.fromEntries(metricKeys().map((k) => [k, { median: 1, max: 1, runs: 15, ...f(k) }]));
  const leak = compareStored(m((k) => (k === 'modal-20/retainedNodes' ? { median: 0, max: 1 } : {})), m((k) => (k === 'modal-20/retainedNodes' ? { median: 0, max: 0 } : {})));
  expectTrue('stored comparison: retainedNodes maximum 0 -> 1 with median 0 is worse (was "within")', leak.worse.includes('modal-20/retainedNodes'));
}

console.log('\nreview m0-part2c findings 29, 30: --out is a new file; no earlier result survives under its name');
{
  const old = writeJson(p('c29-old.json'), { tool: 'perf', verdict: 'pass', old: true });
  const oldSha = sha256(readFileSync(old));
  expect('an existing --out is refused before anything runs', run(['--archive', p('a.tgz'), '--out', old]), 2, /--out .* exists/);
  expectTrue('the earlier file is untouched', sha256(readFileSync(old)) === oldSha);
  mkdirSync(p('c30/pack'), { recursive: true });
  const arch = makeArchive(p('c30/pack/v.tgz'), { 'package.json': JSON.stringify({ name: '@rankingcoach/vanguard', version: '5.0.0-rc.1' }) });
  const man = writeJson(p('c30/pack/manifest.json'), { sha: '0'.repeat(40), sha8: '00000000', archive: { path: arch, sha256: sha256(readFileSync(arch)) } });
  const manSha = sha256(readFileSync(man));
  expect('--out naming the implicit manifest beside the archive is refused (was not)', run(['--archive', arch, '--out', man, '--work', p('c30/work')]), 2, /--out .* exists/);
  expectTrue('the manifest is untouched', sha256(readFileSync(man)) === manSha);
  symlinkSync(p('c30/nowhere.json'), p('c30/dangling.json'));
  expect('a dangling symlink as --out is refused (writing would create its target)', run(['--archive', arch, '--out', p('c30/dangling.json')]), 2, /--out .* exists/);
}

// ================================================================================================ review m0-part2d-a
console.log('\nreview m0-part2d-a finding 15: work is present when it is stamped; every probe changes');
{
  const { JSDOM } = createRequire(path.join(REPO, 'package.json'))('jsdom');
  const doc = (html) => { const w = new JSDOM(`<!doctype html><body>${html}</body>`).window; return { w, root: w.document.body }; };
  // Audit: the empty-path case repeated one icon. Thirty DIFFERENT move-only paths keep uniqueness satisfied, so only
  // the drawing guard can catch them (the reviewer's "M0 1" .. "M29 1" fixture).
  const moveOnly = doc(Array.from({ length: 300 }, (_, i) => `<span data-slot="icon"><svg><path d="M${i % 30} 1"/></svg></span>`).join(''));
  expectTrue('30 distinct move-only paths draw nothing: glyphChecks fails (was 0 problems)', checks.glyphChecks(moveOnly.root, 300).length > 0);
  expectTrue('30 distinct move-only paths do not stop the icon timer (glyphsDrawn false)', checks.glyphsDrawn(moveOnly.root, 300) === false);
  const drawn = doc(Array.from({ length: 300 }, (_, i) => `<span data-slot="icon"><svg><path d="M${i % 30} 1l2 2z"/></svg></span>`).join(''));
  expectTrue('drawing paths stop the timer and pass', checks.glyphsDrawn(drawn.root, 300) && checks.glyphChecks(drawn.root, 300).length === 0);
  const shells = doc(Array.from({ length: 300 }, () => '<span data-slot="icon"><svg></svg></span>').join(''));
  expectTrue('300 SVG shells do not stop the timer (glyphs not yet drawn)', checks.glyphsDrawn(shells.root, 300) === false);
  const el = (tag, attrs) => doc(`<svg><${tag} ${attrs}/></svg>`).root.querySelector(tag);
  expectTrue('draws(): zero radius, zero-size rect, one-point polygon, zero-length line, fill and stroke none draw nothing',
    !checks.draws(el('circle', 'r="0"')) && !checks.draws(el('rect', 'width="0" height="4"')) && !checks.draws(el('polygon', 'points="1 1"')) && !checks.draws(el('line', 'x1="1" y1="1" x2="1" y2="1"')) && !checks.draws(el('path', 'd="M0 0l4 4" fill="none"')));
  expectTrue('draws(): a circle, a rect, a closed path draw', checks.draws(el('circle', 'r="2"')) && checks.draws(el('rect', 'width="2" height="2"')) && checks.draws(el('path', 'd="M0 0h4v4z"')));
  // Audit: the names fixture was built from the list under test. This list is typed here independently.
  const PINNED = ['hamburger-menu', 'search', 'location', 'calendar', 'language', 'check', 'close', 'close-canvas', 'warning', 'info',
    'help', 'add', 'save', 'save-active', 'login', 'user', 'user-active', 'settings', 'settings-active', 'link', 'mail',
    'phone', 'message', 'attachment', 'download', 'upload', 'refresh', 'filter', 'home', 'home-active'];
  expectTrue('the 30 pinned icon names are exactly the 30 recorded from control 2b683654', JSON.stringify(checks.ICON_NAMES) === JSON.stringify(PINNED));
  const enumOf = (names) => Object.fromEntries(names.map((n) => [n.toUpperCase(), n]));
  expectTrue('a reordered enumeration that still holds the 30 names passes (the order no longer chooses the icons)', checks.iconNameChecks(enumOf([...PINNED].reverse().concat(['extra']))).length === 0);
  expectTrue('an enumeration missing one pinned name fails, naming it', has(checks.iconNameChecks(enumOf(PINNED.filter((n) => n !== 'refresh'))), /lacks refresh/));
  // Audit: the table fixture had two columns. 200 rows x 8 columns, the scenario's shape.
  const COLS = ['Name', 'Clicks', 'Views', 'Rate', 'Rank', 'Change', 'Owner', 'Updated'];
  const rows = Array.from({ length: 200 }, (_, i) => COLS.map((c, j) => (j ? `${c[0]}${i}` : `name ${i}`)));
  const tableHtml = (rs, cellsOf = (r) => r) => `<table><thead><tr>${COLS.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rs.map((r, i) => `<tr>${cellsOf(r, i).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  expectTrue('200 x 8 table: complete passes', checks.tableChecks(doc(tableHtml(rows)).root, COLS, rows).length === 0);
  expectTrue('200 x 8 table: one missing cell in row 137 fails', checks.tableChecks(doc(tableHtml(rows, (r, i) => (i === 137 ? r.slice(0, 7) : r))).root, COLS, rows).length > 0);
  expectTrue('200 x 8 table: one wrong cell text in column 6 of row 64 fails', checks.tableChecks(doc(tableHtml(rows, (r, i) => (i === 64 ? r.map((c, j) => (j === 6 ? 'x' : c)) : r))).root, COLS, rows).length > 0);
  expectTrue('200 x 8 table: a header with 7 cells fails', checks.tableChecks(doc(tableHtml(rows)).root, COLS.concat(['Ninth']), rows).length > 0);
  // Select: the stamped frame must show the option's text, not only an empty visible box.
  const box = (text) => { const d = doc(`<div role="option" style="color: black">${text}</div>`); d.w.HTMLElement.prototype.getBoundingClientRect = () => ({ width: 100, height: 20 }); return d; };
  const empty = box('');
  expectTrue('an empty visible option box is not stamped as the first option', checks.visibleTextChecks(empty.root.firstElementChild, 'alpha bravo 0', empty.w).length > 0);
  const full = box('alpha alpha 0');
  expectTrue('a visible option showing its label is stamped', checks.visibleTextChecks(full.root.firstElementChild, 'alpha alpha 0', full.w).length === 0);
  // Styles: every probe must change; one property on one probe is not enough; the inverse step returns.
  const five = doc(['a', 'b', 'c', 'd', 'e'].map((x) => `<button id=${x}>x</button>`).join(''));
  const probes = [...five.root.querySelectorAll('button')];
  const s0 = checks.styleSnapshot(probes, five.w);
  probes[0].style.color = 'blue';
  const s1 = checks.styleSnapshot(probes, five.w);
  expectTrue('one changed property on one of five probes fails, naming the four unchanged (was accepted)', checks.styleChangedChecks(s0, s1, 'look', ['button', 'input', 'checkbox', 'switch', 'text']).length === 4);
  for (const pr of probes) pr.style.color = 'blue';
  const s2 = checks.styleSnapshot(probes, five.w);
  expectTrue('all five probes changed passes', checks.styleChangedChecks(s0, s2, 'look').length === 0);
  for (const pr of probes) pr.style.color = '';
  expectTrue('the inverse step returns every probe to its earlier state', checks.styleSameChecks(s0, checks.styleSnapshot(probes, five.w), 'back').length === 0);
  probes[3].style.fontSize = '30px';
  expectTrue('an inverse step that leaves one probe changed fails', checks.styleSameChecks(s0, checks.styleSnapshot(probes, five.w), 'back').length === 1);
}

console.log('\nreview m0-part2d-a findings 15 and audit: the scenario modules themselves, in jsdom with stub components');
{
  // The real scenario files (harness.jsx, mount.perf.jsx, datatable.perf.jsx, checks.mjs) are bundled with esbuild and run
  // in jsdom; only @rankingcoach/vanguard, vitest and vitest/browser are stubs. Removing a postcondition call from a
  // scenario (for example must(glyphChecks(...)) in mount.perf.jsx) makes a case below fail.
  // PERF_SELFTEST_SCENARIOS may point at another scenarios folder (used to run these cases on an older tree).
  const SCN = process.env.PERF_SELFTEST_SCENARIOS || path.join(REPO, 'agentic-plans/base-library/tools/perf/scenarios');
  const R = createRequire(path.join(REPO, 'package.json'));
  const { build } = R('esbuild');
  const { JSDOM } = R('jsdom');
  const w = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true }).window;
  for (const k of Object.getOwnPropertyNames(w)) if (!(k in globalThis)) { try { globalThis[k] = w[k]; } catch { /* read-only */ } }
  Object.assign(globalThis, { window: w, document: w.document, requestAnimationFrame: w.requestAnimationFrame.bind(w), cancelAnimationFrame: w.cancelAnimationFrame.bind(w) });
  const stubs = {
    vitest: 'export const tests = (globalThis.__perfTests ??= []); export const test = (n, f) => tests.push({ n, f }); test.skip = () => {}; export const inject = () => globalThis.__perfSettings;',
    'vitest/browser': 'export const commands = { perfReport: async (r) => { globalThis.__perfRecords.push(r); }, perfMetrics: async () => ({ RecalcStyleDuration: 0.001, LayoutDuration: 0.001, RecalcStyleCount: 1, LayoutCount: 1 }), perfGc: async () => {} };',
    van: `import React from 'react';
const mode = () => globalThis.__perfMode;
export const IconNames = Object.fromEntries(${JSON.stringify(checks.ICON_NAMES)}.map((n) => [n.toUpperCase(), n]));
const idx = (n) => ${JSON.stringify(checks.ICON_NAMES)}.indexOf(n);
export const Icon = ({ children }) => {
  const i = idx(children);
  const [drawn, setDrawn] = React.useState(mode() !== 'deferred');
  React.useEffect(() => { if (!drawn) { const id = requestAnimationFrame(() => setDrawn(true)); return () => cancelAnimationFrame(id); } }, [drawn]);
  if (mode() === 'empty') return <span data-slot="icon"><svg></svg></span>;
  if (mode() === 'moveonly') return <span data-slot="icon"><svg><path d={'M' + i + ' 1'} /></svg></span>;
  if (mode() === 'samegeom') return <span data-slot="icon"><svg><path d="M0 0h4v4z" /></svg></span>;
  return <span data-slot="icon"><svg>{drawn ? <path d={'M' + i + ' ' + i + 'h' + (i + 1) + 'v2z'} /> : null}</svg></span>;
};
export const Button = ({ children }) => <button>{children}</button>;
export const Text = ({ children }) => <span data-slot="text">{children}</span>;
export const Input = () => <input />; export const CheckBox = () => <input type="checkbox" />; export const Select = () => <div role="combobox" />;
export const DataTable = ({ children }) => <table>{children}</table>;
export const DataTableHead = ({ children }) => <thead>{children}</thead>;
const dropping = (children) => {
  const asc = String(React.Children.toArray(children)[0]?.key).endsWith('$0'); // the mount renders row 0 first, the sort row 199
  return mode() === 'dropcells' || (mode() === 'dropcells-mount' && asc) || (mode() === 'dropcells-sort' && !asc);
};
export const DataTableBody = ({ children }) => { const drop = dropping(children); return <tbody>{React.Children.map(children, (c, i) => (drop && i > 0 ? React.cloneElement(c, { only: 1 }) : c))}</tbody>; };
export const DataTableRow = ({ children, only }) => <tr>{only ? React.Children.toArray(children).slice(0, only) : children}</tr>;
export const DataTableCell = ({ children, header }) => (header ? <th>{children}</th> : <td>{children}</td>);`,
  };
  const plugin = { name: 'perf-stubs', setup(b) {
    b.onResolve({ filter: /^vitest(\/browser)?$/ }, (a) => ({ path: a.path, namespace: 'stub' }));
    b.onResolve({ filter: /^@rankingcoach\/vanguard\// }, () => ({ path: 'van', namespace: 'stub' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ contents: stubs[a.path], loader: 'jsx', resolveDir: REPO }));
  } };
  globalThis.__perfSettings = { warmups: 0, runs: 1, side: 'control', round: 1, only: [], session: 'selftest' };
  const load = async (file) => {
    globalThis.__perfTests = [];
    const out = await build({ entryPoints: [path.join(SCN, file)], bundle: true, write: false, format: 'esm', platform: 'browser', jsx: 'automatic', plugins: [plugin], define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'error', nodePaths: [path.join(REPO, 'node_modules')] });
    const f = p(`bundle-${file}.mjs`);
    writeFileSync(f, out.outputFiles[0].text);
    await import(`file://${f}`);
    return Object.fromEntries(globalThis.__perfTests.map((t) => [t.n, t.f]));
  };
  /** Runs one registered scenario test with the stubs in `mode`; { ok, sample, error }. */
  const runIn = async (tests, name, mode) => {
    w.document.body.innerHTML = ''; // a failed sample leaves its root behind; every case starts from an empty page
    globalThis.__perfMode = mode;
    globalThis.__perfRecords = [];
    try { await tests[name](); return { ok: true, sample: globalThis.__perfRecords.at(-1)?.sample }; } catch (e) { return { ok: false, error: e.message }; }
  };
  const mount = await load('mount.perf.jsx');
  const good = await runIn(mount, 'icon-300x30', 'good');
  expectTrue('icon-300x30 with drawing glyphs: the scenario passes and reports allGlyphsMs', good.ok && Number.isFinite(good.sample?.allGlyphsMs), good.error ?? '');
  const empty = await runIn(mount, 'icon-300x30', 'empty');
  expectTrue('icon-300x30 with 300 empty SVGs: the scenario fails', !empty.ok, JSON.stringify(empty.sample));
  const moveonly = await runIn(mount, 'icon-300x30', 'moveonly');
  expectTrue('icon-300x30 with 30 distinct move-only paths: the scenario fails (passed on f266a42b)', !moveonly.ok, JSON.stringify(moveonly.sample));
  const same = await runIn(mount, 'icon-300x30', 'samegeom');
  expectTrue('icon-300x30 drawing one glyph for all 30 names: the scenario fails (only its glyphChecks call sees this)', !same.ok, JSON.stringify(same.sample));
  const deferred = await runIn(mount, 'icon-300x30', 'deferred');
  // Paths arrive one frame (about 16 ms in jsdom) after the SVG shells, inside the two frames after which the old
  // scenario checked them: the old timer stopped at the shells and still passed. The timer must include the wait.
  const lag = deferred.ok ? deferred.sample.allGlyphsMs - deferred.sample.wallMs : null;
  expectTrue('icon-300x30 with paths one frame after the shells: allGlyphsMs includes the wait (>= 10 ms after the render)', deferred.ok && lag >= 10, deferred.ok ? `allGlyphsMs - wallMs = ${lag.toFixed(1)} ms` : deferred.error);
  const btn = await runIn(mount, 'mount-button-500', 'good');
  expectTrue('mount-button-500 with real buttons passes (positive control of the stubs)', btn.ok, btn.error ?? '');
  const table = await load('datatable.perf.jsx');
  const t1 = await runIn(table, 'datatable-200x8', 'good');
  expectTrue('datatable-200x8 with every cell passes', t1.ok, t1.error ?? '');
  const t2 = await runIn(table, 'datatable-200x8', 'dropcells-mount');
  expectTrue('datatable-200x8 whose rows lose their cells in the mount only fails (only the mount check sees this)', !t2.ok, JSON.stringify(t2.sample));
  const t3 = await runIn(table, 'datatable-200x8', 'dropcells-sort');
  expectTrue('datatable-200x8 whose rows lose their cells in the sort only fails (only the sort check sees this)', !t3.ok, JSON.stringify(t3.sample));
}

console.log('\nreview m0-part2d-a finding 17: one time window; a C/K pair needs its A/A receipt');
{
  const ctx = { controlSha256: HEX('a'), fingerprint: FP, facts: FACTS, now: new Date('2026-12-16T05:00:00Z') };
  expectTrue('the fixture A/A is a usable reference', validateAaReference(makePair(), ctx).length === 0, validateAaReference(makePair(), ctx).slice(0, 2).join('; '));
  const renewed = makePair({ mutate: (d) => { d.measured = '2026-12-18T03:59:54.000Z'; } });
  expectTrue('an A/A with only "measured" moved two days forward is refused (was [])', has(validateAaReference(renewed, { ...ctx, now: new Date('2026-12-18T05:00:00Z') }), /installed at|first unit run/), validateAaReference(renewed, { ...ctx, now: new Date('2026-12-18T05:00:00Z') }).slice(0, 2).join('; '));
  expectTrue('an install time outside the window is refused', has(valid(makePair({ mutate: (d) => { d.candidate.installedAt = '2026-12-15T03:59:53.000Z'; } })), /installed at/));
  expectTrue('a unit start outside its power readings is refused', has(valid(makePair({ mutate: (d) => { d.attempts[0].units[4].startedAt = '2026-12-16T03:58:00.000Z'; } })), /outside its power readings|out of order/));
  expectTrue('a missing final identity check is refused', has(valid(makePair({ mutate: (d) => { delete d.finalIdentityCheck; } })), /no final identity check/));
  const noRef = makePair({ candidateSha8: '60eba4a5', aaRef: null });
  expectTrue('a distinct-provenance pair without an A/A receipt validates only as not a gate verdict', valid(noRef).length === 0 && noRef.gate === false && noRef.verdict === 'not-a-gate-verdict');
  const forged = makePair({ candidateSha8: '60eba4a5', aaRef: null, mutate: (d) => { d.gate = true; d.verdict = 'pass'; d.notAGateVerdict = []; } });
  expectTrue('the same pair claiming gate true, pass is refused (was gate true, pass)', has(valid(forged), /no passing A\/A reference/), valid(forged).slice(0, 2).join('; '));
  const stale = makePair({ candidateSha8: '60eba4a5', aaRef: { ...AA_RECEIPT, measured: '2026-12-14T03:00:00.000Z' }, mutate: (d) => { d.gate = true; d.verdict = 'pass'; d.notAGateVerdict = []; } });
  expectTrue('an A/A receipt older than 24 h before the pair cannot make it a gate verdict', has(valid(stale), /no passing A\/A reference/));
  expectTrue('a C/K pair with a good A/A receipt validates as a gate pass', valid(makePair({ candidateSha8: '60eba4a5' })).length === 0 && makePair({ candidateSha8: '60eba4a5' }).gate === true);
}

console.log('\nreview m0-part2d-a finding 27: 0 means a control/candidate gate pass, nothing else');
{
  expectTrue('an A/A that passed exits 8, not 0', pairExit('pass', [], true, true) === 8);
  expectTrue('a control/candidate pass exits 0', pairExit('pass', [], true, false) === 0 && pairExit('pass', [], false, false) === 0);
  const base27 = writeJson(p('c27-base.json'), stored());
  expect('a stored comparison within the baseline exits 7 (was 0)', run(['--from', writeJson(p('c27-same.json'), stored()), '--check', base27]), 7, /DIAGNOSTIC ONLY/);
  expect('a replay of a passing A/A exits 3 and says what a live run would exit (8)', run(['--from', writeJson(p('c27-aa.json'), makePair())]), 3, /a live run would exit 8/);
  expect('a replay of a passing C/K pair exits 3 and says a live run would exit 0', run(['--from', writeJson(p('c27-ck.json'), makePair({ candidateSha8: '60eba4a5' }))]), 3, /a live run would exit 0/);
}

finish('perf');
