// Run-time speed benchmarks on a packed archive (plan 02 §5, BL-R9). Never shipped, not part of `pnpm test`.
//
// The control is an upstream commit that never contains these files, so the scenarios never run against src/: they
// are copied into a scratch consumer project where the archive is installed, and the same scenario code runs once per
// archive. Scenarios import only public specifiers (`@rankingcoach/vanguard/Button`, ...) and the stylesheet
// (`@rankingcoach/vanguard/style.css`) the way a consumer's bundler loads it.
//
// What this gate does not prove: that rendering is correct. That is the pixel gate's job (BL-G7). The perf gate only
// times work that its postconditions show was done (scenarios/checks.mjs), on the installed archive.
//
// Known limits (reviews m0-part2c and m0-part2d-a; each needs hand-editing of evidence or a browser):
//   - Validation proves a stored result is complete and internally consistent, not that it is authentic. Its receipts
//     (archive, manifest, install, verify-install, browser, power) are assertions written by this tool, not signed.
//     Before the 2d-a repair, changing the one field `measured` was enough to renew an A/A for another 24 h; now
//     `measured` must lie in one window with the installs, every unit run, the power log and the final identity check,
//     so renewing an A/A needs every timestamp moved together, which validation cannot detect.
//   - A replay (--from <pair>) validates the stored pair but not its A/A chain: it reads the A/A receipt (hash, time,
//     no problems) and does not open or validate the referenced A/A file. Only a live pair validates its --aa file.
//   - The browser identity is Playwright's metadata (browsers.json), not an observation of the executable that ran.
//   - The installed package is verified before the first and after the last unit run, not during each unit: a file
//     replaced and restored between those two checks is not seen. The lockfile and the frozen config copy are checked
//     before every unit.
//   - A source edited between two unit runs is refused by the fingerprint and scenario-digest check before every unit
//     and after the last one; there is no browser-free regression case for it.
//   - The postconditions read the DOM and computed style: an option covered by another element, a glyph drawn with a
//     fill coming only from CSS "none", or a style change in a property outside checks.mjs STYLE_PROPS is not seen.
//     A path that draws only through implicit line-to coordinates after its first move ("M0 0 1 1") is treated as
//     not drawing (fails closed). A path that is one move closed at once ("M0 1Z") is treated as drawing although it
//     draws nothing (narrow check of 2026-12-16, point 15): the close command counts, because it is also what makes a
//     closed shape of implicit line-tos ("M0 0 10 0 5 10z") count. Icons that lost their shapes are the pixel gate's
//     to catch.
//   - Modal retention (retainedNodes against the setup reference) is checked only in a browser.
//
// Usage:
//   node run.mjs --control <a.tgz> --candidate <b.tgz> --out <pair.json> [--work <dir>]          (the gate)
//   node run.mjs --archive <path.tgz> --out <result.json> [--check <baseline.json>] [--work <dir>]  (diagnostic)
//   node run.mjs --archive <path.tgz> --out <result.json> --repeat 3                     (noise: k sessions, spread)
//   node run.mjs --from <result.json> --check <baseline.json>       (compare two stored results, measure nothing)
//   node run.mjs --from <pair.json>                     (judge a stored pair again with these rules, measure nothing)
// Options: --runs 15 --warmups 5 --rounds 3 (per scenario, per side), --only a,b (scenario names). (--entry was removed
//          by review m0-part2c finding 11: the alias it set was not checked; lean entries come back with M1, checked.)
//          (from M1: e.g. '@rankingcoach/vanguard/lean/{name}'), --install-only, --manifest / --control-manifest /
//          --candidate-manifest <manifest.json> (default: manifest.json beside the archive, as pack-local writes it).
//
// Pair mode (the gate, plan 02 §5): control and candidate measured back to back, interleaved scenario file by scenario
// file (core.mjs UNITS and unitOrder: C,K / K,C / ... within and across rounds), each round runs/rounds measured runs
// after the warm-ups, per scenario. Both projects are installed fresh for every pair. Machine load (1-minute load
// average and the CPU of processes outside this run) is sampled every 2 s and recorded per unit. Rules (core.mjs):
//   - A control/candidate pair is a gate verdict only with --aa <result>: a passing A/A of the control archive in two
//     fresh projects, same tool fingerprint, browser, Node and CPU, at most 24 h old. A pair of one archive with
//     itself is that A/A.
//   - Byte-identical archives (M0) cannot differ: a fail or inconclusive between them is a harness difference (exit 6).
//   - It is a gate verdict only for the full prescribed run (15 runs, 5 warm-ups, 3 rounds, every scenario), on mains
//     power at every reading (before and after every session), with both sides' records complete against the declared
//     manifest. Otherwise the numbers are shown and the run exits 3, "not a gate verdict".
//   - Provenance: each archive must have its pack manifest (same bytes, same path); each install is verified with
//     verify-install.mjs on every run (fresh or reused), the lockfile is read, not a marker, and both sides must resolve
//     the same third-party packages with the same integrity, or the pair is refused (exit 2) before measuring.
//     Byte-identical archives with distinct provenance (M0: control 2b683654, candidate 60eba4a5) are a valid pair.
//   - Per metric: fail when the candidate's pooled median is above limit(control median) (10 %; below 1 ms plus a
//     0.2 ms resolution allowance; counts: any increase of median or maximum); inconclusive when the pooled median is
//     within but a paired round is not. An inconclusive attempt is repeated, at most 3 attempts in all; then the pair is
//     reported inconclusive (exit 5). A pass needs the last attempt to pass and the pooled rule over all attempts.
//   - The informational set is the explicit list INFORMATIONAL in core.mjs (reported, never gated).
// Single mode: one session. --check compares with a stored single or repeat result: a DIAGNOSTIC comparison, never a
//   gate verdict (machine state alone moved the same archive by up to 34.5 % on 2026-12-15).
// Repeat mode: `repeat` sessions on one archive; per metric the session medians and their spread (reported only).
//
// Evidence guards (plan 02 §1): --out may not name any input (archives, manifests, --check, --from); the baseline is
// read and validated (schema, mode, prescribed counts, exact metric inventory) before anything is installed or written;
// nothing is written to --out when the records fail validation.
//
// Heavy: installing the archive and every measuring run. The tool does not take the lock itself (the lock is not
// re-entrant); start it through tools/with-heavy-lock.sh. --from is light.
// Exit codes (core.mjs EXIT; review m0-part2d-a finding 27: 0 means one thing only):
//   0 a control/candidate pair within tolerance, a gate verdict      1 slower than allowed (diagnostic: worse)
//   2 usage or refused evidence      3 not a gate verdict (also every --from <pair> replay)
//   4 a step failed (install, verification, a scenario threw)      5 inconclusive after the bounded repeats
//   6 harness difference (byte-identical archives measured different)
//   7 measured, diagnostic only (single or repeat run, stored comparison within, --install-only done)
//   8 A/A passed: usable as an A/A reference; not a gate verdict on any archive
//
// @fingerprint-input vitest.config.mjs
// @fingerprint-input scenarios/setup.mjs
// @fingerprint-input scenarios/harness.jsx
// @fingerprint-input scenarios/checks.mjs
// @fingerprint-input scenarios/mount.perf.jsx
// @fingerprint-input scenarios/select.perf.jsx
// @fingerprint-input scenarios/datatable.perf.jsx
// @fingerprint-input scenarios/modal.perf.jsx
// @fingerprint-input scenarios/styles.perf.jsx
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { cpSync, existsSync, linkSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readTarGz, sameFile, selfFingerprint } from '../lib/tool-common.mjs';
import {
  PRESCRIBED, SCENARIOS, TOLERANCE_PCT, RESOLUTION_MS, SMALL_MS, INFORMATIONAL, gateOf, gateValidity, metricKeys, pairExit, pairKind,
  pairVerdict, pairWord, summarise, collect, thirdParty, thirdPartyDiff, validateRecords, validateStored, compareStored, r3,
  UNITS, unitsFor, unitOrder, sameBytes, validateAaReference, loadSummary, AA_MAX_AGE_H, SCHEMA, validatePairResult, thirdPartyDigest, unitName,
} from './core.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../../..');
const TOOLS = path.resolve(HERE, '..');
const PKG = '@rankingcoach/vanguard';
const PACKS = process.env.VG_PACKS || path.join(os.homedir(), 'Projects/vanguard-packs');

