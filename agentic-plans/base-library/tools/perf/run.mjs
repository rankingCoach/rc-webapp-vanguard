// Run-time speed benchmarks on a packed archive (plan 02 §5, BL-R9). Never shipped, not part of `pnpm test`.
//
// The control is an upstream commit that never contains these files, so the scenarios never run against src/: they
// are copied into a scratch consumer project where the archive is installed, and the same scenario code runs once per
// archive. Scenarios import only public specifiers (`@rankingcoach/vanguard/Button`, ...) and the stylesheet
// (`@rankingcoach/vanguard/style.css`) the way a consumer's bundler loads it.
//
// Usage:
//   node run.mjs --archive <path.tgz> --out <result.json> [--check <baseline.json>] [--work <dir>]
//   node run.mjs --control <a.tgz> --candidate <b.tgz> --out <result.json> [--rounds 3] [--work <dir>]
//   node run.mjs --archive <path.tgz> --out <result.json> --repeat 3            (noise: k sessions, spread of medians)
// Options: --runs 15 --warmups 5 (per scenario, per side), --only a,b (scenario names), --entry <template>
//          (from M1: e.g. '@rankingcoach/vanguard/lean/{name}'), --install-only, --baseline-from <result.json>
//          (--repeat only: copy the informational marks of an earlier noise result).
//
// Single mode: one session, `runs` measured runs per scenario after `warmups`. --check compares each metric's median
//   with the baseline's: exit 1 when a gated metric is more than 10 % slower (counts: any increase).
// Pair mode: control and candidate measured back to back in one session, interleaved by rounds (C,K / K,C / C,K ...),
//   each round `runs / rounds` measured runs after `warmups` warm-ups per scenario; medians over the pooled runs.
//   Exit 1 when a gated metric's candidate median is more than 10 % above the control's (counts: any increase).
// Repeat mode: `repeat` independent sessions on one archive; per metric the session medians and their spread
//   (max - min) / min. A metric whose spread is above the tolerance is marked informational in the result.
//
// Metrics marked informational (by the noise measurement recorded in INFORMATIONAL below, or in the --check baseline)
// are reported, never gated. The tolerance is never widened.
//
// Heavy: installing the archive and every measuring run. The tool does not take the lock itself (the lock is not
// re-entrant); start it through tools/with-heavy-lock.sh. Exit codes: 0 ok, 1 slower than allowed, 2 usage,
// 4 a step failed (install, a scenario threw).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../../..');
const PKG = '@rankingcoach/vanguard';
const PACKS = process.env.VG_PACKS || path.join(os.homedir(), 'Projects/vanguard-packs');
const TOLERANCE_PCT = 10;

const USAGE = `usage:
  node run.mjs --archive <path.tgz> --out <result.json> [--check <baseline.json>] [--work <dir>]
  node run.mjs --control <a.tgz> --candidate <b.tgz> --out <result.json> [--rounds 3] [--work <dir>]
  node run.mjs --archive <path.tgz> --out <result.json> --repeat <k> [--work <dir>]
options: --runs 15  --warmups 5  --only <scenario,...>  --entry <specifier template with {name}>
         --install-only  --baseline-from <noise result.json>
Start it through tools/with-heavy-lock.sh (installs and timing runs are heavy).`;

// ------------------------------------------------------------------------------------------------ metric rules
// How each metric is gated. pct: median may be at most TOLERANCE_PCT above the reference. abs: a count, any increase
// fails. none: reported only (with the reason).
const RULES = [
  { match: /\/retainedNodes$/, gate: 'abs' },
  { match: /./, gate: 'pct' },
];
// Metrics whose run-to-run spread on this laptop is above the tolerance (measured with --repeat; see the report in
// BL/baseline/perf-*.json `noise`). Filled from the measurement, never to hide a regression.
// 2026-12-15, control 2b683654, three sessions of 5 + 15 runs: the session medians of type3SyncMs spread 8.2 %, 13.2 %
// and 23.1 % in three noise measurements, and an A/A pair (identical dist on both sides) read +9.9 %. It is a single
// 7 ms step whose cost depends on where the focused option lands; the typeahead buffer only resets after a 500 ms timer,
// so the step cannot be repeated cheaply within a run.
const INFORMATIONAL = {
  'select-1000/type3SyncMs': 'informational, spread 23.1 % (2026-12-15, control 2b683654)',
};

