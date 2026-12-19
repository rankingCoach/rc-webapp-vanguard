// Local package pipeline (plan 01 §1): turn one Vanguard commit into an archive that consumers install exactly like a
// published version, with a manifest of what was built and proof that the gates ran on that same archive.
//
// Usage:
//   node agentic-plans/base-library/tools/pack-local.mjs [--ref <git ref>] [--label control|candidate]
//        [--pair-with <control manifest.json>] [--skip-gate] [--skip-measure] [--force]
//        [--gate-node <node bin dir>] [--regate] [--gate-npm-scripts]
//   node agentic-plans/base-library/tools/pack-local.mjs --check-pair <manifestA.json> <manifestB.json>
//   node agentic-plans/base-library/tools/pack-local.mjs --compare <candidate manifest.json> [--pair-with <control manifest.json>]
//        [--results <dir>] [--control-results <dir>] [--out <comparison.json>]
//   node agentic-plans/base-library/tools/pack-local.mjs --check-worktree <dir>   (the build-input check of step 1 alone)
//   node agentic-plans/base-library/tools/pack-local.mjs --help
//
// Every build happens in a detached worktree of the commit, ~/Projects/vanguard-packs/.work/<sha8>, never in the
// checkout this script lives in. Without --ref the commit is HEAD; the current branch must end in `-radu`, and
// uncommitted paths are listed (they are not in the archive). The script never edits package.json, never pushes,
// never publishes.
//
// Steps (each recorded in <packs>/<sha8>/manifest.json as it finishes):
//   1. worktree + `pnpm install --frozen-lockfile --ignore-scripts`   (heavy: lock wrapper). A reused worktree with an
//      untracked or ignored file that is not a known build output (`.env`, `.vanguardrc`, ...) is refused: such files
//      change the shipped bytes (plan 01 "Current state").
//   2. tool versions (Node, pnpm, npm), Vanguard lockfile sha256
//   3. one clean build: `pnpm run build`                                (heavy: lock wrapper). A build log with an
//      `error TS<n>` line fails the step (the gate itself cannot see the log when it is given the archive).
//   4. `npm pack --ignore-scripts` of that build into <packs>/<sha8>/; dist identity check (packed dist = disk dist)
//   5a. BL-G2: PACKAGE_FIXTURE_TGZ=<archive> agentic-plans/mui-upgrade-gates/package.sh in the worktree (heavy)
//   5b. measure: the measuring tools of MEASURE_TOOLS, `node <tool> --archive <tgz> --out <packs>/<sha8>/measure/<tool>.json`
//       (heavy ones through the lock wrapper). A tool that is missing is a failure. Each result records the fingerprint
//       of the tool (its code and every file it imports, tool-common toolFingerprint).
//   5c. candidate only: the comparison with the paired control (below).
//   6. manifest.json, files.json (sha256 of every shipped file), inlined-modules.json (third-party packages per chunk)
//   7. install lines for rc-webapp and Dineful
//
// Reuse: a manifest whose archive still has the recorded sha256 is reused (no rebuild). Its gate record is reused when
// it was made in the requested gate environment on this archive; otherwise the gate runs again (the old record goes to
// manifest.gateHistory). A measure result is reused only when its tool fingerprint, the measuring Node and npm, the
// archive sha256 and the result file's own sha256 are unchanged; otherwise that tool runs again. --force rebuilds from
// scratch. --regate runs the gate again in any case.
// --gate-node runs BL-G2 with another Node (e.g. ~/.nvm/versions/node/v22.20.0/bin, the publish job's Node: Node 24's
// CLDR 48 fails two locale specs, and package.sh stops at its first step).
// The gate always runs with `pnpm` pinned to the package's `packageManager` (a corepack shim first on PATH): corepack
// ignores package.json files inside node_modules and falls back to the machine's global pnpm, which fails
// scripts/_package-exports.spec.ts when it runs in the installed fixture. --gate-npm-scripts sets
// npm_config_ignore_scripts=false for the gate (as on CI, where no ~/.npmrc sets ignore-scripts=true): the packed
// declaration consumers then run Vanguard's postinstall. Both are recorded in manifest.gate.env.
//
// Pairing (review m0-part1 finding 1). A control and a candidate are paired only when: both manifests are complete and
// labelled control and candidate; both archives exist with their recorded sha256 (and files.json with its recorded
// digest); the candidate's merge base with origin/release/5.0 is the control's commit; both were built with the same
// Node, pnpm, npm, platform and arch; both gates ran in the same gate environment (Node, pinned pnpm, install-script
// policy) on their archive and passed; neither build log has an `error TS` line. A control has no comparison phase,
// but it is pairable only when its own gate passed and it is measured. A candidate run first resolves its control (the
// manifest of the merge base, or --pair-with) and refuses (exit 3) when there is none or it is not pairable.
//
// Comparison (finding 2), candidate only, after the gate and the measurement:
//   BL-G2  every shipped stylesheet has the same sha256 in both archives (read from the archives; the manifests and the
//          css-stats results must agree with them), and the two archives ship the same set of stylesheets;
//   BL-G3  every measuring tool is run as `node <tool> --from <candidate result> --check <control result>` (tolerances of
//          plan 02 §1), after checking that both results were produced by the current tool fingerprint from their
//          own archive. A result that is missing, stale or of another tool version is a failure.
// The manifest keeps "measured" (manifest.verdict.measured), "BL-G2 package.sh passed" (manifest.verdict.gatePassed)
// and the comparison (manifest.comparison, manifest.verdict.comparison) apart. --compare runs only the comparison on
// existing manifests and writes nothing (--results/--control-results take the result files from another directory,
// <dir>/<tool>.json, e.g. scratch copies).
// Exit codes: 0 green (built, gate passed, measured, and for a candidate the comparison passed), 1 red (gate failed, a
// measuring tool failed or is missing, the comparison failed, a pair check failed), 2 usage, 3 refused (branch, no or
// unpairable control), 4 a step failed (install, build, pack, worktree inputs).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync, rmSync, openSync, closeSync, writeSync, renameSync,
} from 'node:fs';
import { gzipSync } from 'node:zlib';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readTarGz, toolFingerprint } from './lib/tool-common.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const USAGE = `usage:
  node pack-local.mjs [--ref <git ref>] [--label control|candidate] [--pair-with <control manifest.json>]
                      [--skip-gate] [--skip-measure] [--force] [--gate-node <node bin dir>] [--regate] [--gate-npm-scripts]
  node pack-local.mjs --check-pair <manifestA.json> <manifestB.json>
  node pack-local.mjs --compare <candidate manifest.json> [--pair-with <control manifest.json>]
                      [--results <dir>] [--control-results <dir>] [--out <comparison.json>]
  node pack-local.mjs --check-worktree <dir>