const USAGE = `usage:
  node run.mjs --control <a.tgz> --candidate <b.tgz> --out <pair.json> [--work <dir>]        (gate)
  node run.mjs --archive <path.tgz> --out <result.json> [--check <baseline.json>] [--work <dir>]  (diagnostic)
  node run.mjs --archive <path.tgz> --out <result.json> --repeat <k> [--work <dir>]
  node run.mjs --from <result.json> --check <baseline.json>      (offline, diagnostic)
  node run.mjs --from <pair.json>                                (offline: judge a stored pair again)
options: --runs 15  --warmups 5  --rounds 3  --only <scenario,...>
         --install-only  --manifest | --control-manifest | --candidate-manifest <manifest.json>
         --aa <A/A pair result.json>   (a control/candidate pair is a gate verdict only with a passing A/A reference)
A pair with fewer runs, warm-ups or rounds, with --only, not on mains power, or (unless it is itself an A/A) without
a passing A/A reference is measured but is not a gate verdict (exit 3). Both projects of a pair are installed fresh.
Exit: 0 control/candidate pair within tolerance (gate verdict), 1 slower, 2 usage/refused, 3 not a gate verdict,
4 step failed, 5 inconclusive, 6 harness difference, 7 measured but diagnostic only (single, repeat, stored
comparison, --install-only), 8 A/A passed (a reference, not a gate verdict).
Start measuring runs through tools/with-heavy-lock.sh (installs and timing runs are heavy).`;

// ------------------------------------------------------------------------------------------------ arguments
const VALUE_FLAGS = ['--archive', '--out', '--check', '--work', '--control', '--candidate', '--rounds', '--runs', '--warmups',
  '--only', '--repeat', '--from', '--manifest', '--control-manifest', '--candidate-manifest', '--aa'];
const BARE_FLAGS = ['--install-only', '--help', '-h'];
const opts = {};
{
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--baseline-from') usage('--baseline-from was removed: the informational set is the explicit list in core.mjs, never copied from a noise result');
    if (a === '--entry') usage('--entry was removed (review m0-part2c finding 11): only the compatible public entries are measured until M1 adds checked lean entries');
    if (BARE_FLAGS.includes(a)) opts[a.replace(/^-+/, '')] = true;
    else if (VALUE_FLAGS.includes(a) && i + 1 < argv.length) opts[a.slice(2)] = argv[++i];
    else usage(`unknown or incomplete option ${a}`);
  }
}
function usage(message) {
  if (message) console.error(`error: ${message}\n`);
  (message ? console.error : console.log)(USAGE);
  process.exit(message ? 2 : 0);
}
function refuse(message) {
  console.error(`REFUSED: ${message}`);
  process.exit(2);
}
const fail = (message, code = 4) => {
  console.error(`perf: ${message}`);
  process.exit(code);
};
if (opts.help || opts.h) usage();
const offline = Boolean(opts.from);
const pair = Boolean(opts.control || opts.candidate);
if (offline) {
  if (opts.out) refuse('--from compares stored results and measures nothing; it takes no --out');
  for (const f of ['archive', 'control', 'candidate', 'repeat', 'only', 'install-only', 'runs', 'warmups', 'rounds', 'aa']) if (opts[f]) usage(`--from takes no --${f}`);
} else {
  if (pair && !(opts.control && opts.candidate)) usage('pair mode needs --control and --candidate');
  if (pair && opts.archive) usage('--archive and --control/--candidate exclude each other');
  if (!pair && !opts.archive) usage('--archive, --control/--candidate or --from is required');
  if (!opts.out && !opts['install-only']) usage('--out is required');
  if (pair && (opts.check || opts.repeat)) usage('--check and --repeat apply to single mode');
  if (pair && opts.manifest) usage('pair mode takes --control-manifest and --candidate-manifest');
  if (!pair && opts.aa) usage('--aa applies to pair mode');
  if (!pair && (opts['control-manifest'] || opts['candidate-manifest'])) usage('single mode takes --manifest');
}
const int = (v, d, name, min = 1) => {
  if (v === undefined) return d;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min) usage(`${name} must be an integer >= ${min}`);
  return n;
};
const runs = int(opts.runs, PRESCRIBED.runs, '--runs');
const warmups = int(opts.warmups, PRESCRIBED.warmups, '--warmups', 0);
const rounds = pair ? int(opts.rounds, PRESCRIBED.rounds, '--rounds') : 1;
if (!pair && opts.rounds) usage('--rounds applies to pair mode');
const repeat = int(opts.repeat, 1, '--repeat');
const only = opts.only ? opts.only.split(',').map((s) => s.trim()).filter(Boolean) : [];
for (const s of only) if (!SCENARIOS.includes(s)) usage(`--only: unknown scenario ${s} (known: ${SCENARIOS.join(', ')})`);
const scenarios = only.length ? SCENARIOS.filter((s) => only.includes(s)) : SCENARIOS;
if (pair && runs % rounds !== 0) usage(`--runs (${runs}) must be divisible by --rounds (${rounds})`);
if (opts.check && only.length) refuse('--check needs the full metric inventory; --only restricts it');