// A median below this is too close to the timer and Profiler resolution (0.1 ms steps) for a percentage gate: one
// step is already more than the tolerance.
const MIN_GATED_MS = 1;

const ruleFor = (key, baseline, median) => {
  if (/Ms$/.test(key) && typeof median === 'number' && median < MIN_GATED_MS) {
    return { gate: 'none', why: `below resolution (median ${median} ms < ${MIN_GATED_MS} ms)` };
  }
  const marked = baseline?.metrics?.[key]?.informational ?? INFORMATIONAL[key];
  const rule = RULES.find((r) => r.match.test(key));
  if (marked && rule.gate === 'pct') return { gate: 'none', why: typeof marked === 'string' ? marked : `informational, ${marked}` };
  return rule;
};

// ------------------------------------------------------------------------------------------------ arguments
const VALUE_FLAGS = ['--archive', '--out', '--check', '--work', '--control', '--candidate', '--rounds', '--runs', '--warmups',
  '--only', '--entry', '--repeat', '--baseline-from'];
const BARE_FLAGS = ['--install-only', '--help', '-h'];
const opts = {};
{
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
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
if (opts.help || opts.h) usage();
const pair = Boolean(opts.control || opts.candidate);
if (pair && !(opts.control && opts.candidate)) usage('pair mode needs --control and --candidate');
if (pair && opts.archive) usage('--archive and --control/--candidate exclude each other');
if (!pair && !opts.archive) usage('--archive or --control/--candidate is required');
if (!opts.out && !opts['install-only']) usage('--out is required');
if (pair && (opts.check || opts.repeat)) usage('--check and --repeat apply to single mode');
const int = (v, d, name) => {
  if (v === undefined) return d;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) usage(`${name} must be a positive integer`);
  return n;
};
const runs = int(opts.runs, 15, '--runs');
const warmups = opts.warmups === '0' ? 0 : int(opts.warmups, 5, '--warmups');
const rounds = pair ? int(opts.rounds, 3, '--rounds') : 1;
const repeat = int(opts.repeat, 1, '--repeat');
const only = opts.only ? opts.only.split(',').map((s) => s.trim()).filter(Boolean) : [];
if (pair && runs % rounds !== 0) usage(`--runs (${runs}) must be divisible by --rounds (${rounds})`);
const work = path.resolve(opts.work || path.join(PACKS, '.work/perf'));

// ------------------------------------------------------------------------------------------------ helpers
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const sh = (cmd, args, o = {}) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, ...o });
  return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
};
const fail = (message, code = 4) => {
  console.error(`perf: ${message}`);
  process.exit(code);
};
const repoRequire = createRequire(path.join(REPO, 'package.json'));
const versionOf = (name, from = repoRequire) => {
  try {
    return JSON.parse(readFileSync(from.resolve(`${name}/package.json`), 'utf8')).version;
  } catch {
    return null;
  }
};

// Reads package/package.json out of the archive without extracting it.
const archivePackageJson = (file) => {
  const r = sh('tar', ['-xOzf', file, 'package/package.json']);
  if (r.status !== 0) fail(`cannot read package.json from ${file}\n${r.out}`);
  return JSON.parse(r.out);
};