env: VG_PACKS (default ~/Projects/vanguard-packs)`;

const argv = process.argv.slice(2);
const has = (name) => argv.includes(name);
const flag = (name) => { const i = argv.indexOf(name); return i === -1 ? undefined : argv[i + 1]; };
if (has('--help') || has('-h')) { console.log(USAGE); process.exit(0); }

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const sha256File = (file) => sha256(readFileSync(file));
const now = () => new Date().toISOString();
const PACKS = path.resolve(process.env.VG_PACKS || path.join(os.homedir(), 'Projects/vanguard-packs'));
const LOCK = path.join(HERE, 'with-heavy-lock.sh');
const INLINED_SCHEMA = 2; // 2: chunk names re-numbered as the build does (canonicalChunkNames)
const UPSTREAM = 'origin/release/5.0';

/** The measuring tools (plan 02 §1 tools that read an archive). Every one must exist and succeed. */
const MEASURE_TOOLS = [
  { name: 'css-stats', file: 'css-stats.mjs', heavy: false },
  { name: 'package-footprint', file: 'package-footprint.mjs', heavy: true },
  { name: 'vite-probe', file: 'vite-probe/index.mjs', heavy: true },
  { name: 'treeshake-probe', file: 'treeshake-probe.mjs', heavy: true },
];
/**
 * Tools in this folder that take --archive but are not measuring tools. pixel-sweep.mjs takes it for its `receipt`
 * subcommand (the archive a build output was installed from); it is no measurement of the archive. Without this
 * entry every pack since that subcommand exists ended "measure failed" and its manifest was never complete
 * (found 2026-12-19 on dc88aec3).
 */
const NOT_MEASURING = new Set(['pack-local.mjs', 'verify-install.mjs', 'lock-diff.mjs', 'pixel-sweep.mjs']);

// Build outputs a reused worktree may contain (git status --ignored lists them collapsed). Anything else that is
// untracked or ignored is a possible build input and refuses the build and the gate.
const KNOWN_OUTPUTS = new Set([
  'node_modules/', 'dist/', 'dist-wordpress/', 'dist-root-css/', '.vg-build/', 'docs/', 'codemods/export-map.json',
  'skills/', 'skills/vanguard/', 'skills/vanguard/SKILL.md',
  'dynamic-import-analysis.json', 'dynamic-import-analysis-simple.json', 'storybook-static/',
]);

// ---------------------------------------------------------------- process helpers
function capture(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, ...opts });
  if (r.error) throw r.error;
  if (r.status !== 0 && !opts.allowFail) throw new Error(`${cmd} ${args.join(' ')} exited ${r.status}\n${r.stderr}`);
  return opts.allowFail ? r : r.stdout.trim();
}
const REPO = capture('git', ['-C', HERE, 'rev-parse', '--show-toplevel']);
const git = (args, cwd = REPO) => capture('git', ['-C', cwd, ...args]);

/** Runs a command with stdout+stderr appended to `log`; through the heavy lock when `heavy` is a label. */
function runLogged({ cmd, args, cwd, env, log, heavy }) {
  mkdirSync(path.dirname(log), { recursive: true });
  const fd = openSync(log, 'a');
  writeSync(fd, `\n### ${now()} ${heavy ? `[heavy-lock: ${heavy}] ` : ''}(cwd ${cwd})\n### ${cmd} ${args.join(' ')}\n`);
  const t0 = Date.now();
  const [c, a] = heavy ? [LOCK, [heavy, cmd, ...args]] : [cmd, args];
  const r = spawnSync(c, a, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', fd, fd] });
  const durationS = Math.round((Date.now() - t0) / 1000);
  writeSync(fd, `### exit ${r.status ?? r.signal} after ${durationS} s\n`);
  closeSync(fd);
  return { command: `${cmd} ${args.join(' ')}`, exitCode: r.status ?? -1, signal: r.signal ?? null, durationS, log };
}
const stripAnsi = (s) => s.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
const lastLine = (s) => s.trim().split('\n').filter(Boolean).pop() ?? '';

function walkFiles(dir, base = dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(p, base, out);
    else if (e.isFile()) out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out;
}

// ================================================================ evidence checks (also usable alone)

/** `error TS<n>` lines of a build log (finding 13). */
export const tsErrorCount = (logText) => (stripAnsi(logText).match(/error TS\d+/g) ?? []).length;

/** The worktree's untracked and ignored paths that are not known build outputs, and its modified tracked files. */
export function worktreeInputProblems(work) {
  const r = spawnSync('git', ['-C', work, 'status', '--porcelain', '--ignored', '--untracked-files=normal'], { encoding: 'utf8' });
  if (r.status !== 0) return [`git status failed in ${work}: ${r.stderr.trim()}`];
  const problems = [];
  for (const line of r.stdout.split('\n').filter(Boolean)) {
    const code = line.slice(0, 2);
    const p = line.slice(3);
    if (code === '!!') { if (!KNOWN_OUTPUTS.has(p)) problems.push(`ignored file that is not a known build output: ${p}`); }
    else if (code === '??') problems.push(`untracked file: ${p}`);
    else problems.push(`modified tracked file: ${line}`);
  }
  return problems;
}

/** Archive present with its recorded sha256 and files.json with its recorded digest, count, commit and archive. */
function archiveProblems(m, who) {
  const a = m.archive;
  if (!a?.path) return [`${who}: no archive recorded`];
  if (!existsSync(a.path)) return [`${who}: archive ${a.path} is missing`];
  const p = [];
  const got = sha256File(a.path);
  if (got !== a.sha256) p.push(`${who}: archive ${a.path} has sha256 ${got}, the manifest records ${a.sha256}`);
  else {
    const css = stylesheetsOfArchive(a.path);
    for (const f of new Set([...Object.keys(css), ...Object.keys(m.stylesheets ?? {})])) {
      if (css[f] !== m.stylesheets?.[f]?.sha256) p.push(`${who}: manifest records stylesheet ${f} as ${m.stylesheets?.[f]?.sha256 ?? '(not recorded)'}, the archive has ${css[f] ?? 'no such file'}`);
    }
  }
  const fm = a.filesManifest;
  if (!fm?.path || !existsSync(fm.path)) p.push(`${who}: files.json ${fm?.path ?? '(not recorded)'} is missing`);
  else {
    const raw = readFileSync(fm.path);
    if (sha256(raw) !== fm.sha256) p.push(`${who}: files.json digest ${sha256(raw)} differs from the recorded ${fm.sha256}`);
    else {
      const doc = JSON.parse(raw.toString('utf8'));
      if (doc.archiveSha256 !== a.sha256) p.push(`${who}: files.json belongs to archive ${doc.archiveSha256}, not ${a.sha256}`);
      if (doc.sha !== m.sha) p.push(`${who}: files.json belongs to commit ${doc.sha}, not ${m.sha}`);
      if (Object.keys(doc.files ?? {}).length !== fm.count) p.push(`${who}: files.json lists ${Object.keys(doc.files ?? {}).length} files, the manifest records ${fm.count}`);
    }
  }
  return p;
}

const PAIR_KEYS = ['node', 'pnpm', 'npm', 'platform', 'arch'];
const GATE_ENV_KEYS = [['node', (g) => g?.node], ['pinned pnpm', (g) => g?.env?.pnpmPinned], ['install scripts', (g) => g?.env?.npmIgnoreScripts]];

/** What one side must have on its own to be pairable: complete, gate run on its archive and passed, no TS errors. */
function sideProblems(m, who, { requireMeasured = true } = {}) {
  const p = [];
  if (m.complete !== true) p.push(`${who}: manifest is not complete`);
  const b = m.steps?.build;
  if (!b) p.push(`${who}: no build step recorded`);
  else {
    if (b.status !== 'ok') p.push(`${who}: build step is ${b.status}`);
    if (b.tsErrorLines !== 0) p.push(`${who}: build log has ${b.tsErrorLines ?? 'an unknown number of'} "error TS" line(s)`);
    if (b.log && existsSync(b.log)) { const n = tsErrorCount(readFileSync(b.log, 'utf8')); if (n) p.push(`${who}: ${b.log} has ${n} "error TS" line(s)`); }
  }
  const g = m.gate;
  if (!g || g.status !== 'done') p.push(`${who}: BL-G2 (package.sh) has not run`);
  else {
    if (g.passed !== true || g.exitCode !== 0) p.push(`${who}: BL-G2 (package.sh) failed (exit ${g.exitCode})`);
    if (g.archiveSha256 !== m.archive?.sha256) p.push(`${who}: the gate ran on archive ${g.archiveSha256 ?? '(not recorded)'}, not on ${m.archive?.sha256}`);
    for (const [k, get] of GATE_ENV_KEYS) if (!get(g)) p.push(`${who}: gate environment has no ${k}`);
  }
  if (requireMeasured && m.measure?.status !== 'done') p.push(`${who}: not measured (measure ${m.measure?.status ?? 'not run'})`);
  for (const k of PAIR_KEYS) if (typeof m.tools?.[k] !== 'string' || !m.tools[k]) p.push(`${who}: build tool ${k} not recorded`);
  return p;
}