// --out may name no input, under any spelling, link or hard link (review m0-part2a finding 16), and must not exist at
// all (review m0-part2c findings 29, 30): a run publishes into a new file, so no earlier result can survive under the
// name of this run, and no input, explicit or implicit (a manifest beside an archive, files.json, a lockfile), can be
// overwritten. The result is written to a temporary file and linked into place only when the run completed.
if (opts.out) {
  let exists = false;
  try { lstatSync(opts.out); exists = true; } catch { /* absent: good */ }
  if (exists) refuse(`--out ${opts.out} exists; a run writes a new result file (choose a new name; move the old one away yourself)`);
  if (!existsSync(path.dirname(path.resolve(opts.out)))) refuse(`--out ${opts.out}: its directory does not exist`);
  for (const input of ['check', 'from', 'archive', 'control', 'candidate', 'manifest', 'control-manifest', 'candidate-manifest', 'aa']) {
    if (opts[input] && sameFile(opts.out, opts[input])) refuse(`--out ${opts.out} and --${input} ${opts[input]} name the same file; a run must not overwrite its evidence`);
  }
}

// ------------------------------------------------------------------------------------------------ helpers
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const sh = (cmd, args, o = {}) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, ...o });
  return { status: r.status, stdout: r.stdout ?? '', out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
};
const repoRequire = createRequire(path.join(REPO, 'package.json'));
const versionOf = (name, from = repoRequire) => {
  try {
    return JSON.parse(readFileSync(from.resolve(`${name}/package.json`), 'utf8')).version;
  } catch {
    return null;
  }
};
const readJson = (file, role) => {
  if (!existsSync(file)) refuse(`${role} ${file} does not exist`);
  try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) { return refuse(`${role} ${file} is not JSON: ${e.message}`); }
};
const fmt = (x) => (typeof x === 'number' ? +x.toFixed(2) : x);
const table = (rows) => console.table(rows);

// macOS power source ('AC Power' or 'Battery Power'). Read before and after every session of a pair: only a pair on
// mains power throughout is a gate verdict (review m0-part2a finding 15).
const powerSource = () => (process.platform === 'darwin' ? (sh('pmset', ['-g', 'batt']).stdout.match(/'([^']+)'/)?.[1] ?? null) : null);

// ------------------------------------------------------------------------------------------------ stored evidence
// Read and validated before anything is installed or written.
function storedResult(file, role) {
  const doc = readJson(file, role);
  const problems = validateStored(doc);
  if (problems.length) refuse(`${role} ${file} is not a usable perf result:\n  ${problems.join('\n  ')}`);
  return doc;
}
const printStoredCheck = (current, baseline, baselineFile) => {
  const { rows, worse } = compareStored(current, baseline);
  table(rows.map((r) => ({ ...r, baseline: fmt(r.baseline), current: fmt(r.current) })));
  console.log('\nDIAGNOSTIC ONLY, not a gate verdict: a stored result is a smoke signal; the gate is the pair mode on mains power.');
  if (worse.length) console.error(`WORSE THAN THE STORED RESULT by more than ${TOLERANCE_PCT} % (or a count grew, or one side only): ${worse.join(', ')}`);
  else console.log(`within the stored result (${baselineFile})`);
  return worse;
};

if (offline) {
  const doc = readJson(opts.from, '--from');
  if (doc?.tool === 'perf' && doc.mode === 'pair') {
    if (opts.check) refuse('a pair is judged on its own records; --from <pair.json> takes no --check');
    replayStoredPair(doc);
  }
  if (!opts.check) refuse('--from <result.json> needs --check <baseline.json> (or --from a pair result, replayed as a diagnostic)');
  const from = storedResult(opts.from, '--from');
  const baseline = storedResult(opts.check, 'baseline');
  if (sameFile(opts.from, opts.check)) refuse('--from and --check name the same file');
  const worse = printStoredCheck(from.metrics, baseline.metrics, opts.check);
  process.exit(worse.length ? 1 : 7);
}

/**
 * Replays a stored pair (review m0-part2c finding 9): the file is validated as a whole (core.mjs validatePairResult)
 * and its records are judged again with these rules. A replay is DIAGNOSTIC: it never exits 0 and is never a gate
 * verdict; a gate verdict comes only from a live run of this runner. Exit 3 always (2 when the file is not a pair).
 */
function replayStoredPair(doc) {
  const { problems, verdict, reasons, identical } = validatePairResult(doc);
  console.log(`perf: DIAGNOSTIC REPLAY of ${opts.from}: a stored result is not a gate verdict; only a live run of run.mjs is.`);
  if (problems.length) {
    console.error(`\nthe stored pair does not validate (${problems.length} problem(s)):\n  ${problems.slice(0, 30).join('\n  ')}`);
    process.exit(3);
  }
  printPair(verdict, reasons, identical);
  const would = pairExit(verdict.verdict, reasons, identical, String(doc.pair?.kind).startsWith('A/A'));
  if (would === 6) console.error('\nHARNESS DIFFERENCE: the two archives are byte-identical; this difference was made by the harness or the machine.');
  console.log(`\nreplay: the stored records validate and read "${pairWord(verdict.verdict, reasons, identical)}" (a live run would exit ${would}); this replay exits 3, not a gate verdict.`);
  process.exit(3);
}

function printPair(v, reasons, identical = false) {
  const last = v.attempts.at(-1);
  table(Object.entries(last.metrics).map(([k, m]) => ({
    metric: k,
    control: fmt(m.control.median),
    candidate: fmt(m.candidate.median),
    change: m.changePct === null ? '' : `${m.changePct.toFixed(1)} %`,
    limit: m.limit === null ? '' : fmt(m.limit),
    rounds: m.paired.map((p) => (p.changePct === null ? '-' : `${p.changePct.toFixed(1)}${p.within ? '' : '!'}`)).join(' / '),
    verdict: m.verdict === 'info' ? `info (${m.informational})`.slice(0, 60) : m.verdict,
  })));
  console.log(`\nattempts: ${v.attempts.map((a, i) => `${i + 1} ${a.verdict}`).join(', ')}; pooled over all attempts: ${v.pooled.failed.length ? `slower ${v.pooled.failed.join(', ')}` : 'within'}`);
  if (v.failed.length) console.error(`${identical ? 'DIFFERENT ON BYTE-IDENTICAL ARCHIVES (not "slower")' : 'SLOWER THAN THE CONTROL'} by more than the tolerance (or a count grew): ${v.failed.join(', ')}`);
  if (v.verdict === 'inconclusive') console.error(`INCONCLUSIVE after ${v.attempts.length} attempt(s): a paired round is outside the tolerance while the pooled median is within: ${v.inconclusive.join(', ')}`);
  if (reasons.length) console.error(`\nNOT A GATE VERDICT:\n  ${reasons.join('\n  ')}`);
  else if (v.verdict === 'pass') console.log(`\npair within tolerance (+${TOLERANCE_PCT} % median; below ${SMALL_MS} ms plus ${RESOLUTION_MS} ms; counts: no increase), every paired round within`);
}

const baselineDoc = opts.check ? storedResult(opts.check, 'baseline') : null;
const work = path.resolve(opts.work || path.join(PACKS, '.work/perf'));

// ------------------------------------------------------------------------------------------------ provenance
// The archive and the pack manifest that vouches for it (pack-local.mjs writes manifest.json beside the archive).
// Required in pair mode; in single mode used when present.
function provenance(archive, manifestFlag, required) {
  const file = path.resolve(archive);
  if (!existsSync(file)) refuse(`no archive at ${file}`);
  const buf = readFileSync(file);
  const info = { file: realpathSync(file), bytes: buf.length, sha256: sha256(buf) };
  const manifestFile = path.resolve(manifestFlag ?? path.join(path.dirname(file), 'manifest.json'));
  if (!existsSync(manifestFile)) {
    if (required) refuse(`no pack manifest for ${file} (looked for ${manifestFile}); a pair needs the provenance of both archives`);
    return { archive: info, manifest: null };
  }
  const raw = readFileSync(manifestFile);
  const m = JSON.parse(raw.toString('utf8'));
  const problems = [];
  if (m.archive?.sha256 !== info.sha256) problems.push(`records archive sha256 ${m.archive?.sha256}, the archive is ${info.sha256}`);
  let manifestArchive = null;
  try { manifestArchive = realpathSync(m.archive?.path ?? ''); } catch { /* missing */ }
  if (manifestArchive !== info.file) problems.push(`names archive ${m.archive?.path}, measured ${info.file}`);
  if (!m.sha || !m.sha8) problems.push('records no commit');
  if (problems.length) refuse(`manifest ${manifestFile} does not vouch for ${file}:\n  ${problems.join('\n  ')}`);
  return { archive: info, manifest: { file: manifestFile, sha256: sha256(raw), sha: m.sha, sha8: m.sha8, verdict: m.verdict ?? null } };
}

// Reads package/package.json out of the archive without extracting it.
const archivePackageJson = (file) => {
  const r = sh('tar', ['-xOzf', file, 'package/package.json']);
  if (r.status !== 0) fail(`cannot read package.json from ${file}\n${r.out}`);
  return JSON.parse(r.stdout);
};

// ------------------------------------------------------------------------------------------------ install
// A consumer project per side and provenance: <work>/projects/<side>-<sha8>-<sha12>. React and react-dom at the
// repository's own version, the other peers at the archive's exact peer versions, then the archive itself, in one
// `npm install`. --ignore-scripts as in the user's ~/.npmrc. A cached project is reused only when its recipe matches
// AND the installed bytes verify against the archive (verify-install.mjs with the pack manifest; without a manifest,
// every file against the archive itself); otherwise it is installed again. The lockfile hash is read, not remembered.
function verifyInstalled(dir, prov, side) {
  const pkgDir = path.join(dir, 'node_modules', PKG);
  const lock = path.join(dir, 'package-lock.json');
  if (!existsSync(path.join(pkgDir, 'package.json')) || !existsSync(lock)) return { ok: false, detail: 'not installed' };
  if (prov.manifest) {
    const report = path.join(work, 'logs', `${stamp}-${process.pid}-${side}-verify-install.json`);
    const r = sh(process.execPath, [path.join(TOOLS, 'verify-install.mjs'), pkgDir, prov.manifest.file, '--lock', lock, '--out', report]);
    return { ok: r.status === 0, tool: 'verify-install.mjs', report, detail: r.out.trim().split('\n').at(-1) };
  }
  // No manifest (single mode only): every file of the archive installed with its bytes, nothing else.
  const want = new Map(readTarGz(prov.archive.file).filter((e) => e.type === 'file').map((e) => [e.path, sha256(e.data)]));
  const got = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (!(d === pkgDir && e.name === 'node_modules')) walk(p); } else if (e.isFile()) got.push(path.relative(pkgDir, p).split(path.sep).join('/'));
    }
  };
  walk(pkgDir);
  const differ = got.filter((rel) => !want.has(rel) || sha256(readFileSync(path.join(pkgDir, rel))) !== want.get(rel));
  const missing = [...want.keys()].filter((rel) => !got.includes(rel));
  const ok = !differ.length && !missing.length;
  return { ok, tool: 'archive bytes', detail: `${want.size} files in the archive; ${missing.length} missing, ${differ.length} different or extra${ok ? '' : `: ${[...missing, ...differ].slice(0, 3).join(' ')}`}` };
}