// ------------------------------------------------------------------------------------------------ install
// A consumer project per archive: <work>/projects/<sha12>. React and react-dom at the repository's own version, the
// other peers at the archive's exact peer versions, then the archive itself, in one `npm install` (dependencies of the
// archive resolved by npm as a consumer gets them). --ignore-scripts as in the user's ~/.npmrc. Reused when its marker
// records the same archive hash and the same recipe.
function install(archive) {
  const file = path.resolve(archive);
  if (!existsSync(file)) fail(`no archive at ${file}`, 2);
  const buf = readFileSync(file);
  const info = { file, bytes: buf.length, sha256: sha256(buf) };
  const pkg = archivePackageJson(file);
  if (pkg.name !== PKG) fail(`${file} is ${pkg.name}, not ${PKG}`, 2);
  const react = versionOf('react');
  const reactDom = versionOf('react-dom');
  const peers = Object.entries(pkg.peerDependencies || {})
    .filter(([name]) => name !== 'react' && name !== 'react-dom')
    .map(([name, range]) => {
      if (!/^\d+\.\d+\.\d+/.test(range)) fail(`peer ${name}@${range} of the archive is not an exact version; extend the recipe`);
      return `${name}@${range}`;
    });
  const specs = [`react@${react}`, `react-dom@${reactDom}`, ...peers, file];
  const npm = sh('npm', ['--version']).out.trim();
  const recipe = { archiveSha256: info.sha256, specs: specs.slice(0, -1), npm, node: process.version };
  const dir = path.join(work, 'projects', info.sha256.slice(0, 12));
  const markerFile = path.join(dir, '.vg-perf-install.json');
  if (existsSync(markerFile)) {
    const marker = JSON.parse(readFileSync(markerFile, 'utf8'));
    if (JSON.stringify(marker.recipe) === JSON.stringify(recipe)) return { dir, info, pkg, marker, fresh: false };
  }
  if (existsSync(dir)) {
    if (!existsSync(markerFile) && readdirSync(dir).length) fail(`${dir} exists and was not made by this tool; pass another --work`, 2);
    rmSync(dir, { recursive: true, force: true });
  }
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'package.json'), `${JSON.stringify({ name: 'vg-perf-consumer', version: '0.0.0', private: true, type: 'module' }, null, 2)}\n`);
  // Its own .npmrc keeps a parent configuration out; the registry and auth still come from ~/.npmrc.
  writeFileSync(path.join(dir, '.npmrc'), 'package-lock=true\n');
  console.log(`perf: installing ${path.basename(file)} (${info.sha256.slice(0, 12)}) into ${dir}`);
  const t0 = Date.now();
  const r = sh('npm', ['install', '--save-exact', '--ignore-scripts', '--no-audit', '--no-fund', '--no-update-notifier', '--loglevel=error', ...specs], { cwd: dir });
  if (r.status !== 0) fail(`npm install failed in ${dir}\n${r.out.slice(-4000)}`);
  const installed = JSON.parse(readFileSync(path.join(dir, 'node_modules', PKG, 'package.json'), 'utf8'));
  if (installed.version !== pkg.version) fail(`installed ${PKG}@${installed.version}, archive says ${pkg.version}`);
  const lock = readFileSync(path.join(dir, 'package-lock.json'));
  const marker = { recipe, installed: new Date().toISOString(), durationS: Math.round((Date.now() - t0) / 1000), lockSha256: sha256(lock) };
  writeFileSync(markerFile, `${JSON.stringify(marker, null, 2)}\n`);
  return { dir, info, pkg, marker, fresh: true };
}

// The resolved third-party dependency set of a project (everything but the archive), to show that control and
// candidate measure on the same dependencies.
const thirdPartyLock = (dir) => {
  const lock = JSON.parse(readFileSync(path.join(dir, 'package-lock.json'), 'utf8'));
  return Object.entries(lock.packages || {})
    .filter(([p]) => p && p !== `node_modules/${PKG}`)
    .map(([p, v]) => `${p}@${v.version}`)
    .sort();
};

// ------------------------------------------------------------------------------------------------ sessions
const VITEST = path.join(path.dirname(repoRequire.resolve('vitest/package.json')), 'vitest.mjs');
const CONFIG = path.join(HERE, 'vitest.config.mjs');
const logs = path.join(work, 'logs');
mkdirSync(logs, { recursive: true });
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '');