/** Every reason why `control` and `candidate` may not be paired (finding 1). Empty = pairable. */
export function pairProblems(control, candidate) {
  const p = [];
  if (!control.labels?.includes('control')) p.push(`control ${control.sha8}: not labelled control (labels ${JSON.stringify(control.labels ?? [])})`);
  if (!candidate.labels?.includes('candidate')) p.push(`candidate ${candidate.sha8}: not labelled candidate (labels ${JSON.stringify(candidate.labels ?? [])})`);
  if (control.sha && control.sha === candidate.sha) p.push(`control and candidate are the same commit ${control.sha}`);
  p.push(...sideProblems(control, `control ${control.sha8}`), ...sideProblems(candidate, `candidate ${candidate.sha8}`));
  p.push(...archiveProblems(control, `control ${control.sha8}`), ...archiveProblems(candidate, `candidate ${candidate.sha8}`));
  const mb = spawnSync('git', ['-C', REPO, 'merge-base', candidate.sha ?? '', UPSTREAM], { encoding: 'utf8' });
  const base = mb.status === 0 ? mb.stdout.trim() : null;
  if (!base) p.push(`candidate ${candidate.sha8}: no merge base with ${UPSTREAM} (${(mb.stderr || '').trim().split('\n')[0] || `exit ${mb.status}`})`);
  else if (base !== control.sha) p.push(`candidate ${candidate.sha8}: its merge base with ${UPSTREAM} is ${base.slice(0, 8)}, not the control ${control.sha8}`);
  for (const k of PAIR_KEYS) {
    if ((control.tools?.[k] ?? null) !== (candidate.tools?.[k] ?? null)) p.push(`build tool ${k}: ${control.tools?.[k]} vs ${candidate.tools?.[k]}`);
  }
  for (const [k, get] of GATE_ENV_KEYS) {
    if (get(control.gate) !== get(candidate.gate)) p.push(`gate environment ${k}: ${get(control.gate)} vs ${get(candidate.gate)}`);
  }
  return p;
}
function pairNotes(a, b) {
  const notes = [];
  if (a.vanguardLockfile?.sha256 !== b.vanguardLockfile?.sha256) notes.push('Vanguard lockfile differs (dependency change between the commits)');
  if (a.archive?.file !== b.archive?.file) notes.push(`archive names differ: ${a.archive?.file} vs ${b.archive?.file}`);
  return notes;
}

/** sha256 of every *.css file of an archive. */
function stylesheetsOfArchive(file) {
  return Object.fromEntries(readTarGz(file).filter((e) => e.type === 'file' && e.path.endsWith('.css')).map((e) => [e.path, sha256(e.data)]).sort(([a], [b]) => a.localeCompare(b)));
}

/**
 * The comparison phase (finding 2). `resultsDir`/`controlResultsDir` replace the recorded result files by
 * <dir>/<tool>.json (then the recorded result digests are not checked, everything else is). Writes tool logs to
 * `logDir` when given. Returns { verdict: 'passed'|'failed', problems, stylesheets, tools }.
 */