function install(side, prov, forceFresh = false) {
  const file = prov.archive.file;
  const pkg = archivePackageJson(file);
  if (pkg.name !== PKG) refuse(`${file} is ${pkg.name}, not ${PKG}`);
  const react = versionOf('react');
  const reactDom = versionOf('react-dom');
  const peers = Object.entries(pkg.peerDependencies || {})
    .filter(([name]) => name !== 'react' && name !== 'react-dom')
    .map(([name, range]) => {
      if (!/^\d+\.\d+\.\d+/.test(range)) fail(`peer ${name}@${range} of the archive is not an exact version; extend the recipe`);
      return `${name}@${range}`;
    });
  const specs = [`react@${react}`, `react-dom@${reactDom}`, ...peers, file];
  const npm = sh('npm', ['--version']).stdout.trim();
  const recipe = { archiveSha256: prov.archive.sha256, archive: file, manifestSha256: prov.manifest?.sha256 ?? null, specs: specs.slice(0, -1), npm, node: process.version };
  const dir = path.join(work, 'projects', `${side}-${prov.manifest?.sha8 ?? 'nomanifest'}-${prov.archive.sha256.slice(0, 12)}`);
  const markerFile = path.join(dir, '.vg-perf-install.json');
  let fresh = false;
  let durationS = null;
  let reused = false;
  if (existsSync(markerFile) && !forceFresh) {
    let marker = null;
    try { marker = JSON.parse(readFileSync(markerFile, 'utf8')); } catch { /* reinstall */ }
    if (JSON.stringify(marker?.recipe) === JSON.stringify(recipe)) {
      const v = verifyInstalled(dir, prov, side);
      if (v.ok) reused = v;
      else console.warn(`perf: the cached ${side} install in ${dir} does not verify (${v.detail}); installing again`);
    }
  }
  if (!reused) {
    // The self-test forges cached projects; it sets VG_PERF_NO_NPM so that a project that does not verify stops here.
    if (process.env.VG_PERF_NO_NPM) fail(`an install is needed in ${dir} and VG_PERF_NO_NPM is set`);
    if (existsSync(dir)) {
      if (!existsSync(markerFile) && readdirSync(dir).length) refuse(`${dir} exists and was not made by this tool; pass another --work`);
      rmSync(dir, { recursive: true, force: true });
    }
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, 'package.json'), `${JSON.stringify({ name: 'vg-perf-consumer', version: '0.0.0', private: true, type: 'module' }, null, 2)}\n`);
    // Its own .npmrc keeps a parent configuration out; the registry and auth still come from ~/.npmrc.
    writeFileSync(path.join(dir, '.npmrc'), 'package-lock=true\n');
    console.log(`perf: installing ${side} ${path.basename(file)} (${prov.manifest?.sha8 ?? 'no manifest'}, ${prov.archive.sha256.slice(0, 12)}) into ${dir}`);
    const t0 = Date.now();
    const r = sh('npm', ['install', '--save-exact', '--ignore-scripts', '--no-audit', '--no-fund', '--no-update-notifier', '--loglevel=error', ...specs], { cwd: dir });
    if (r.status !== 0) fail(`npm install failed in ${dir}\n${r.out.slice(-4000)}`);
    durationS = Math.round((Date.now() - t0) / 1000);
    writeFileSync(markerFile, `${JSON.stringify({ recipe, installed: new Date().toISOString(), durationS }, null, 2)}\n`);
    fresh = true;
  }
  const verify = reused || verifyInstalled(dir, prov, side);
  if (!verify.ok) fail(`the ${side} install in ${dir} does not match its archive (${verify.tool}: ${verify.detail})`);
  const lockRaw = readFileSync(path.join(dir, 'package-lock.json'));
  const tp = thirdParty(JSON.parse(lockRaw.toString('utf8')), PKG);
  return { side, dir, prov, pkg, fresh, durationS, installedAt: new Date().toISOString(), verify, lockSha256: sha256(lockRaw), thirdParty: tp, thirdPartyDigest: thirdPartyDigest(tp) };
}
const lockHash = (project) => sha256(readFileSync(path.join(project.dir, 'package-lock.json')));