// The test runner is the repository's own (no second Vitest is installed): its packages are linked into the scratch
// project, because Vite resolves the browser runner's imports (`vitest/internal/browser`, ...) from the project root.
// Only tooling is linked; React and the archive come from the project's own npm install.
const RUNNER_PACKAGES = ['vitest', '@vitest/browser', '@vitest/browser-playwright'];
function linkRunner(dir) {
  for (const name of RUNNER_PACKAGES) {
    const target = realpathSync(path.dirname(repoRequire.resolve(`${name}/package.json`)));
    const link = path.join(dir, 'node_modules', name);
    if (existsSync(path.join(dir, 'package-lock.json')) && JSON.parse(readFileSync(path.join(dir, 'package-lock.json'), 'utf8')).packages?.[`node_modules/${name}`]) {
      fail(`${name} is installed in ${dir} by npm; the runner link would shadow it`);
    }
    let current = null;
    try { current = lstatSync(link).isSymbolicLink() ? realpathSync(link) : 'not a link'; } catch { /* absent */ }
    if (current === target) continue;
    if (current) rmSync(link, { recursive: true, force: true });
    mkdirSync(path.dirname(link), { recursive: true });
    symlinkSync(target, link, 'dir');
  }
}

// Runs the scenario set once on one installed project; returns the parsed sample records.
function session(project, side, round, measured) {
  linkRunner(project.dir);
  cpSync(path.join(HERE, 'scenarios'), path.join(project.dir, 'scenarios'), { recursive: true, force: true });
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
  const t0 = Date.now();
  process.stdout.write(`perf: ${side} round ${round}: ${warmups} warm-ups + ${measured} runs per scenario ... `);
  const r = sh(process.execPath, [VITEST, 'run', '--config', CONFIG, '--reporter=dot'], { cwd: project.dir, env });
  const logFile = samples.replace(/\.ndjson$/, '.log');
  writeFileSync(logFile, r.out);
  const seconds = Math.round((Date.now() - t0) / 1000);
  console.log(`${seconds} s`);
  if (r.status !== 0) fail(`vitest failed (${r.status}) for ${side} round ${round}; log: ${logFile}\n${r.out.slice(-3000)}`);
  if (/new dependencies optimized|optimized dependencies changed/i.test(r.out)) {
    fail(`a dependency was discovered mid-run (the runner reloaded); add it to optimizeDeps.include. log: ${logFile}`);
  }
  const records = existsSync(samples) ? readFileSync(samples, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  if (!records.length) fail(`no samples were reported; log: ${logFile}`);
  return { records, seconds, log: logFile };
}

// ------------------------------------------------------------------------------------------------ statistics
const quantile = (sorted, q) => {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
};
const r3 = (x) => (x === null || x === undefined ? x : Math.round(x * 1000) / 1000);
const stats = (values) => {
  const s = [...values].sort((a, b) => a - b);
  return { median: r3(quantile(s, 0.5)), p25: r3(quantile(s, 0.25)), p75: r3(quantile(s, 0.75)), min: r3(s[0]), max: r3(s.at(-1)), runs: s.length };
};

// records -> { "<scenario>/<metric>": { values: [], first } } for one side
const collect = (records) => {
  const out = {};
  for (const rec of records) {
    for (const [metric, value] of Object.entries(rec.sample)) {
      const key = `${rec.scenario}/${metric}`;
      out[key] ??= { values: [], first: null };
      if (rec.round === 1 && rec.index === 0) out[key].first = value;
      if (!rec.warmup) out[key].values.push(value);
    }
  }
  return out;
};
const summarise = (collected) =>
  Object.fromEntries(Object.entries(collected).sort().map(([k, v]) => [k, { ...stats(v.values), first: r3(v.first), samples: v.values.map(r3) }]));

// ------------------------------------------------------------------------------------------------ facts
// macOS power source ('AC Power' or 'Battery Power'), recorded and compared because machine state moves single-session
// numbers: on 2026-12-15 the same control archive, measured again two hours after its baseline (both on battery, 75 %
// then about 51 %, the charger plugged and unplugged in between), read 10-35 % slower on 16 metrics. Only a pair run
// (control and candidate back to back, interleaved) is evidence; a --check against a stored baseline is a smoke signal.
const powerSource = () => (process.platform === 'darwin' ? (sh('pmset', ['-g', 'batt']).out.match(/'([^']+)'/)?.[1] ?? null) : null);
const facts = () => {
  const vitestRequire = createRequire(repoRequire.resolve('@vitest/browser-playwright/package.json'));
  let chromium = null;
  try {
    const pwCore = path.dirname(vitestRequire.resolve('playwright-core/package.json'));
    const b = JSON.parse(readFileSync(path.join(pwCore, 'browsers.json'), 'utf8')).browsers;
    const shell = b.find((x) => x.name === 'chromium-headless-shell') || b.find((x) => x.name === 'chromium');
    chromium = { browserVersion: shell.browserVersion, revision: shell.revision, build: shell.name, playwright: versionOf('playwright-core', vitestRequire) };
  } catch { /* reported as null */ }
  const power = powerSource();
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
    power,
    loadavgStart: os.loadavg().map((x) => +x.toFixed(2)),
  };
};

// ------------------------------------------------------------------------------------------------ main
const factsAtStart = facts();
const projects = pair ? { control: install(opts.control), candidate: install(opts.candidate) } : { archive: install(opts.archive) };
for (const [side, p] of Object.entries(projects)) {
  console.log(`perf: ${side} = ${p.info.file} sha256 ${p.info.sha256} (${p.fresh ? `installed in ${p.marker.durationS} s` : 'install reused'})`);
}
if (opts['install-only']) process.exit(0);

const base = {
  tool: 'perf',
  schema: 1,
  measured: new Date().toISOString(),
  entry: opts.entry || 'compatible',
  settings: { warmups, runs, rounds, repeat, tolerancePct: TOLERANCE_PCT, only },
  facts: factsAtStart,
};
const table = (rows) => console.table(rows);
const fmt = (x) => (typeof x === 'number' ? +x.toFixed(2) : x);

if (pair) {
  const { control, candidate } = projects;
  const tpA = thirdPartyLock(control.dir);
  const tpB = thirdPartyLock(candidate.dir);
  const depDiff = [...tpA.filter((x) => !tpB.includes(x)).map((x) => `control only: ${x}`), ...tpB.filter((x) => !tpA.includes(x)).map((x) => `candidate only: ${x}`)];
  const per = runs / rounds;
  const recs = { control: [], candidate: [] };
  const sessions = [];
  for (let round = 1; round <= rounds; round++) {
    const order = round % 2 === 1 ? ['control', 'candidate'] : ['candidate', 'control'];
    for (const side of order) {
      const s = session(projects[side], side, round, per);
      recs[side].push(...s.records);
      sessions.push({ side, round, seconds: s.seconds, log: s.log });
    }
  }
  const A = summarise(collect(recs.control));
  const B = summarise(collect(recs.candidate));
  const rows = [];
  const worse = [];
  for (const key of Object.keys(A)) {
    const a = A[key];
    const b = B[key];
    if (!b) { worse.push(key); rows.push({ metric: key, control: a.median, candidate: 'missing', change: '', verdict: 'FAIL' }); continue; }
    const rule = ruleFor(key, null, a.median);
    const change = a.median ? ((b.median - a.median) / a.median) * 100 : null;
    let verdict = 'ok';
    if (rule.gate === 'pct' && b.median > a.median * (1 + TOLERANCE_PCT / 100)) verdict = 'FAIL';
    if (rule.gate === 'abs' && b.median > a.median) verdict = 'FAIL';
    if (rule.gate === 'none') verdict = `info (${rule.why})`;
    if (verdict === 'FAIL') worse.push(key);
    rows.push({ metric: key, control: fmt(a.median), candidate: fmt(b.median), change: change === null ? '' : `${change.toFixed(1)} %`, ctrlIQR: `${fmt(a.p25)}-${fmt(a.p75)}`, candIQR: `${fmt(b.p25)}-${fmt(b.p75)}`, verdict });
  }
  table(rows);
  const result = {
    ...base,
    mode: 'pair',
    control: { archive: control.info, version: control.pkg.version, project: control.dir, lockSha256: control.marker.lockSha256 },
    candidate: { archive: candidate.info, version: candidate.pkg.version, project: candidate.dir, lockSha256: candidate.marker.lockSha256 },
    thirdPartyDependencyDifferences: depDiff,
    sessions,
    loadavgEnd: os.loadavg().map((x) => +x.toFixed(2)),
    metrics: Object.fromEntries(Object.keys(A).map((k) => [k, { control: A[k], candidate: B[k] ?? null, rule: ruleFor(k, null, A[k].median) }])),
    verdict: worse.length ? 'fail' : 'pass',
    slower: worse,
  };
  result.powerEnd = powerSource();
  if (result.powerEnd !== factsAtStart.power) {
    result.powerChanged = `${factsAtStart.power} -> ${result.powerEnd}`;
    console.warn(`\nperf: WARNING the power source changed during the pair (${result.powerChanged}); rounds are not comparable, re-run on AC.`);
  }
  writeFileSync(path.resolve(opts.out), `${JSON.stringify(result, (k, v) => (v instanceof RegExp ? undefined : v), 2)}\n`);
  if (depDiff.length) console.warn(`\nperf: third-party dependencies differ between the two installs:\n${depDiff.join('\n')}`);
  if (worse.length) {
    console.error(`\nSLOWER THAN THE CONTROL by more than ${TOLERANCE_PCT} % (or a count grew): ${worse.join(', ')}`);
    process.exit(1);
  }
  console.log(`\npair within tolerance (+${TOLERANCE_PCT} % median)`);
  process.exit(0);
}

// single and repeat modes
const project = projects.archive;
const sessionResults = [];
for (let k = 1; k <= repeat; k++) {
  const s = session(project, repeat > 1 ? `session${k}` : 'archive', k, runs);
  sessionResults.push({ ...s, metrics: summarise(collect(s.records)) });
}
const pooled = sessionResults.length === 1 ? sessionResults[0].metrics : summarise(collect(sessionResults.flatMap((s) => s.records)));
let noise = null;
let informational = {};
if (repeat > 1) {
  noise = {};
  for (const key of Object.keys(sessionResults[0].metrics)) {
    const medians = sessionResults.map((s) => s.metrics[key]?.median).filter((x) => typeof x === 'number');
    const lo = Math.min(...medians);
    const hi = Math.max(...medians);
    const spreadPct = lo > 0 ? ((hi - lo) / lo) * 100 : hi === lo ? 0 : null;
    noise[key] = { sessionMedians: medians, spreadPct: spreadPct === null ? null : +spreadPct.toFixed(1), gateUsable: spreadPct !== null && spreadPct <= TOLERANCE_PCT };
    const rule = RULES.find((r) => r.match.test(key));
    if (rule.gate === 'pct' && !noise[key].gateUsable) {
      informational[key] = spreadPct === null ? 'informational, spread undefined (median 0)' : `informational, spread ${spreadPct.toFixed(1)} %`;
    }
  }
}
if (opts['baseline-from']) {
  const prev = JSON.parse(readFileSync(opts['baseline-from'], 'utf8'));
  for (const [k, v] of Object.entries(prev.metrics || {})) if (v.informational && !informational[k]) informational[k] = v.informational;
}

const baseline = opts.check ? JSON.parse(readFileSync(opts.check, 'utf8')) : null;
const metrics = {};
const rows = [];
const worse = [];
for (const [key, m] of Object.entries(pooled)) {
  const rule = ruleFor(key, baseline, baseline?.metrics?.[key]?.median ?? m.median);
  const mark = informational[key] ?? INFORMATIONAL[key] ?? (rule.gate === 'none' && rule.why ? rule.why : undefined);
  metrics[key] = { ...m, ...(mark ? { informational: mark } : {}), gate: mark && rule.gate === 'pct' ? 'none' : rule.gate };
  const row = { metric: key, median: fmt(m.median), p25: fmt(m.p25), p75: fmt(m.p75), min: fmt(m.min), max: fmt(m.max), runs: m.runs, first: fmt(m.first) };
  if (noise) row.spread = noise[key]?.spreadPct === null ? 'n/a' : `${noise[key]?.spreadPct} %`;
  if (mark) row.note = mark;
  if (baseline) {
    const b = baseline.metrics?.[key];
    if (!b) row.check = 'not in baseline';
    else {
      const change = b.median ? ((m.median - b.median) / b.median) * 100 : null;
      row.baseline = fmt(b.median);
      row.change = change === null ? '' : `${change.toFixed(1)} %`;
      let verdict = 'ok';
      if (rule.gate === 'pct' && m.median > b.median * (1 + TOLERANCE_PCT / 100)) verdict = 'FAIL';
      if (rule.gate === 'abs' && m.median > b.median) verdict = 'FAIL';
      if (rule.gate === 'none') verdict = 'info';
      if (verdict === 'FAIL') worse.push(key);
      row.check = verdict;
    }
  }
  rows.push(row);
}
if (baseline) for (const key of Object.keys(baseline.metrics || {})) if (!pooled[key] && !only.length) { worse.push(key); rows.push({ metric: key, check: 'missing now' }); }
table(rows);

const result = {
  ...base,
  mode: repeat > 1 ? 'repeat' : 'single',
  archive: project.info,
  version: project.pkg.version,
  project: project.dir,
  lockSha256: project.marker.lockSha256,
  sessions: sessionResults.map((s, i) => ({ session: i + 1, seconds: s.seconds, log: s.log })),
  loadavgEnd: os.loadavg().map((x) => +x.toFixed(2)),
  metrics,
  ...(noise ? { noise: { method: `${repeat} independent sessions on the same archive; spread = (max - min) / min of the session medians`, tolerancePct: TOLERANCE_PCT, perMetric: noise, sessionMetrics: sessionResults.map((s) => Object.fromEntries(Object.entries(s.metrics).map(([k, v]) => [k, { median: v.median, p25: v.p25, p75: v.p75 }]))) } } : {}),
  ...(baseline ? { check: { baseline: path.resolve(opts.check), slower: worse } } : {}),
  powerEnd: powerSource(),
};
if (baseline && (baseline.facts?.power ?? null) !== factsAtStart.power) {
  result.check.powerMismatch = `baseline ${baseline.facts?.power}, now ${factsAtStart.power}`;
  console.warn(`\nperf: WARNING power source differs from the baseline (${result.check.powerMismatch}): this comparison is not evidence.`);
}
writeFileSync(path.resolve(opts.out), `${JSON.stringify(result, null, 2)}\n`);
console.log(`\nperf: wrote ${path.resolve(opts.out)}`);
if (noise) {
  const unusable = Object.entries(noise).filter(([, v]) => !v.gateUsable).map(([k, v]) => `${k} (${v.spreadPct} %)`);
  console.log(unusable.length ? `\nspread above ${TOLERANCE_PCT} % (informational): ${unusable.join(', ')}` : `\nevery metric's session spread is within ${TOLERANCE_PCT} %`);
}
if (baseline) {
  if (worse.length) {
    console.error(`\nWORSE THAN BASELINE by more than ${TOLERANCE_PCT} % (or a count grew): ${worse.join(', ')}`);
    process.exit(1);
  }
  console.log(`\nwithin baseline (${opts.check})`);
}