export function compareWithControl(control, candidate, { resultsDir, controlResultsDir, logDir } = {}) {
  const problems = pairProblems(control, candidate).map((x) => `pairing: ${x}`);
  // ---- BL-G2: stylesheet hashes, from the archives; manifests and css-stats results must agree
  const sheets = {};
  const fromArchive = {};
  for (const [who, m] of [['control', control], ['candidate', candidate]]) {
    if (m.archive?.path && existsSync(m.archive.path)) fromArchive[who] = stylesheetsOfArchive(m.archive.path);
    else problems.push(`BL-G2: ${who} archive missing, stylesheets cannot be read`);
  }
  if (fromArchive.control && fromArchive.candidate) {
    for (const f of [...new Set([...Object.keys(fromArchive.control), ...Object.keys(fromArchive.candidate)])].sort()) {
      const a = fromArchive.control[f] ?? null;
      const b = fromArchive.candidate[f] ?? null;
      sheets[f] = { control: a, candidate: b, equal: a !== null && a === b };
      if (a === null || b === null) problems.push(`BL-G2: stylesheet ${f} is shipped by the ${a === null ? 'candidate' : 'control'} only`);
      else if (a !== b) problems.push(`BL-G2: stylesheet ${f} sha256 differs: control ${a}, candidate ${b}`);
    }
    if (!Object.keys(sheets).length) problems.push('BL-G2: neither archive ships a stylesheet');
    for (const [who, m] of [['control', control], ['candidate', candidate]]) {
      for (const [f, s] of Object.entries(m.stylesheets ?? {})) if (s.sha256 !== fromArchive[who][f]) problems.push(`BL-G2: ${who} manifest records ${f} sha256 ${s.sha256}, the archive has ${fromArchive[who][f] ?? 'no such file'}`);
      for (const f of Object.keys(fromArchive[who])) if (!m.stylesheets?.[f]) problems.push(`BL-G2: ${who} manifest does not record the shipped stylesheet ${f}`);
    }
  }
  // ---- BL-G3: every measuring tool, --from candidate --check control
  const tools = [];
  for (const t of MEASURE_TOOLS) {
    const row = { tool: t.name, verdict: 'failed', detail: '' };
    tools.push(row);
    const entry = path.join(HERE, t.file);
    if (!existsSync(entry)) { row.detail = `tool ${t.file} is missing`; problems.push(`BL-G3 ${t.name}: ${row.detail}`); continue; }
    const fp = toolFingerprint(entry).sha256;
    row.fingerprint = fp;
    const sideFile = {};
    const bad = [];
    for (const [who, m, dir] of [['candidate', candidate, resultsDir], ['control', control, controlResultsDir]]) {
      const rec = m.measure?.results?.[t.name];
      const file = dir ? path.join(dir, `${t.name}.json`) : rec?.out;
      if (!file || !existsSync(file)) { bad.push(`${who} result missing${file ? ` (${file})` : ''}`); continue; }
      if (!dir) {
        if (rec.status !== 'ok') bad.push(`${who} measurement status ${rec.status}`);
        if (rec.fingerprint !== fp) bad.push(`${who} measured with another tool version (fingerprint ${rec.fingerprint?.slice(0, 12) ?? 'not recorded'}, current ${fp.slice(0, 12)}): re-measure it with pack-local.mjs`);
        if (rec.outSha256 !== sha256File(file)) bad.push(`${who} result ${file} changed after it was recorded`);
      }
      let doc = null;
      try { doc = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { bad.push(`${who} result ${file} is not JSON`); continue; }
      if (doc.tool !== t.name) bad.push(`${who} result ${file} is of tool ${doc.tool}`);
      if (doc.toolFingerprint?.sha256 !== fp) bad.push(`${who} result was produced by another tool version (${doc.toolFingerprint?.sha256?.slice(0, 12) ?? 'no fingerprint'}, current ${fp.slice(0, 12)})`);
      const measuredArchive = doc.archive?.sha256 ?? doc.source?.sha256;
      if (measuredArchive !== m.archive?.sha256) bad.push(`${who} result measured archive ${measuredArchive ?? '(not recorded)'}, not ${m.archive?.sha256}`);
      if (t.name === 'css-stats' && fromArchive[who]) {
        for (const s of doc.sheets ?? []) if (fromArchive[who][s.path] !== s.sha256) bad.push(`${who} css-stats records ${s.path} sha256 ${s.sha256}, the archive has ${fromArchive[who][s.path] ?? 'no such file'}`);
        const otherWho = who === 'candidate' ? 'control' : 'candidate';
        if (fromArchive[otherWho]) for (const s of doc.sheets ?? []) if (fromArchive[otherWho][s.path] !== s.sha256) problems.push(`BL-G2: ${who} css-stats result records ${s.path} sha256 ${s.sha256}, the ${otherWho} archive has ${fromArchive[otherWho][s.path] ?? 'no such file'}`);
      }
      sideFile[who] = file;
    }
    if (bad.length) { row.detail = bad.join('; '); problems.push(`BL-G3 ${t.name}: ${row.detail}`); continue; }
    const r = spawnSync(process.execPath, [entry, '--from', sideFile.candidate, '--check', sideFile.control], { cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const output = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    if (logDir) { mkdirSync(logDir, { recursive: true }); row.log = path.join(logDir, `${t.name}.check.log`); writeFileSync(row.log, `$ node ${entry} --from ${sideFile.candidate} --check ${sideFile.control}\n${output}\nexit ${r.status ?? r.signal}\n`); }
    row.command = `node ${entry} --from ${sideFile.candidate} --check ${sideFile.control}`;
    row.exitCode = r.status ?? -1;
    row.output = stripAnsi(output).trim().split('\n').slice(-30);
    if (r.status === 0) { row.verdict = 'within'; row.detail = lastLine(output); } else {
      row.detail = `exit ${r.status ?? r.signal}: ${stripAnsi(output).includes('WORSE THAN BASELINE') ? 'worse than the control' : lastLine(stripAnsi(output))}`;
      problems.push(`BL-G3 ${t.name}: ${row.detail}`);
    }
  }
  return { verdict: problems.length ? 'failed' : 'passed', compared: now(), control: control.sha, candidate: candidate.sha, problems, stylesheets: sheets, tools };
}

function printComparison(c) {
  console.log(`\ncomparison candidate ${c.candidate?.slice(0, 8)} with control ${c.control?.slice(0, 8)}:`);
  for (const [f, s] of Object.entries(c.stylesheets)) console.log(`  BL-G2 ${s.equal ? 'equal  ' : 'DIFFERS'} ${f}  control ${s.control ?? '(none)'}  candidate ${s.candidate ?? '(none)'}`);
  for (const t of c.tools) {
    console.log(`  BL-G3 ${t.verdict === 'within' ? 'within ' : 'FAILED '} ${t.tool}: ${t.detail}`);
    if (t.verdict !== 'within' && t.output) for (const l of t.output.slice(-14)) console.log(`        ${l}`);
  }
  for (const pr of c.problems) console.log(`  problem: ${pr}`);
  console.log(c.verdict === 'passed' ? 'COMPARISON PASSED' : `COMPARISON FAILED (${c.problems.length} problem(s))`);
}

const readJson = (f) => JSON.parse(readFileSync(f, 'utf8'));
const controlOfMergeBase = (sha) => {
  const r = spawnSync('git', ['-C', REPO, 'merge-base', sha, UPSTREAM], { encoding: 'utf8' });
  const mb = r.status === 0 ? r.stdout.trim() : null;
  return { mergeBase: mb, file: mb ? path.join(PACKS, mb.slice(0, 8), 'manifest.json') : null };
};

// ---------------------------------------------------------------- --check-pair, --compare, --check-worktree (no build, no writes)
if (has('--check-worktree')) {
  const dir = flag('--check-worktree');
  if (!dir) { console.error(USAGE); process.exit(2); }
  const problems = worktreeInputProblems(dir);
  if (problems.length) { console.error(`REFUSED: ${dir}:\n  ${problems.join('\n  ')}`); process.exit(4); }
  console.log(`${dir}: no untracked or ignored file beyond the known build outputs`);
  process.exit(0);
}
if (has('--check-pair')) {
  const i = argv.indexOf('--check-pair');
  const [fa, fb] = [argv[i + 1], argv[i + 2]];
  if (!fa || !fb) { console.error(USAGE); process.exit(2); }
  const [a, b] = [fa, fb].map(readJson);
  const [control, candidate] = a.labels?.includes('candidate') && !a.labels?.includes('control') ? [b, a] : [a, b];
  for (const n of pairNotes(control, candidate)) console.log(`note: ${n}`);
  const problems = pairProblems(control, candidate);
  if (problems.length) { console.error(`NOT PAIRABLE: control ${control.sha8 ?? '?'} and candidate ${candidate.sha8 ?? '?'}:\n  ${problems.join('\n  ')}`); process.exit(3); }
  console.log(`pairable: control ${control.sha8} and candidate ${candidate.sha8} (merge base ${control.sha8}); built with ${PAIR_KEYS.map((k) => `${k} ${control.tools[k]}`).join(', ')}; gates passed with node ${control.gate.node}, pnpm ${control.gate.env.pnpmPinned}, install scripts ${control.gate.env.npmIgnoreScripts}`);
  process.exit(0);
}
if (has('--compare')) {
  const candFile = flag('--compare');
  if (!candFile || !existsSync(candFile)) { console.error(`--compare needs a candidate manifest\n${USAGE}`); process.exit(2); }
  const candidate = readJson(candFile);
  const ctrlFile = flag('--pair-with') ?? controlOfMergeBase(candidate.sha).file;
  if (!ctrlFile || !existsSync(ctrlFile)) { console.error(`REFUSED: no control manifest for ${candidate.sha8} (${ctrlFile ?? `no merge base with ${UPSTREAM}`})`); process.exit(3); }
  const c = compareWithControl(readJson(ctrlFile), candidate, { resultsDir: flag('--results'), controlResultsDir: flag('--control-results') });
  c.controlManifest = path.resolve(ctrlFile);
  c.candidateManifest = path.resolve(candFile);
  if (flag('--results')) c.candidateResults = path.resolve(flag('--results'));
  printComparison(c);
  if (flag('--out')) writeFileSync(flag('--out'), `${JSON.stringify(c, null, 2)}\n`);
  process.exit(c.verdict === 'passed' ? 0 : 1);
}

// ================================================================ the pipeline
const label = flag('--label');
if (label && !['control', 'candidate'].includes(label)) { console.error(`--label must be control or candidate\n${USAGE}`); process.exit(2); }

// ---------------------------------------------------------------- 0. resolve the commit
const refInput = flag('--ref');
let sha;
let dirtyPaths = [];
let branch = null;
if (refInput) {
  sha = git(['rev-parse', '--verify', `${refInput}^{commit}`]);
} else {
  branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
  if (!branch.endsWith('-radu')) {
    console.error(`REFUSED: without --ref the current branch must end in -radu (it is ${branch}).`);
    process.exit(3);
  }
  sha = git(['rev-parse', 'HEAD']);
  dirtyPaths = capture('git', ['-C', REPO, 'status', '--porcelain'], {}).split('\n').filter(Boolean);
  if (dirtyPaths.length) {
    console.log(`note: ${dirtyPaths.length} uncommitted path(s) in ${REPO}; they are NOT in the archive (it is built from commit ${sha.slice(0, 8)}):`);
    for (const p of dirtyPaths) console.log(`  ${p}`);
  }
}
const sha8 = sha.slice(0, 8);
const OUT = path.join(PACKS, sha8);
const WORK = path.join(PACKS, '.work', sha8);
const MANIFEST = path.join(OUT, 'manifest.json');
mkdirSync(OUT, { recursive: true });
console.log(`commit ${sha} (${refInput ?? `HEAD of ${branch}`}), label ${label ?? '(none: neither pairable nor compared)'}\n  out      ${OUT}\n  worktree ${WORK}`);

// ---------------------------------------------------------------- 2a. tool versions (before any work, for pairing)
const childPath = `${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH}`;
const toolEnv = { PATH: childPath };
function toolVersions(cwd) {
  const v = (cmd) => lastLine(capture(cmd, ['--version'], { cwd, env: { ...process.env, ...toolEnv }, allowFail: true }).stdout ?? '');
  return { node: process.version, pnpm: v('pnpm'), npm: v('npm'), platform: process.platform, arch: process.arch, os: `${os.type()} ${os.release()}` };
}

let manifest = existsSync(MANIFEST) ? readJson(MANIFEST) : null;
const save = () => {
  manifest.updated = now();
  const tmp = `${MANIFEST}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(manifest, null, 2)}\n`);
  renameSync(tmp, MANIFEST);
};

// The control of a candidate: explicit, or the control of the merge base with origin/release/5.0. A candidate without
// a pairable control is refused before any work.
let partnerFile = null;
if (label === 'candidate') {
  const { mergeBase, file } = controlOfMergeBase(sha);
  partnerFile = flag('--pair-with') ?? file;
  if (!mergeBase) { console.error(`REFUSED: ${sha8} has no merge base with ${UPSTREAM}; a candidate needs one`); process.exit(3); }
  if (mergeBase === sha) { console.error(`REFUSED: ${sha8} is the upstream commit itself; build it as the control (--label control)`); process.exit(3); }
  if (!partnerFile || !existsSync(partnerFile)) {
    console.error(`REFUSED: no control manifest at ${partnerFile}. Build the control first:\n  node ${path.join(HERE, 'pack-local.mjs')} --ref ${UPSTREAM} --label control --gate-node <dir> --gate-npm-scripts`);
    process.exit(3);
  }
  const partner = readJson(partnerFile);
  const early = [];
  if (partner.sha !== mergeBase) early.push(`it belongs to ${partner.sha}, but the merge base of ${sha8} with ${UPSTREAM} is ${mergeBase}`);
  early.push(...sideProblems(partner, `control ${partner.sha8}`, { requireMeasured: false }), ...archiveProblems(partner, `control ${partner.sha8}`));
  if (!partner.labels?.includes('control')) early.push(`it is not labelled control (labels ${JSON.stringify(partner.labels ?? [])})`);
  const mine = manifest?.tools ?? toolVersions(REPO);
  for (const k of PAIR_KEYS) if ((partner.tools?.[k] ?? null) !== (mine[k] ?? null)) early.push(`build tool ${k}: control ${partner.tools?.[k]}, this run ${mine[k]}`);
  if (early.length) { console.error(`REFUSED: control ${partnerFile} cannot be paired with ${sha8}:\n  ${early.join('\n  ')}`); process.exit(3); }
  console.log(`control: ${partnerFile} (${partner.sha8})`);
}

const archiveIntact = manifest?.archive?.path && existsSync(manifest.archive.path) && sha256File(manifest.archive.path) === manifest.archive.sha256;
if (manifest && manifest.sha !== sha) { console.error(`${MANIFEST} belongs to ${manifest.sha}, not ${sha}`); process.exit(4); }
if (has('--force') || !archiveIntact) {
  if (manifest && !archiveIntact) console.log('existing manifest has no intact archive: building from scratch');
  manifest = {
    schema: 2, complete: false, sha, sha8, ref: refInput ?? 'HEAD', branch, labels: [], created: now(), updated: null,
    builtFrom: refInput ? `commit ${sha}` : `commit ${sha} (HEAD of ${branch}; uncommitted paths not included)`,
    dirtyPathsNotIncluded: dirtyPaths, packs: OUT, worktree: WORK, steps: {},
  };
} else console.log(`reusing the archive of ${sha8} (sha256 verified): no rebuild`);
if (label && !manifest.labels.includes(label)) manifest.labels.push(label);
if (!refInput) manifest.dirtyPathsNotIncluded = dirtyPaths;
save();

const fail = (step, res, msg) => {
  manifest.steps[step] = { ...res, status: 'failed' };
  manifest.complete = false;
  save();
  console.error(`FAILED at ${step}: ${msg ?? `exit ${res.exitCode}`}; log ${res.log}`);
  process.exit(4);
};
const refuseInputs = (when) => {
  const problems = worktreeInputProblems(WORK);
  if (problems.length) {
    console.error(`REFUSED (${when}): the worktree ${WORK} has files that can change what is built or tested:\n  ${problems.join('\n  ')}\nRemove them (or the worktree: git worktree remove) and rerun.`);
    process.exit(4);
  }
};

if (!manifest.archive) {
  // -------------------------------------------------------------- 1. worktree + install
  const isWorktree = existsSync(path.join(WORK, '.git')) && capture('git', ['-C', WORK, 'rev-parse', 'HEAD'], { allowFail: true }).stdout?.trim() === sha;
  if (!isWorktree) {
    if (existsSync(WORK)) { console.error(`${WORK} exists but is not a worktree at ${sha}; remove it (git worktree remove) and rerun`); process.exit(4); }
    mkdirSync(path.dirname(WORK), { recursive: true });
    git(['worktree', 'add', '--detach', WORK, sha]);
    console.log(`worktree created: ${WORK}`);
  } else console.log(`worktree reused: ${WORK}`);
  refuseInputs('before the build');

  manifest.tools = toolVersions(WORK);
  manifest.vanguardLockfile = { path: 'pnpm-lock.yaml', sha256: sha256File(path.join(WORK, 'pnpm-lock.yaml')) };
  const pkgRaw = readFileSync(path.join(WORK, 'package.json'));
  const pkg = JSON.parse(pkgRaw);
  manifest.packageJson = { name: pkg.name, version: pkg.version, sha256: sha256(pkgRaw), packageManager: pkg.packageManager };
  manifest.vanguardrcInWorktree = existsSync(path.join(WORK, '.vanguardrc'));
  save();

  const stampFile = path.join(WORK, 'node_modules', '.pack-local-install.json');
  const stamp = { lockfile: manifest.vanguardLockfile.sha256, node: manifest.tools.node, pnpm: manifest.tools.pnpm };
  const installed = existsSync(stampFile) && JSON.stringify(JSON.parse(readFileSync(stampFile, 'utf8'))) === JSON.stringify(stamp);
  if (installed) {
    manifest.steps.install = { status: 'reused', note: `${stampFile} matches lockfile and versions` };
    console.log('install: reused');
  } else {
    console.log('install: pnpm install --frozen-lockfile --ignore-scripts (heavy lock)');
    const r = runLogged({ cmd: 'pnpm', args: ['install', '--frozen-lockfile', '--ignore-scripts'], cwd: WORK, env: toolEnv, log: path.join(OUT, 'install.log'), heavy: `pack-local: install ${sha8}` });
    if (r.exitCode !== 0) fail('install', r);
    writeFileSync(stampFile, JSON.stringify(stamp));
    manifest.steps.install = { ...r, status: 'ok' };
  }
  save();

  // -------------------------------------------------------------- 3. build once, clean
  for (const d of ['dist', 'dist-wordpress', 'dist-root-css', '.vg-build']) rmSync(path.join(WORK, d), { recursive: true, force: true });
  rmSync(path.join(OUT, 'build.log'), { force: true });
  console.log('build: pnpm run build (heavy lock)');
  const b = runLogged({ cmd: 'pnpm', args: ['run', 'build'], cwd: WORK, env: toolEnv, log: path.join(OUT, 'build.log'), heavy: `pack-local: build ${sha8}` });
  if (b.exitCode !== 0) fail('build', b);
  const changed = capture('git', ['-C', WORK, 'status', '--porcelain', '--untracked-files=no'], {}).split('\n').filter(Boolean);
  const tsErrorLines = tsErrorCount(readFileSync(b.log, 'utf8'));
  manifest.steps.build = { ...b, status: 'ok', trackedFilesChanged: changed, tsErrorLines };
  if (tsErrorLines) fail('build', { ...b, trackedFilesChanged: changed, tsErrorLines }, `the build log has ${tsErrorLines} "error TS" line(s) although the build exited 0`);
  save();

  // -------------------------------------------------------------- 4. pack that build
  for (const f of readdirSync(OUT)) if (f.endsWith('.tgz')) rmSync(path.join(OUT, f));
  console.log('pack: npm pack --ignore-scripts');
  const packLog = path.join(OUT, 'pack.log');
  const p = spawnSync('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', OUT], { cwd: WORK, env: { ...process.env, ...toolEnv }, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  writeFileSync(packLog, p.stderr ?? '');
  if (p.status !== 0) fail('pack', { exitCode: p.status, log: packLog });
  const packJson = JSON.parse(p.stdout.slice(p.stdout.indexOf('[')))[0];
  writeFileSync(path.join(OUT, 'npm-pack.json'), JSON.stringify(packJson, null, 2));
  const archivePath = path.join(OUT, packJson.filename);
  const buf = readFileSync(archivePath);
  const integrity = `sha512-${createHash('sha512').update(buf).digest('base64')}`;
  if (integrity !== packJson.integrity) fail('pack', { exitCode: 0, log: packLog }, `integrity mismatch: npm ${packJson.integrity} vs computed ${integrity}`);
  manifest.archive = {
    file: packJson.filename, path: archivePath, sha256: sha256(buf), integrity, shasum: packJson.shasum,
    packedSize: buf.length, npmPackSize: packJson.size, unpackedSize: packJson.unpackedSize, fileCount: packJson.entryCount,
  };
  // The packed dist is the dist on disk (what the gate's dist-based checks read).
  const idLog = path.join(OUT, 'dist-identity.log');
  const id = spawnSync('python3', [path.join(WORK, 'agentic-plans/mui-upgrade-gates/package-dist-identity.py'), archivePath, WORK], { encoding: 'utf8' });
  writeFileSync(idLog, `${id.stdout}${id.stderr}`);
  manifest.steps.pack = { status: id.status === 0 ? 'ok' : 'failed', exitCode: p.status, log: packLog, distIdentity: { exitCode: id.status, log: idLog, output: lastLine(`${id.stdout}${id.stderr}`) } };
  save();
  if (id.status !== 0) fail('pack', { exitCode: id.status, log: idLog }, 'packed dist differs from the dist on disk');

  // -------------------------------------------------------------- 6a. file hashes, stylesheets, absolute paths
  const x = path.join(OUT, '.extract');
  rmSync(x, { recursive: true, force: true });
  mkdirSync(x);
  capture('tar', ['xzf', archivePath, '-C', x]);
  const root = path.join(x, 'package');
  const files = {};
  const topFolders = {};
  const stylesheets = {};
  const needles = [WORK, REPO, os.homedir()];
  const absolutePathHits = Object.fromEntries(needles.map((n) => [n, []]));
  for (const rel of walkFiles(root).sort()) {
    const data = readFileSync(path.join(root, rel));
    files[rel] = { bytes: data.length, sha256: sha256(data) };
    const top = rel.includes('/') ? rel.split('/')[0] : '(root)';
    topFolders[top] ??= { files: 0, bytes: 0 };
    topFolders[top].files += 1;
    topFolders[top].bytes += data.length;
    if (rel.endsWith('.css')) stylesheets[rel] = { bytes: data.length, gzip9: gzipSync(data, { level: 9 }).length, sha256: files[rel].sha256 };
    const text = data.toString('latin1');
    for (const n of needles) if (text.includes(n)) absolutePathHits[n].push(rel);
  }
  rmSync(x, { recursive: true, force: true });
  const filesJson = path.join(OUT, 'files.json');
  writeFileSync(filesJson, `${JSON.stringify({ sha, archiveSha256: manifest.archive.sha256, files }, null, 1)}\n`);
  manifest.archive.filesManifest = { path: filesJson, sha256: sha256File(filesJson), count: Object.keys(files).length };
  manifest.topFolders = topFolders;
  manifest.stylesheets = stylesheets;
  manifest.absolutePathHits = absolutePathHits;

  // -------------------------------------------------------------- 6b. inlined third-party packages per chunk
  manifest.inlinedModules = writeInlinedModules(WORK, files);
  save();
}

// An inlined-modules.json of an older schema is regenerated from the worktree's module graph (no rebuild), provided
// the worktree dist is still the archive's.
if (manifest.archive && manifest.inlinedModules?.schema !== INLINED_SCHEMA) {
  const id = spawnSync('python3', [path.join(WORK, 'agentic-plans/mui-upgrade-gates/package-dist-identity.py'), manifest.archive.path, WORK], { encoding: 'utf8' });
  if (id.status !== 0) { console.error(`cannot regenerate inlined-modules.json: worktree dist differs from the archive (${lastLine(id.stdout + id.stderr)})`); process.exit(4); }
  const { files } = readJson(manifest.archive.filesManifest.path);
  manifest.inlinedModules = writeInlinedModules(WORK, files);
  console.log(`inlined-modules.json regenerated (schema ${INLINED_SCHEMA})`);
  save();
}

// ---------------------------------------------------------------- 5a. BL-G2 on that archive, in the requested environment
const gateNodeDir = flag('--gate-node') ? path.resolve(flag('--gate-node').replace(/\/node$/, '')) : path.dirname(process.execPath);
const pm = /^pnpm@([\w.+-]+)$/.exec(manifest.packageJson?.packageManager ?? '')?.[1];
const shimDir = path.join(OUT, '.gate-bin');
const gatePath = `${pm ? `${shimDir}${path.delimiter}` : ''}${gateNodeDir}${path.delimiter}${process.env.PATH}`;
const requestedGate = {
  node: lastLine(capture('node', ['--version'], { env: { ...process.env, PATH: `${gateNodeDir}${path.delimiter}${process.env.PATH}` } })),
  pnpmPinned: pm ?? null,
  npmIgnoreScripts: has('--gate-npm-scripts') ? 'false (forced)' : 'machine default',
};
if (manifest.gate && !manifest.gate.archiveSha256 && manifest.gate.status === 'done') {
  // Records made before the field existed: the manifest is reset whenever the archive changes, so a gate record in a
  // manifest with an intact archive ran on that archive.
  manifest.gate.archiveSha256 = manifest.archive.sha256;
  manifest.gate.archiveSha256Source = 'backfilled: the gate record predates the field; the manifest is reset whenever its archive changes';
}
const gateMismatch = (g) => {
  const why = [];
  if (g.status !== 'done') why.push(`status ${g.status}`);
  if (g.node !== requestedGate.node) why.push(`node ${g.node}, requested ${requestedGate.node}`);
  if ((g.env?.pnpmPinned ?? null) !== requestedGate.pnpmPinned) why.push(`pinned pnpm ${g.env?.pnpmPinned}, requested ${requestedGate.pnpmPinned}`);
  if (g.env?.npmIgnoreScripts !== requestedGate.npmIgnoreScripts) why.push(`install scripts ${g.env?.npmIgnoreScripts}, requested ${requestedGate.npmIgnoreScripts}`);
  if (g.archiveSha256 !== manifest.archive.sha256) why.push(`ran on archive ${g.archiveSha256}`);
  if (!g.log || !existsSync(g.log)) why.push('its log is missing');
  return why;
};
if (!has('--skip-gate') && manifest.gate) {
  const why = has('--regate') ? ['--regate'] : gateMismatch(manifest.gate);
  if (why.length) {
    console.log(`gate: the recorded BL-G2 run is not valid for this request (${why.join('; ')}); running it again`);
    manifest.gateHistory ??= [];
    const n = manifest.gateHistory.length + 1;
    const kept = path.join(OUT, `gate-${n}`);
    if (existsSync(manifest.gate.out)) renameSync(manifest.gate.out, kept);
    if (existsSync(manifest.gate.log)) renameSync(manifest.gate.log, path.join(OUT, `gate-${n}.log`));
    manifest.gateHistory.push({ ...manifest.gate, out: kept, log: path.join(OUT, `gate-${n}.log`), replacedBecause: why });
    delete manifest.gate;
    save();
  } else console.log(`gate: reusing the BL-G2 record (node ${manifest.gate.node}, pnpm ${manifest.gate.env.pnpmPinned}, install scripts ${manifest.gate.env.npmIgnoreScripts}, archive verified)`);
}
if (!has('--skip-gate') && !manifest.gate) {
  const gateOut = path.join(OUT, 'gate');
  mkdirSync(shimDir, { recursive: true });
  if (pm) writeFileSync(path.join(shimDir, 'pnpm'), `#!/bin/sh\nexec corepack pnpm@${pm} "$@"\n`, { mode: 0o755 });
  const gateEnv = { PATH: gatePath, ...(has('--gate-npm-scripts') ? { npm_config_ignore_scripts: 'false' } : {}) };
  rmSync(gateOut, { recursive: true, force: true });
  mkdirSync(gateOut, { recursive: true });
  refuseInputs('before the gate');
  // The archive must still be what the worktree dist is (a resumed run could follow a rebuild by hand).
  const id = spawnSync('python3', [path.join(WORK, 'agentic-plans/mui-upgrade-gates/package-dist-identity.py'), manifest.archive.path, WORK], { encoding: 'utf8' });
  if (id.status !== 0) { console.error(`worktree dist no longer matches the archive: ${id.stdout}${id.stderr}`); process.exit(4); }
  console.log(`gate: BL-G2 package.sh on the archive with node ${requestedGate.node} (heavy lock)`);
  const g = runLogged({
    cmd: 'bash', args: ['agentic-plans/mui-upgrade-gates/package.sh'], cwd: WORK,
    env: { ...gateEnv, PACKAGE_FIXTURE_TGZ: manifest.archive.path, PACKAGE_FIXTURE_OUT: gateOut },
    log: path.join(OUT, 'gate.log'), heavy: `pack-local: BL-G2 ${sha8} (node ${requestedGate.node})`,
  });
  manifest.gate = {
    status: 'done', passed: g.exitCode === 0, node: requestedGate.node, archiveSha256: manifest.archive.sha256,
    env: { pnpmPinned: requestedGate.pnpmPinned, npmIgnoreScripts: requestedGate.npmIgnoreScripts }, ...g, out: gateOut, summary: gateSummary(gateOut, g.log),
  };
  save();
}

// ---------------------------------------------------------------- 5b. measure (fingerprinted; stale results run again)
if (!has('--skip-measure')) {
  const measureDir = path.join(OUT, 'measure');
  mkdirSync(measureDir, { recursive: true });
  const env = { node: process.version, npm: toolVersions(REPO).npm };
  const prevResults = manifest.measure?.results ?? {};
  const results = {};
  for (const f of readdirSync(HERE)) {
    if (!f.endsWith('.mjs') || NOT_MEASURING.has(f) || MEASURE_TOOLS.some((t) => t.file === f)) continue;
    if (readFileSync(path.join(HERE, f), 'utf8').includes("'--archive'")) results[f.replace(/\.mjs$/, '')] = { status: 'failed', reason: `${f} takes --archive but is not registered in MEASURE_TOOLS of pack-local.mjs: register it (it then needs --from) or remove --archive` };
  }
  for (const t of MEASURE_TOOLS) {
    const entry = path.join(HERE, t.file);
    if (!existsSync(entry)) { results[t.name] = { status: 'missing', reason: `${entry} does not exist` }; continue; }
    const fp = toolFingerprint(entry);
    const outFile = path.join(measureDir, `${t.name}.json`);
    const prev = prevResults[t.name];
    const stale = [];
    if (!prev) stale.push('never measured');
    else {
      if (prev.status !== 'ok') stale.push(`status ${prev.status}`);
      if (prev.fingerprint !== fp.sha256) stale.push(`tool changed (fingerprint ${prev.fingerprint?.slice(0, 12) ?? 'not recorded'} -> ${fp.sha256.slice(0, 12)})`);
      if (prev.env?.node !== env.node || prev.env?.npm !== env.npm) stale.push(`measuring node/npm ${prev.env?.node ?? '?'}/${prev.env?.npm ?? '?'} -> ${env.node}/${env.npm}`);
      if (prev.archiveSha256 !== manifest.archive.sha256) stale.push('another archive');
      if (!existsSync(outFile) || prev.outSha256 !== sha256File(outFile)) stale.push('result file missing or changed');
    }
    if (!stale.length) { results[t.name] = prev; console.log(`measure: ${t.name} reused (fingerprint ${fp.sha256.slice(0, 12)})`); continue; }
    console.log(`measure: ${t.name}${t.heavy ? ' (heavy lock)' : ''}: ${stale.join('; ')}`);
    rmSync(outFile, { force: true });
    const logFile = path.join(measureDir, `${t.name}.log`);
    rmSync(logFile, { force: true });
    const r = runLogged({
      cmd: process.execPath, args: [entry, '--archive', manifest.archive.path, '--out', outFile], cwd: REPO, env: toolEnv,
      log: logFile, heavy: t.heavy ? `pack-local: measure ${t.name} ${sha8}` : null,
    });
    const problems = [];
    if (r.exitCode !== 0) problems.push(`exit ${r.exitCode}`);
    let doc = null;
    if (!existsSync(outFile)) problems.push('no result file');
    else {
      try { doc = readJson(outFile); } catch { problems.push('result is not JSON'); }
      if (doc && doc.tool !== t.name) problems.push(`result is of tool ${doc.tool}`);
      if (doc && doc.toolFingerprint?.sha256 !== fp.sha256) problems.push('the tool changed while it ran');
      if (doc && (doc.archive?.sha256 ?? doc.source?.sha256) !== manifest.archive.sha256) problems.push('result names another archive');
    }
    results[t.name] = {
      status: problems.length ? 'failed' : 'ok', ...(problems.length ? { reason: problems.join('; ') } : {}), ...r,
      out: existsSync(outFile) ? outFile : null, outSha256: existsSync(outFile) ? sha256File(outFile) : null,
      fingerprint: fp.sha256, fingerprintFiles: fp.files, fingerprintPackages: fp.packages, env, archiveSha256: manifest.archive.sha256,
      ...(doc?.durationS !== undefined ? { toolDurationS: doc.durationS } : {}), ...(doc?.caseInventory ? { cases: doc.caseInventory.total } : {}),
    };
  }
  const allOk = Object.values(results).every((r) => r.status === 'ok');
  manifest.measure = { status: allOk ? 'done' : 'failed', measured: now(), toolsDir: HERE, env, results };
  save();
}

// ---------------------------------------------------------------- 7. install lines, completion
const rel = `../../../vanguard-packs/${sha8}/${manifest.archive.file}`;
manifest.installLines = {
  'rc-webapp (html/react)': [
    `npm install --ignore-scripts --save-exact --no-audit --no-fund "@rankingcoach/vanguard@file:${rel}"`,
    'npx patch-package --error-on-fail && npx ddd-web link-skills',
    `node ${path.join(HERE, 'verify-install.mjs')} node_modules/@rankingcoach/vanguard ../../../vanguard-packs/${sha8}/manifest.json`,
  ],
  'Dineful (apps/web)': [
    `pnpm add --save-exact "@rankingcoach/vanguard@file:${manifest.archive.path}"`,
    `node ${path.join(HERE, 'verify-install.mjs')} node_modules/@rankingcoach/vanguard ${MANIFEST}`,
  ],
};
manifest.complete = Boolean(manifest.archive && manifest.gate?.status === 'done' && manifest.measure?.status === 'done' && manifest.steps.build?.status === 'ok');
manifest.verdict = {
  built: manifest.steps.build?.status === 'ok' && manifest.steps.build?.tsErrorLines === 0,
  gatePassed: manifest.gate?.status === 'done' && manifest.gate.passed === true,
  measured: manifest.measure?.status === 'done',
  comparison: label === 'candidate' ? 'pending' : 'not applicable (not a candidate)',
};
save();

// ---------------------------------------------------------------- 5c. candidate: comparison with the paired control
if (label === 'candidate') {
  const partner = readJson(partnerFile);
  const c = compareWithControl(partner, manifest, { logDir: path.join(OUT, 'comparison') });
  c.controlManifest = path.resolve(partnerFile);
  manifest.comparison = c;
  manifest.pairing = { with: path.resolve(partnerFile), partnerSha: partner.sha, result: c.problems.some((p) => p.startsWith('pairing: ')) ? 'NOT PAIRABLE' : 'pairable', notes: pairNotes(partner, manifest) };
  manifest.verdict.comparison = c.verdict;
  save();
}
if (label === 'control') {
  const problems = [...sideProblems(manifest, `control ${sha8}`), ...archiveProblems(manifest, `control ${sha8}`)];
  manifest.verdict.pairable = problems.length ? `no: ${problems.join('; ')}` : 'yes';
  save();
}

console.log(`\narchive   ${manifest.archive.path}\nsha256    ${manifest.archive.sha256}\nintegrity ${manifest.archive.integrity}`);
console.log(`size      ${manifest.archive.packedSize} B packed, ${manifest.archive.unpackedSize} B unpacked, ${manifest.archive.fileCount} files`);
for (const [f, s] of Object.entries(manifest.stylesheets)) console.log(`css       ${f}  ${s.bytes} B  gzip ${s.gzip9} B  ${s.sha256}`);
for (const g of manifest.gateHistory ?? []) console.log(`BL-G2     (earlier, node ${g.node ?? manifest.tools.node}) ${g.passed ? 'PASSED' : `FAILED (exit ${g.exitCode})`}  log ${g.log}`);
if (manifest.gate) console.log(`BL-G2     node ${manifest.gate.node}: ${manifest.gate.passed ? 'PASSED' : `FAILED (exit ${manifest.gate.exitCode})`}  log ${manifest.gate.log}`);
else console.log('BL-G2     not run');
if (manifest.measure) for (const [k, v] of Object.entries(manifest.measure.results)) console.log(`measure   ${k}: ${v.status}${v.reason ? ` (${v.reason})` : ''}${v.durationS !== undefined ? `, ${v.durationS} s` : ''}${v.cases ? `, ${v.cases} cases` : ''}`);
else console.log('measure   not run');
if (manifest.comparison) printComparison(manifest.comparison);
if (manifest.verdict.pairable) console.log(`pairable  ${manifest.verdict.pairable}`);
console.log(`verdict   built ${manifest.verdict.built}, gate passed ${manifest.verdict.gatePassed}, measured ${manifest.verdict.measured}, comparison ${manifest.verdict.comparison}`);
console.log(`manifest  ${MANIFEST}\n`);
for (const [k, lines] of Object.entries(manifest.installLines)) console.log(`${k}:\n  ${lines.join('\n  ')}`);
const green = manifest.verdict.built && manifest.verdict.gatePassed && manifest.verdict.measured
  && (label !== 'candidate' || manifest.verdict.comparison === 'passed');
process.exit(green ? 0 : 1);

// ================================================================ helpers used above

/** Vitest summaries of every log the gate wrote, the per-consumer smoke tails, and the last lines of the gate log. */
function gateSummary(gateOut, log) {
  const summaries = {};
  const logs = walkFiles(gateOut).filter((f) => f.endsWith('.log') && !f.includes('node_modules'));
  for (const f of logs.sort()) {
    const text = stripAnsi(readFileSync(path.join(gateOut, f), 'utf8'));
    const files = [...text.matchAll(/^\s*Test Files\s+(.+)$/gm)].map((m) => m[1].trim());
    const tests = [...text.matchAll(/^\s*Tests\s+(.+)$/gm)].map((m) => m[1].trim());
    if (files.length || tests.length) summaries[f] = { testFiles: files.at(-1) ?? null, tests: tests.at(-1) ?? null };
  }
  const tail = stripAnsi(readFileSync(log, 'utf8')).trim().split('\n').slice(-40);
  return { vitest: summaries, logTail: tail };
}

/**
 * The module graph is written before vite.config.lib.ts's deterministicChunkNumbering renames chunks that share a name
 * (Name, Name2, ... re-numbered by first-party first, then sorted module id), so its file names for those groups vary
 * between builds and can differ from the shipped names. This re-applies the same rule (every chunk has one module,
 * its facade) and returns graph name -> shipped name; a group the rule cannot reproduce is reported, not guessed.
 */
export function canonicalChunkNames(graph) {
  const groups = new Map();
  for (const [fileName, chunk] of Object.entries(graph)) {
    const ids = Object.keys(chunk.modules);
    if (ids.length !== 1) continue;
    const base = fileName.replace(/(\d+)\.js$/, '.js');
    const key = base.toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), { fileName, base, id: ids[0] }]);
  }
  const rename = new Map();
  const unresolved = [];
  for (const members of groups.values()) {
    if (members.length < 2) continue;
    const rank = (id) => (id.includes('/node_modules/') || id.startsWith('\0') ? 1 : 0);
    const wanted = [...members].sort((a, b) => rank(a.id) - rank(b.id) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const targets = wanted.map((m, i) => (i === 0 ? m.base : `${m.base.slice(0, -3)}${i + 1}.js`));
    const current = new Set(members.map((m) => m.fileName.toLowerCase()));
    if (targets.some((t) => !current.has(t.toLowerCase()))) { unresolved.push(members.map((m) => m.fileName)); continue; }
    wanted.forEach((m, i) => { if (m.fileName !== targets[i]) rename.set(m.fileName, targets[i]); });
  }
  return { rename, unresolved };
}

/**
 * inlined-modules.json: for every chunk of every build output (from `.vg-build/module-graph.<outDir>.json`), the
 * third-party packages whose modules were rendered into it, with their rendered bytes; plus a per-package index and a
 * cross-check against THIRD_PARTY_NOTICES.txt. `shipped` says whether the chunk file is in the archive
 * (dist-root-css is a helper build and is not shipped; WordPress cleanup removes some chunks).
 */
function writeInlinedModules(work, shippedFiles) {
  const graphDir = path.join(work, '.vg-build');
  const graphs = existsSync(graphDir) ? readdirSync(graphDir).filter((f) => /^module-graph\..+\.json$/.test(f)).sort() : [];
  const pkgCache = new Map();
  const packageOf = (id) => {
    const clean = id.replace(/^\0/, '').split('?')[0];
    const marker = `${path.sep}node_modules${path.sep}`;
    const at = clean.lastIndexOf(marker);
    if (at < 0) return null;
    const rest = clean.slice(at + marker.length).split(path.sep);
    const dir = clean.slice(0, at + marker.length) + rest.slice(0, rest[0].startsWith('@') ? 2 : 1).join(path.sep);
    if (!pkgCache.has(dir)) {
      let v = null;
      try { const j = JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8')); v = { name: j.name, version: j.version }; } catch { /* no package.json */ }
      pkgCache.set(dir, v ?? { name: rest.slice(0, rest[0].startsWith('@') ? 2 : 1).join('/'), version: null });
    }
    return pkgCache.get(dir);
  };
  const outputs = {};
  const packages = {};
  for (const g of graphs) {
    const outDir = g.replace(/^module-graph\./, '').replace(/\.json$/, '');
    const graph = JSON.parse(readFileSync(path.join(graphDir, g), 'utf8'));
    const { rename, unresolved } = canonicalChunkNames(graph);
    const chunks = {};
    for (const [graphName, chunk] of Object.entries(graph)) {
      const fileName = rename.get(graphName) ?? graphName;
      const per = {};
      for (const [id, bytes] of Object.entries(chunk.modules)) {
        const p = packageOf(id);
        if (!p) continue;
        const key = `${p.name}@${p.version}`;
        per[key] ??= { name: p.name, version: p.version, modules: 0, renderedBytes: 0 };
        per[key].modules += 1;
        per[key].renderedBytes += bytes;
      }
      const list = Object.values(per).sort((a, b) => a.name.localeCompare(b.name));
      const shippedPath = `${outDir}/${fileName}`;
      chunks[fileName] = { shipped: Boolean(shippedFiles[shippedPath]), ...(fileName !== graphName ? { graphName } : {}), packages: list };
      for (const e of list) {
        const key = `${e.name}@${e.version}`;
        packages[key] ??= { name: e.name, version: e.version, chunks: {}, renderedBytes: {} };
        packages[key].chunks[outDir] = (packages[key].chunks[outDir] ?? 0) + 1;
        packages[key].renderedBytes[outDir] = (packages[key].renderedBytes[outDir] ?? 0) + e.renderedBytes;
      }
    }
    outputs[outDir] = { graph: g, renamedFromGraph: rename.size, unresolvedNameGroups: unresolved, chunks: Object.keys(chunks).length, chunksWithThirdParty: Object.values(chunks).filter((c) => c.packages.length).length, files: chunks };
  }
  // Cross-check with the notices the build ships (dist/ and dist-wordpress/).
  const notices = {};
  for (const outDir of ['dist', 'dist-wordpress']) {
    const f = path.join(work, outDir, 'THIRD_PARTY_NOTICES.txt');
    if (!existsSync(f)) continue;
    const listed = new Set([...readFileSync(f, 'utf8').matchAll(/^={80}\n(\S+@[^\s]+) \(/gm)].map((m) => m[1]));
    const inGraph = new Set(Object.values(packages).filter((p) => p.chunks[outDir]).map((p) => `${p.name}@${p.version}`));
    notices[outDir] = {
      listed: listed.size, inGraph: inGraph.size,
      note: 'the notices file ends with config/derived-notices.txt (ported, not bundled code); its entries appear under inNoticesNotInGraph',
      inGraphNotInNotices: [...inGraph].filter((k) => !listed.has(k)).sort(),
      inNoticesNotInGraph: [...listed].filter((k) => !inGraph.has(k)).sort(),
    };
  }
  const file = path.join(OUT, 'inlined-modules.json');
  const doc = {
    schema: INLINED_SCHEMA, sha, generated: now(),
    method: 'module ids of .vg-build/module-graph.<outDir>.json mapped to the nearest node_modules package.json; bytes = rendered length before minification; chunk names re-numbered as deterministicChunkNumbering does (graphName = the name in the graph)',
    packages: Object.fromEntries(Object.entries(packages).sort(([a], [b]) => a.localeCompare(b))),
    notices, outputs,
  };
  writeFileSync(file, `${JSON.stringify(doc, null, 1)}\n`);
  return {
    schema: INLINED_SCHEMA, path: file, sha256: sha256File(file), packages: Object.keys(packages).length,
    perOutput: Object.fromEntries(Object.entries(outputs).map(([k, v]) => [k, { chunks: v.chunks, chunksWithThirdParty: v.chunksWithThirdParty, renamedFromGraph: v.renamedFromGraph, unresolvedNameGroups: v.unresolvedNameGroups.length }])),
    notices,
  };
}