// ------------------------------------------------------------------------------------------------ sessions
const VITEST = path.join(path.dirname(repoRequire.resolve('vitest/package.json')), 'vitest.mjs');
const CONFIG = path.join(HERE, 'vitest.config.mjs');
// The Vitest config is copied into each private project once, at the start, and every unit runs from that copy; its
// digest is checked before every unit and after the last one (review m0-part2d-a finding 16: the live file could
// change during a unit after the fingerprint check).
const CONFIG_COPY = 'vg-perf.vitest.config.mjs';
const START_CONFIG = createHash('sha256').update(readFileSync(CONFIG)).digest('hex');
const logs = path.join(work, 'logs');
mkdirSync(logs, { recursive: true });
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '');
const powerReadings = [];
const readPower = (when) => { const p = powerSource(); powerReadings.push({ when, at: new Date().toISOString(), power: p }); return p; };

// The test runner is the repository's own (no second Vitest is installed): its packages are linked into the scratch
// project, because Vite resolves the browser runner's imports (`vitest/internal/browser`, ...) from the project root.
// Only tooling is linked; React and the archive come from the project's own npm install.
const RUNNER_PACKAGES = ['vitest', '@vitest/browser', '@vitest/browser-playwright'];
function linkRunner(dir) {
  const lock = JSON.parse(readFileSync(path.join(dir, 'package-lock.json'), 'utf8'));
  for (const name of RUNNER_PACKAGES) {
    const target = realpathSync(path.dirname(repoRequire.resolve(`${name}/package.json`)));
    const link = path.join(dir, 'node_modules', name);
    if (lock.packages?.[`node_modules/${name}`]) fail(`${name} is installed in ${dir} by npm; the runner link would shadow it`);
    let current = null;
    try { current = lstatSync(link).isSymbolicLink() ? realpathSync(link) : 'not a link'; } catch { /* absent */ }
    if (current === target) continue;
    if (current) rmSync(link, { recursive: true, force: true });
    mkdirSync(path.dirname(link), { recursive: true });
    symlinkSync(target, link, 'dir');
  }
}

// CPU share of processes outside this run's own process tree (percent of one core, summed over processes; `ps` %cpu
// is a decaying average). Light work of other agents is not covered by the heavy lock; it is recorded per unit.
function foreignCpu(rootPid) {
  const r = spawnSync('ps', ['-A', '-o', 'pid=,ppid=,%cpu='], { encoding: 'utf8' });
  if (r.status !== 0) return null;
  const rows = r.stdout.trim().split('\n').map((l) => l.trim().split(/\s+/).map(Number)).filter((x) => x.length === 3);
  const kids = new Map();
  for (const [pid, ppid] of rows) { if (!kids.has(ppid)) kids.set(ppid, []); kids.get(ppid).push(pid); }
  const own = new Set([process.pid]);
  const stack = [process.pid, rootPid].filter(Boolean);
  while (stack.length) { const x = stack.pop(); own.add(x); for (const c of kids.get(x) ?? []) if (!own.has(c)) stack.push(c); }
  let sum = 0;
  for (const [pid, , cpu] of rows) if (!own.has(pid) && Number.isFinite(cpu)) sum += cpu;
  return Math.round(sum * 10) / 10;
}

