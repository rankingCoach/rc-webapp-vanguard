// Run-time speed benchmarks on a packed archive (plan 02 §5, BL-R9). Never shipped, not part of `pnpm test`.
//
// The control is an upstream commit that never contains these files, so the scenarios never run against src/: they
// are copied into a scratch consumer project where the archive is installed, and the same scenario code runs once per
// archive. Scenarios import only public specifiers (`@rankingcoach/vanguard/Button`, ...) and the stylesheet
// (`@rankingcoach/vanguard/style.css`) the way a consumer's bundler loads it.
//
// Usage:
//   node run.mjs --control <a.tgz> --candidate <b.tgz> --out <pair.json> [--work <dir>]          (the gate)
//   node run.mjs --archive <path.tgz> --out <result.json> [--check <baseline.json>] [--work <dir>]  (diagnostic)
//   node run.mjs --archive <path.tgz> --out <result.json> --repeat 3                     (noise: k sessions, spread)
//   node run.mjs --from <result.json> --check <baseline.json>       (compare two stored results, measure nothing)
//   node run.mjs --from <pair.json>                     (judge a stored pair again with these rules, measure nothing)
// Options: --runs 15 --warmups 5 --rounds 3 (per scenario, per side), --only a,b (scenario names), --entry <template>
//          (from M1: e.g. '@rankingcoach/vanguard/lean/{name}'), --install-only, --manifest / --control-manifest /
//          --candidate-manifest <manifest.json> (default: manifest.json beside the archive, as pack-local writes it).
//
// Pair mode (the gate, plan 02 §5): control and candidate measured back to back, interleaved by rounds (C,K / K,C /
// C,K), each round runs/rounds measured runs after the warm-ups, per scenario. Rules (core.mjs):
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
// Exit codes: 0 pass / within, 1 slower than allowed, 2 usage or refused evidence, 3 not a gate verdict,
// 4 a step failed (install, verification, a scenario threw), 5 inconclusive after the bounded repeats.
//
// @fingerprint-input vitest.config.mjs
// @fingerprint-input scenarios/setup.mjs
// @fingerprint-input scenarios/harness.jsx
// @fingerprint-input scenarios/mount.perf.jsx
// @fingerprint-input scenarios/select.perf.jsx
// @fingerprint-input scenarios/datatable.perf.jsx
// @fingerprint-input scenarios/modal.perf.jsx
// @fingerprint-input scenarios/styles.perf.jsx
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readTarGz, sameFile, selfFingerprint } from '../lib/tool-common.mjs';
import {
  PRESCRIBED, SCENARIOS, TOLERANCE_PCT, RESOLUTION_MS, SMALL_MS, INFORMATIONAL, gateOf, gateValidity, metricKeys, pairExit, pairKind,
  pairVerdict, pairWord, summarise, collect, thirdParty, thirdPartyDiff, validateRecords, validateStored, compareStored, r3,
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
options: --runs 15  --warmups 5  --rounds 3  --only <scenario,...>  --entry <specifier template with {name}>
         --install-only  --manifest | --control-manifest | --candidate-manifest <manifest.json>
A pair with fewer runs, warm-ups or rounds, with --only, or not on mains power is measured but is not a gate verdict
(exit 3). Exit: 0 pass, 1 slower, 2 usage/refused, 3 not a gate verdict, 4 step failed, 5 inconclusive.
Start measuring runs through tools/with-heavy-lock.sh (installs and timing runs are heavy).`;

// ------------------------------------------------------------------------------------------------ arguments
const VALUE_FLAGS = ['--archive', '--out', '--check', '--work', '--control', '--candidate', '--rounds', '--runs', '--warmups',
  '--only', '--entry', '--repeat', '--from', '--manifest', '--control-manifest', '--candidate-manifest'];
const BARE_FLAGS = ['--install-only', '--help', '-h'];
const opts = {};
{
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--baseline-from') usage('--baseline-from was removed: the informational set is the explicit list in core.mjs, never copied from a noise result');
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
  for (const f of ['archive', 'control', 'candidate', 'repeat', 'only', 'install-only', 'runs', 'warmups', 'rounds', 'entry']) if (opts[f]) usage(`--from takes no --${f}`);
} else {
  if (pair && !(opts.control && opts.candidate)) usage('pair mode needs --control and --candidate');
  if (pair && opts.archive) usage('--archive and --control/--candidate exclude each other');
  if (!pair && !opts.archive) usage('--archive, --control/--candidate or --from is required');
  if (!opts.out && !opts['install-only']) usage('--out is required');
  if (pair && (opts.check || opts.repeat)) usage('--check and --repeat apply to single mode');
  if (pair && opts.manifest) usage('pair mode takes --control-manifest and --candidate-manifest');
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

// --out may name no input, under any spelling, link or hard link (review m0-part2a finding 16).
if (opts.out) {
  for (const input of ['check', 'from', 'archive', 'control', 'candidate', 'manifest', 'control-manifest', 'candidate-manifest']) {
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
    judgeStoredPair(doc);
  }
  if (!opts.check) refuse('--from <result.json> needs --check <baseline.json> (or --from a schema-2 pair result)');
  const from = storedResult(opts.from, '--from');
  const baseline = storedResult(opts.check, 'baseline');
  if (sameFile(opts.from, opts.check)) refuse('--from and --check name the same file');
  const worse = printStoredCheck(from.metrics, baseline.metrics, opts.check);
  process.exit(worse.length ? 1 : 0);
}

function judgeStoredPair(doc) {
  const problems = [];
  if (doc.schema !== 2) problems.push(`schema ${JSON.stringify(doc.schema ?? null)}: a pair recorded before the repair carries no per-round records and cannot be judged again`);
  if (!Array.isArray(doc.attempts) || !doc.attempts.length) problems.push('no attempts');
  if (problems.length) refuse(`--from ${opts.from}:\n  ${problems.join('\n  ')}`);
  const sc = doc.settings?.only?.length ? SCENARIOS.filter((s) => doc.settings.only.includes(s)) : SCENARIOS;
  const per = doc.settings.runs / doc.settings.rounds;
  for (const [i, a] of doc.attempts.entries()) {
    for (const side of ['control', 'candidate']) {
      const p = validateRecords(a.records?.[side], { side, rounds: a.rounds, warmups: doc.settings.warmups, perRound: per, scenarios: sc });
      if (p.length) problems.push(...p.slice(0, 20).map((x) => `attempt ${i + 1}: ${x}`));
    }
  }
  const reasons = [...gateValidity({ settings: doc.settings, power: doc.power?.readings }), ...(doc.provenance?.refused ? ['provenance refused'] : [])];
  if (problems.length) {
    console.error(`not a gate verdict: the stored records are incomplete:\n  ${problems.join('\n  ')}`);
    process.exit(3);
  }
  const v = pairVerdict(doc.attempts.map((a) => a.records), sc);
  printPair(v, reasons);
  process.exit(pairExit(v.verdict, reasons));
}

function printPair(v, reasons) {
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
  if (v.failed.length) console.error(`SLOWER THAN THE CONTROL by more than the tolerance (or a count grew): ${v.failed.join(', ')}`);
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

function install(side, prov) {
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
  if (existsSync(markerFile)) {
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
  return { side, dir, prov, pkg, fresh, durationS, verify, lockSha256: sha256(lockRaw), thirdParty: thirdParty(JSON.parse(lockRaw.toString('utf8')), PKG) };
}
const lockHash = (project) => sha256(readFileSync(path.join(project.dir, 'package-lock.json')));

// ------------------------------------------------------------------------------------------------ sessions
const VITEST = path.join(path.dirname(repoRequire.resolve('vitest/package.json')), 'vitest.mjs');
const CONFIG = path.join(HERE, 'vitest.config.mjs');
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

// Clean per run: Vite's dependency optimizer cache is removed once before the first session of a project in this run
// (it is rebuilt at server start, before any timing), so no cache of another install or tool version is reused.
const cleared = new Set();
function session(project, side, round, measured) {
  linkRunner(project.dir);
  if (!cleared.has(project.dir)) {
    rmSync(path.join(project.dir, '.vite'), { recursive: true, force: true });
    cleared.add(project.dir);
  }
  // The scenario directory is created clean for every session: a file removed from the tool is not left behind.
  rmSync(path.join(project.dir, 'scenarios'), { recursive: true, force: true });
  cpSync(path.join(HERE, 'scenarios'), path.join(project.dir, 'scenarios'), { recursive: true });
  const samples = path.join(logs, `${stamp}-${process.pid}-${side}-r${round}.ndjson`);
  rmSync(samples, { force: true });
  const env = {
    ...process.env,
    VG_PERF_PROJECT: project.dir,
    VG_PERF_SAMPLES: samples,
    VG_PERF_SETTINGS: JSON.stringify({ warmups, runs: measured, side, round, only }),
    VG_PERF_ENTRY: opts.entry || '',
  };
  delete env.NODE_OPTIONS;
  readPower(`before ${side} round ${round}`);
  const t0 = Date.now();
  process.stdout.write(`perf: ${side} round ${round}: ${warmups} warm-ups + ${measured} runs per scenario ... `);
  const r = sh(process.execPath, [VITEST, 'run', '--config', CONFIG, '--reporter=dot'], { cwd: project.dir, env });
  const logFile = samples.replace(/\.ndjson$/, '.log');
  writeFileSync(logFile, r.out);
  const seconds = Math.round((Date.now() - t0) / 1000);
  console.log(`${seconds} s`);
  readPower(`after ${side} round ${round}`);
  if (r.status !== 0) fail(`vitest failed (${r.status}) for ${side} round ${round}; log: ${logFile}\n${r.out.slice(-3000)}`);
  if (/new dependencies optimized|optimized dependencies changed/i.test(r.out)) {
    fail(`a dependency was discovered mid-run (the runner reloaded); add it to optimizeDeps.include. log: ${logFile}`);
  }
  if (lockHash(project) !== project.lockSha256) fail(`the lockfile of ${project.dir} changed during the run`);
  const records = existsSync(samples) ? readFileSync(samples, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  return { records, seconds, log: logFile };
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
const projects = Object.fromEntries(Object.entries(provs).map(([side, p]) => [side, install(side, p)]));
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
if (opts['install-only']) process.exit(0);

const sideRecord = (p) => ({ archive: p.prov.archive, manifest: p.prov.manifest, version: p.pkg.version, project: p.dir, lockSha256: p.lockSha256, verifyInstall: p.verify });
const base = {
  tool: 'perf',
  schema: 2,
  measured: new Date().toISOString(),
  entry: opts.entry || 'compatible',
  settings: { warmups, runs, rounds, repeat, tolerancePct: TOLERANCE_PCT, only },
  rules: { prescribed: PRESCRIBED, tolerancePct: TOLERANCE_PCT, resolutionMs: RESOLUTION_MS, smallMs: SMALL_MS, informational: INFORMATIONAL },
  tool_fingerprint: selfFingerprint(import.meta.url).sha256,
  facts: factsAtStart,
};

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
    for (const round of roundNumbers) {
      const order = round % 2 === 1 ? ['control', 'candidate'] : ['candidate', 'control'];
      for (const side of order) {
        const s = session(projects[side], side, round, per);
        recs[side].push(...s.records);
        sessions.push({ side, round, seconds: s.seconds, log: s.log });
      }
    }
    for (const side of ['control', 'candidate']) requireValid(recs[side], { side, rounds: roundNumbers, warmups, perRound: per, scenarios }, `${side} (attempt ${att})`);
    attempts.push({ attempt: att, rounds: roundNumbers, sessions, records: recs });
    verdict = pairVerdict(attempts.map((a) => a.records), scenarios);
    const onMains = powerReadings.every((p) => p.power === 'AC Power');
    if (verdict.verdict !== 'inconclusive' || !onMains) break;
    if (att < maxAttempts) console.log(`perf: attempt ${att} inconclusive (${verdict.inconclusive.join(', ')}); repeating (${att + 1} of at most ${maxAttempts})`);
  }
  readPower('end');
  const reasons = gateValidity({ settings: { runs, warmups, rounds, only }, power: powerReadings.map((p) => p.power) });
  printPair(verdict, reasons);
  const last = verdict.attempts.at(-1);
  const result = {
    ...base,
    mode: 'pair',
    pair: pairInfo,
    control: sideRecord(projects.control),
    candidate: sideRecord(projects.candidate),
    power: { readings: powerReadings.map((p) => p.power), log: powerReadings },
    loadavgEnd: os.loadavg().map((x) => +x.toFixed(2)),
    verdict: pairWord(verdict.verdict, reasons),
    measuredVerdict: verdict.verdict,
    gate: !reasons.length && verdict.verdict !== 'invalid',
    notAGateVerdict: reasons,
    slower: verdict.failed,
    inconclusive: verdict.verdict === 'inconclusive' ? verdict.inconclusive : [],
    metrics: last.metrics,
    attemptVerdicts: verdict.attempts.map((a) => a.verdict),
    pooledOverAttempts: Object.fromEntries(Object.entries(verdict.pooled.metrics).map(([k, m]) => [k, { control: m.control.median, candidate: m.candidate.median, changePct: m.changePct, verdict: m.verdict }])),
    attempts: attempts.map((a) => ({ attempt: a.attempt, rounds: a.rounds, sessions: a.sessions, records: a.records })),
  };
  writeFileSync(path.resolve(opts.out), `${JSON.stringify(result, null, 2)}\n`);
  console.log(`\nperf: wrote ${path.resolve(opts.out)} (verdict: ${result.verdict})`);
  process.exit(pairExit(verdict.verdict, reasons));
}

// single and repeat modes (diagnostic: never a gate verdict)
const project = projects.archive;
const sessionResults = [];
for (let k = 1; k <= repeat; k++) {
  const s = session(project, 'archive', k, runs);
  requireValid(s.records, { side: 'archive', rounds: [k], warmups, perRound: runs, scenarios }, `session ${k}`);
  sessionResults.push({ ...s, metrics: summarise(collect(s.records, scenarios)) });
}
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
  sessions: sessionResults.map((s, i) => ({ session: i + 1, seconds: s.seconds, log: s.log })),
  power: { readings: powerReadings.map((p) => p.power), log: powerReadings },
  loadavgEnd: os.loadavg().map((x) => +x.toFixed(2)),
  metrics,
  ...(noise ? { noise: { method: `${repeat} independent sessions on the same archive; spread = (max - min) / min of the session medians (reported only; the informational set is the explicit list)`, tolerancePct: TOLERANCE_PCT, perMetric: noise } } : {}),
  ...(baselineDoc ? { check: { diagnosticOnly: true, baseline: path.resolve(opts.check), baselineSha256: sha256(readFileSync(opts.check)), baselinePower: baselineDoc.facts?.power ?? null, worse } } : {}),
  records: sessionResults.map((s) => s.records),
};
writeFileSync(path.resolve(opts.out), `${JSON.stringify(result, null, 2)}\n`);
console.log(`\nperf: wrote ${path.resolve(opts.out)}`);
if (noise) {
  const over = Object.entries(noise).filter(([, v]) => !v.withinTolerance).map(([k, v]) => `${k} (${v.spreadPct} %)`);
  console.log(over.length ? `\nsession spread above ${TOLERANCE_PCT} %: ${over.join(', ')}` : `\nevery metric's session spread is within ${TOLERANCE_PCT} %`);
}
process.exit(worse?.length ? 1 : 0);