// Clean per run: Vite's dependency optimizer cache is removed once before the first unit of a project in this run
// (it is rebuilt at server start, before any timing), so no cache of another install or tool version is reused.
const cleared = new Set();
/** Runs one scenario file (a unit of core.mjs UNITS) once on one installed project; returns its sample records. */
// The tool code and scenario sources as they were when the run started: every unit run checks them again, so a source
// edited between units cannot be measured under the starting fingerprint (review m0-part2c finding 11).
const dirDigest = (dir) => {
  const parts = [];
  const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else parts.push(`${path.relative(dir, p)} ${sha256(readFileSync(p))}`); } };
  walk(dir);
  return sha256(parts.join('\n'));
};
const START_FINGERPRINT = selfFingerprint(import.meta.url).sha256;
const START_SCENARIOS = dirDigest(path.join(HERE, 'scenarios'));
async function unitRun(project, side, round, measured, unit) {
  if (selfFingerprint(import.meta.url).sha256 !== START_FINGERPRINT || dirDigest(path.join(HERE, 'scenarios')) !== START_SCENARIOS) {
    fail('the tool or its scenario sources changed during the run; start again');
  }
  linkRunner(project.dir);
  if (!cleared.has(project.dir)) {
    rmSync(path.join(project.dir, '.vite'), { recursive: true, force: true });
    // The frozen config copy of this run (a copy from an earlier run is replaced).
    rmSync(path.join(project.dir, CONFIG_COPY), { force: true });
    writeFileSync(path.join(project.dir, CONFIG_COPY), readFileSync(CONFIG), { flag: 'wx' });
    cleared.add(project.dir);
  }
  // The scenario directory is created clean for every unit: a file removed from the tool is not left behind.
  rmSync(path.join(project.dir, 'scenarios'), { recursive: true, force: true });
  cpSync(path.join(HERE, 'scenarios'), path.join(project.dir, 'scenarios'), { recursive: true });
  if (dirDigest(path.join(project.dir, 'scenarios')) !== START_SCENARIOS) fail(`the scenario copy in ${project.dir} differs from the sources the run started with`);
  const name = unitName(unit);
  const session = randomUUID();
  const samples = path.join(logs, `${stamp}-${process.pid}-${side}-r${round}-${name}.ndjson`);
  rmSync(samples, { force: true });
  const env = {
    ...process.env,
    VG_PERF_PROJECT: project.dir,
    VG_PERF_SAMPLES: samples,
    VG_PERF_SETTINGS: JSON.stringify({ warmups, runs: measured, side, round, only, session }),
  };
  delete env.NODE_OPTIONS;
  readPower(`before ${side} round ${round} ${name}`);
  const startedAt = new Date().toISOString();
  const t0 = Date.now();
  process.stdout.write(`perf: ${side} round ${round} ${name}: ${warmups} warm-ups + ${measured} runs per scenario ... `);
  const configCopy = path.join(project.dir, CONFIG_COPY);
  if (sha256(readFileSync(configCopy)) !== START_CONFIG) fail(`the Vitest config copy in ${project.dir} differs from the config the run started with`);
  const child = spawn(process.execPath, [VITEST, 'run', '--config', configCopy, '--reporter=dot', `scenarios/${unit}`], { cwd: project.dir, env });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  const load = [];
  const sample = () => load.push({ t: Math.round((Date.now() - t0) / 100) / 10, load1: +os.loadavg()[0].toFixed(2), foreignCpu: foreignCpu(child.pid) });
  sample();
  const timer = setInterval(sample, 2000);
  const status = await new Promise((resolve) => child.on('close', (code) => resolve(code)));
  clearInterval(timer);
  sample();
  const logFile = samples.replace(/\.ndjson$/, '.log');
  writeFileSync(logFile, out);
  const seconds = Math.round((Date.now() - t0) / 100) / 10;
  const summary = loadSummary(load);
  console.log(`${seconds} s (load ${summary.load1Mean}, other processes ${summary.foreignCpuMean} % cpu)`);
  readPower(`after ${side} round ${round} ${name}`);
  if (status !== 0) fail(`vitest failed (${status}) for ${side} round ${round} ${unit}; log: ${logFile}\n${out.slice(-3000)}`);
  if (/new dependencies optimized|optimized dependencies changed/i.test(out)) {
    fail(`a dependency was discovered mid-run (the runner reloaded); add it to optimizeDeps.include. log: ${logFile}`);
  }
  if (lockHash(project) !== project.lockSha256) fail(`the lockfile of ${project.dir} changed during the run`);
  const records = existsSync(samples) ? readFileSync(samples, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  // Every record of this unit run carries its session id, side and round, and one of the unit's scenarios.
  const foreign = records.filter((r) => r.session !== session || r.side !== side || r.round !== round || !UNITS[unit].includes(r.scenario));
  if (foreign.length) fail(`${foreign.length} records in ${samples} do not belong to this unit run (session ${session})`, 3);
  return { records, unit: { side, round, unit, session, startedAt, seconds, log: logFile, load: summary, loadSamples: load } };
}
const UNIT_LIST = unitsFor(scenarios);

/**
 * After the last unit run (review m0-part2d-a finding 16): the installed package of every measured project is verified
 * against its archive again (verify-install.mjs, or the archive bytes), the lockfile hash, the config copy, the tool
 * fingerprint and the scenario sources are as they were at the start. Any difference voids the result: exit 3,
 * nothing written to --out.
 */
function finalIdentityCheck(list) {
  const problems = [];
  if (selfFingerprint(import.meta.url).sha256 !== START_FINGERPRINT) problems.push('the tool fingerprint changed');
  if (dirDigest(path.join(HERE, 'scenarios')) !== START_SCENARIOS) problems.push('the scenario sources changed');
  for (const project of list) {
    const v = verifyInstalled(project.dir, project.prov, `${project.side}-final`);
    if (!v.ok) problems.push(`${project.side}: the installed package no longer matches its archive (${v.tool}: ${v.detail})`);
    if (lockHash(project) !== project.lockSha256) problems.push(`${project.side}: the lockfile changed`);
    const copy = path.join(project.dir, CONFIG_COPY);
    if (!existsSync(copy) || sha256(readFileSync(copy)) !== START_CONFIG) problems.push(`${project.side}: the Vitest config copy changed`);
  }
  if (problems.length) {
    console.error(`\nNOT A GATE VERDICT: what was measured is no longer what the run started with (nothing written to --out):\n  ${problems.join('\n  ')}`);
    process.exit(3);
  }
  return { checkedAt: new Date().toISOString(), projects: list.map((p) => p.side), ok: true };
}

// ------------------------------------------------------------------------------------------------ facts
const facts = () => {
  const vitestRequire = createRequire(repoRequire.resolve('@vitest/browser-playwright/package.json'));
  let chromium = null;
  try {
    const pwCore = path.dirname(vitestRequire.resolve('playwright-core/package.json'));
    const b = JSON.parse(readFileSync(path.join(pwCore, 'browsers.json'), 'utf8')).browsers;
    const shell = b.find((x) => x.name === 'chromium-headless-shell') || b.find((x) => x.name === 'chromium');
    chromium = { browserVersion: shell.browserVersion, revision: shell.revision, build: shell.name, playwright: versionOf('playwright-core', vitestRequire) };
  } catch { /* reported as null */ }
  return {
    node: process.version,
    vitest: versionOf('vitest'),
    vite: versionOf('vite', createRequire(repoRequire.resolve('vitest/package.json'))),
    chromium,
    react: versionOf('react'),
    platform: `${os.platform()} ${os.release()} ${os.arch()}`,
    os: `${os.type()} ${os.release()}`,
    cpu: os.cpus()[0]?.model ?? null,
    cores: os.cpus().length,
    memoryGB: Math.round(os.totalmem() / 2 ** 30),
    power: readPower('start'),
    loadavgStart: os.loadavg().map((x) => +x.toFixed(2)),
  };
};

/**
 * Writes the result into --out, which must not exist: a temporary file in the same directory, linked into place
 * (link fails if --out appeared meanwhile), then the temporary name removed. Nothing is written before this point.
 */
function publish(result) {
  const out = path.resolve(opts.out);
  const tmp = path.join(path.dirname(out), `.${path.basename(out)}.${process.pid}.tmp`);
  writeFileSync(tmp, `${JSON.stringify(result, null, 2)}\n`, { flag: 'wx' });
  try { linkSync(tmp, out); } catch (e) { unlinkSync(tmp); fail(`cannot publish ${out}: ${e.code ?? e.message} (it must not exist)`, 2); }
  unlinkSync(tmp);
  console.log(`\nperf: wrote ${out}${result.verdict ? ` (verdict: ${result.verdict})` : ''}`);
}

/** Validates the records of one side; on a problem nothing is written to --out (exit 3, diagnostics in the logs). */
function requireValid(records, expect, label) {
  const problems = validateRecords(records, expect);
  if (!problems.length) return;
  const file = path.join(logs, `${stamp}-${process.pid}-invalid.json`);
  writeFileSync(file, `${JSON.stringify({ label, expect, problems, records }, null, 2)}\n`);
  console.error(`\nNOT A GATE VERDICT: the ${label} records are incomplete or malformed (nothing written to --out; details ${file}):\n  ${problems.slice(0, 20).join('\n  ')}${problems.length > 20 ? `\n  ... ${problems.length - 20} more` : ''}`);
  process.exit(3);
}

// ------------------------------------------------------------------------------------------------ main
const factsAtStart = facts();
const provs = pair
  ? { control: provenance(opts.control, opts['control-manifest'], true), candidate: provenance(opts.candidate, opts['candidate-manifest'], true) }
  : { archive: provenance(opts.archive, opts.manifest, false) };
// A pair installs both projects fresh, every time: both sides start from the same state (no cache warm on one side).
const projects = Object.fromEntries(Object.entries(provs).map(([side, p]) => [side, install(side, p, pair)]));
for (const [side, p] of Object.entries(projects)) {
  console.log(`perf: ${side} = ${p.prov.archive.file} sha256 ${p.prov.archive.sha256} (${p.prov.manifest ? `manifest ${p.prov.manifest.sha8}` : 'no manifest'}; ${p.fresh ? `installed in ${p.durationS} s` : 'install reused'}; ${p.verify.tool}: ${p.verify.detail})`);
}
let pairInfo = null;
if (pair) {
  const diff = thirdPartyDiff(projects.control.thirdParty, projects.candidate.thirdParty);
  if (diff.length) refuse(`control and candidate resolve different third-party packages (version or integrity); the pair would not measure the archives alone:\n  ${diff.slice(0, 30).join('\n  ')}`);
  pairInfo = { kind: pairKind(projects.control.prov, projects.candidate.prov), thirdPartyPackages: Object.keys(projects.control.thirdParty).length, thirdPartyIdentical: true };
  console.log(`perf: pair: ${pairInfo.kind}; ${pairInfo.thirdPartyPackages} third-party packages, same versions and integrity on both sides`);
}
if (opts['install-only']) { console.log('perf: install only, nothing measured (exit 7)'); process.exit(7); }

const sideRecord = (p) => ({ archive: p.prov.archive, manifest: p.prov.manifest, version: p.pkg.version, project: p.dir, fresh: p.fresh, installedAt: p.installedAt, lockSha256: p.lockSha256, verifyInstall: p.verify, thirdPartyDigest: p.thirdPartyDigest });
const base = {
  tool: 'perf',
  schema: SCHEMA,
  measured: new Date().toISOString(),
  entry: 'compatible',
  settings: { warmups, runs, rounds, repeat, tolerancePct: TOLERANCE_PCT, only },
  rules: { prescribed: PRESCRIBED, tolerancePct: TOLERANCE_PCT, resolutionMs: RESOLUTION_MS, smallMs: SMALL_MS, informational: INFORMATIONAL },
  tool_fingerprint: START_FINGERPRINT,
  facts: factsAtStart,
};

// The A/A reference (pair mode): a control/candidate pair is trusted only after an A/A of the control archive in two
// fresh projects passed on this machine with this tool. A pair of one archive with itself is its own A/A.
let aaReference = null;
const isAA = pair && pairInfo.kind.startsWith('A/A');
if (pair && !isAA) {
  if (!opts.aa) aaReference = { problems: ['no --aa <A/A result> given'] };
  else {
    // Read once: the bytes that are validated are the bytes that are hashed (review m0-part2d-a finding 16).
    if (!existsSync(opts.aa)) refuse(`--aa ${opts.aa} does not exist`);
    const raw = readFileSync(opts.aa);
    let doc = null;
    try { doc = JSON.parse(raw.toString('utf8')); } catch (e) { refuse(`--aa ${opts.aa} is not JSON: ${e.message}`); }
    const problems = validateAaReference(doc, { controlSha256: projects.control.prov.archive.sha256, fingerprint: base.tool_fingerprint, facts: factsAtStart, now: new Date() });
    aaReference = { file: path.resolve(opts.aa), sha256: sha256(raw), measured: doc?.measured ?? null, problems };
  }
  console.log(aaReference.problems.length ? `perf: A/A reference not usable: ${aaReference.problems.join('; ')}` : `perf: A/A reference ${aaReference.file} (measured ${aaReference.measured}) passed`);
}

if (pair) {
  const per = runs / rounds;
  const staticReasons = gateValidity({ settings: { runs, warmups, rounds, only }, power: ['AC Power'] });
  const maxAttempts = staticReasons.length ? 1 : PRESCRIBED.attempts;
  const attempts = [];
  let verdict = null;
  for (let att = 1; att <= maxAttempts; att++) {
    const roundNumbers = Array.from({ length: rounds }, (_, i) => (att - 1) * rounds + i + 1);
    const recs = { control: [], candidate: [] };
    const sessions = [];
    // Interleaved unit by unit (core.mjs unitOrder): C,K / K,C / C,K ... over the scenario files of every round.
    for (const round of roundNumbers) {
      for (const [u, unit] of UNIT_LIST.entries()) {
        for (const side of unitOrder(round, u)) {
          const s = await unitRun(projects[side], side, round, per, unit);
          recs[side].push(...s.records);
          sessions.push(s.unit);
        }
      }
    }
    for (const side of ['control', 'candidate']) requireValid(recs[side], { side, rounds: roundNumbers, warmups, perRound: per, scenarios }, `${side} (attempt ${att})`);
    attempts.push({ attempt: att, rounds: roundNumbers, sessions, records: recs });
    verdict = pairVerdict(attempts.map((a) => a.records), scenarios);
    const onMains = powerReadings.every((p) => p.power === 'AC Power');
    if (verdict.verdict !== 'inconclusive' || !onMains) break;
    if (att < maxAttempts) console.log(`perf: attempt ${att} inconclusive (${verdict.inconclusive.join(', ')}); repeating (${att + 1} of at most ${maxAttempts})`);
  }
  const finalCheck = finalIdentityCheck([projects.control, projects.candidate]);
  readPower('end');
  const reasons = gateValidity({ settings: { runs, warmups, rounds, only }, power: powerReadings.map((p) => p.power) });
  if (!projects.control.fresh || !projects.candidate.fresh) reasons.push('the two projects were not both installed fresh for this pair');
  if (aaReference?.problems.length) reasons.push(`no passing A/A reference: ${aaReference.problems.join('; ')}`);
  const identical = sameBytes(projects.control.prov, projects.candidate.prov);
  printPair(verdict, reasons, identical);
  if (identical && !reasons.length && (verdict.verdict === 'fail' || verdict.verdict === 'inconclusive')) {
    console.error(`\nHARNESS DIFFERENCE: the two archives are byte-identical (sha256 ${projects.control.prov.archive.sha256}), so this difference was made by the harness or the machine, not by the archive. Not "slower"; not a pass.`);
  }
  const last = verdict.attempts.at(-1);
  const result = {
    ...base,
    mode: 'pair',
    pair: pairInfo,
    control: sideRecord(projects.control),
    candidate: sideRecord(projects.candidate),
    power: { readings: powerReadings.map((p) => p.power), log: powerReadings },
    loadavgEnd: os.loadavg().map((x) => +x.toFixed(2)),
    finalIdentityCheck: finalCheck,
    verdict: pairWord(verdict.verdict, reasons, identical),
    identicalBytes: identical,
    aaReference: isAA ? 'this pair is an A/A' : aaReference,
    measuredVerdict: verdict.verdict,
    gate: !reasons.length && verdict.verdict !== 'invalid',
    notAGateVerdict: reasons,
    slower: verdict.failed,
    inconclusive: verdict.verdict === 'inconclusive' ? verdict.inconclusive : [],
    metrics: last.metrics,
    attemptVerdicts: verdict.attempts.map((a) => a.verdict),
    pooledOverAttempts: Object.fromEntries(Object.entries(verdict.pooled.metrics).map(([k, m]) => [k, { control: m.control.median, candidate: m.candidate.median, changePct: m.changePct, verdict: m.verdict }])),
    attempts: attempts.map((a) => ({ attempt: a.attempt, rounds: a.rounds, units: a.sessions, records: a.records })),
  };
  // The result must pass the same validation a later reader applies (an A/A reference, a replay): a harness defect
  // that writes an inconsistent result stops here, with nothing written to --out.
  const self = validatePairResult(JSON.parse(JSON.stringify(result)));
  if (self.problems.length) {
    const file = path.join(logs, `${stamp}-${process.pid}-invalid-result.json`);
    writeFileSync(file, `${JSON.stringify({ problems: self.problems, result }, null, 2)}\n`);
    console.error(`\nNOT A GATE VERDICT: the result does not validate (nothing written to --out; details ${file}):\n  ${self.problems.slice(0, 20).join('\n  ')}`);
    process.exit(3);
  }
  publish(result);
  const code = pairExit(verdict.verdict, reasons, identical, isAA);
  if (code === 8) console.log('\nA/A PASSED (exit 8): usable as the --aa reference of a control/candidate pair; it is not a gate verdict on any archive.');
  else if (code === 0) console.log('\nGATE VERDICT: control/candidate pair within tolerance (exit 0).');
  process.exit(code);
}

// single and repeat modes (diagnostic: never a gate verdict)
const project = projects.archive;
const sessionResults = [];
for (let k = 1; k <= repeat; k++) {
  const records = [];
  const units = [];
  for (const unit of UNIT_LIST) {
    const s = await unitRun(project, 'archive', k, runs, unit);
    records.push(...s.records);
    units.push(s.unit);
  }
  requireValid(records, { side: 'archive', rounds: [k], warmups, perRound: runs, scenarios }, `session ${k}`);
  sessionResults.push({ records, units, seconds: r3(units.reduce((a, u) => a + u.seconds, 0)), metrics: summarise(collect(records, scenarios)) });
}
const finalCheck = finalIdentityCheck([project]);
readPower('end');
const pooled = summarise(collect(sessionResults.flatMap((s) => s.records), scenarios));
let noise = null;
if (repeat > 1) {
  noise = {};
  for (const key of metricKeys(scenarios)) {
    const medians = sessionResults.map((s) => s.metrics[key].median);
    const lo = Math.min(...medians);
    const hi = Math.max(...medians);
    const spreadPct = lo > 0 ? ((hi - lo) / lo) * 100 : hi === lo ? 0 : null;
    noise[key] = { sessionMedians: medians, spreadPct: spreadPct === null ? null : +spreadPct.toFixed(1), withinTolerance: spreadPct !== null && spreadPct <= TOLERANCE_PCT };
  }
}
const metrics = Object.fromEntries(Object.entries(pooled).map(([k, m]) => [k, { ...m, gate: gateOf(k), ...(INFORMATIONAL[k] ? { informational: INFORMATIONAL[k] } : {}) }]));
table(Object.entries(metrics).map(([k, m]) => ({
  metric: k, median: fmt(m.median), p25: fmt(m.p25), p75: fmt(m.p75), min: fmt(m.min), max: fmt(m.max), runs: m.runs, first: fmt(m.first),
  ...(noise ? { spread: noise[k].spreadPct === null ? 'n/a' : `${noise[k].spreadPct} %` } : {}),
  ...(m.informational ? { note: 'informational' } : {}),
})));
let worse = null;
if (baselineDoc) worse = printStoredCheck(metrics, baselineDoc.metrics, opts.check);
const result = {
  ...base,
  mode: repeat > 1 ? 'repeat' : 'single',
  ...sideRecord(project),
  sessions: sessionResults.map((s, i) => ({ session: i + 1, seconds: s.seconds, units: s.units })),
  power: { readings: powerReadings.map((p) => p.power), log: powerReadings },
  loadavgEnd: os.loadavg().map((x) => +x.toFixed(2)),
  finalIdentityCheck: finalCheck,
  metrics,
  ...(noise ? { noise: { method: `${repeat} independent sessions on the same archive; spread = (max - min) / min of the session medians (reported only; the informational set is the explicit list)`, tolerancePct: TOLERANCE_PCT, perMetric: noise } } : {}),
  ...(baselineDoc ? { check: { diagnosticOnly: true, baseline: path.resolve(opts.check), baselineSha256: sha256(readFileSync(opts.check)), baselinePower: baselineDoc.facts?.power ?? null, worse } } : {}),
  records: sessionResults.map((s) => s.records),
};
publish(result);
if (noise) {
  const over = Object.entries(noise).filter(([, v]) => !v.withinTolerance).map(([k, v]) => `${k} (${v.spreadPct} %)`);
  console.log(over.length ? `\nsession spread above ${TOLERANCE_PCT} %: ${over.join(', ')}` : `\nevery metric's session spread is within ${TOLERANCE_PCT} %`);
}
console.log(`\nDIAGNOSTIC ONLY (exit ${worse?.length ? 1 : 7}): a ${repeat > 1 ? 'repeat' : 'single'} run measures one archive; it is never a gate verdict.`);
process.exit(worse?.length ? 1 : 7);
