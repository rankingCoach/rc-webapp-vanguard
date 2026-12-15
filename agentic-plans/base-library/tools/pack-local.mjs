// Local package pipeline (plan 01 §1): turn one Vanguard commit into an archive that consumers install exactly like a
// published version, with a manifest of what was built and proof that the gates ran on that same archive.
//
// Usage:
//   node agentic-plans/base-library/tools/pack-local.mjs [--ref <git ref>] [--label control|candidate]
//        [--pair-with <manifest.json>] [--skip-gate] [--skip-measure] [--force]
//        [--gate-node <node bin dir>] [--regate] [--gate-npm-scripts]
//   node agentic-plans/base-library/tools/pack-local.mjs --check-pair <manifestA.json> <manifestB.json>
//   node agentic-plans/base-library/tools/pack-local.mjs --help
//
// Every build happens in a detached worktree of the commit, ~/Projects/vanguard-packs/.work/<sha8>, never in the
// checkout this script lives in. Without --ref the commit is HEAD; the current branch must end in `-radu`, and
// uncommitted paths are listed (they are not in the archive). The script never edits package.json, never pushes,
// never publishes.
//
// Steps (each recorded in <packs>/<sha8>/manifest.json as it finishes):
//   1. worktree + `pnpm install --frozen-lockfile --ignore-scripts`   (heavy: lock wrapper)
//   2. tool versions (Node, pnpm, npm), Vanguard lockfile sha256
//   3. one clean build: `pnpm run build`                                (heavy: lock wrapper)
//   4. `npm pack --ignore-scripts` of that build into <packs>/<sha8>/; dist identity check (packed dist = disk dist)
//   5a. BL-G2: PACKAGE_FIXTURE_TGZ=<archive> agentic-plans/mui-upgrade-gates/package.sh in the worktree (heavy)
//   5b. measure: every archive-reading tool in this tools folder,
//       `node <tool> --archive <tgz> --out <packs>/<sha8>/measure/<tool>.json`   (heavy: lock wrapper)
//   6. manifest.json, files.json (sha256 of every shipped file), inlined-modules.json (third-party packages per chunk)
//   7. install lines for rc-webapp and Dineful
//
// Reuse: a complete manifest whose archive still has the recorded sha256 is reused as is (only the label is added).
// An incomplete one whose archive is intact resumes after the pack (gate, measure); --force rebuilds from scratch.
// --gate-node runs BL-G2 with another Node (e.g. ~/.nvm/versions/node/v22.20.0/bin, the publish job's Node: Node 24's
// CLDR 48 fails two locale specs, and package.sh stops at its first step). --regate runs the gate again on an existing
// archive; earlier results stay in manifest.gateHistory and their output folders are kept (gate-<n>).
// The gate always runs with `pnpm` pinned to the package's `packageManager` (a corepack shim first on PATH): corepack
// ignores package.json files inside node_modules and falls back to the machine's global pnpm, which fails
// scripts/_package-exports.spec.ts when it runs in the installed fixture. --gate-npm-scripts sets
// npm_config_ignore_scripts=false for the gate (as on CI, where no ~/.npmrc sets ignore-scripts=true): the packed
// declaration consumers then run Vanguard's postinstall. Both are recorded in manifest.gate.env.
// Pairing: control and candidate must be built with the same Node, pnpm and npm versions on the same platform.
// --pair-with checks that before any work; a candidate without --pair-with is paired automatically with the
// control of its merge base with origin/release/5.0 when that control exists. --check-pair compares two manifests.
// Exit codes: 0 done (gate result is in the manifest and printed; exit 1 when the gate or a measure tool failed),
// 2 usage, 3 refused (branch, pairing), 4 a step failed (install, build, pack).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync, rmSync, openSync, closeSync, writeSync, renameSync,
} from 'node:fs';
import { gzipSync } from 'node:zlib';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const USAGE = `usage:
  node pack-local.mjs [--ref <git ref>] [--label control|candidate] [--pair-with <manifest.json>]
                      [--skip-gate] [--skip-measure] [--force] [--gate-node <node bin dir>] [--regate] [--gate-npm-scripts]
  node pack-local.mjs --check-pair <manifestA.json> <manifestB.json>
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

// ---------------------------------------------------------------- pairing (also usable alone)
const PAIR_KEYS = ['node', 'pnpm', 'npm', 'platform', 'arch'];
export function pairProblems(a, b) {
  const problems = [];
  for (const k of PAIR_KEYS) {
    if ((a.tools?.[k] ?? null) !== (b.tools?.[k] ?? null)) problems.push(`${k}: ${a.tools?.[k]} vs ${b.tools?.[k]}`);
  }
  return problems;
}
function pairNotes(a, b) {
  const notes = [];
  if (a.vanguardLockfile?.sha256 !== b.vanguardLockfile?.sha256) notes.push('Vanguard lockfile differs (dependency change between the commits)');
  if (a.archive?.file !== b.archive?.file) notes.push(`archive names differ: ${a.archive?.file} vs ${b.archive?.file}`);
  return notes;
}
if (has('--check-pair')) {
  const i = argv.indexOf('--check-pair');
  const [fa, fb] = [argv[i + 1], argv[i + 2]];
  if (!fa || !fb) { console.error(USAGE); process.exit(2); }
  const [a, b] = [fa, fb].map((f) => JSON.parse(readFileSync(f, 'utf8')));
  const problems = pairProblems(a, b);
  for (const n of pairNotes(a, b)) console.log(`note: ${n}`);
  if (problems.length) { console.error(`NOT PAIRABLE (tool versions differ):\n  ${problems.join('\n  ')}`); process.exit(3); }
  console.log(`pairable: ${a.sha8} (${a.labels?.join('/')}) and ${b.sha8} (${b.labels?.join('/')}) built with ${PAIR_KEYS.map((k) => `${k} ${a.tools[k]}`).join(', ')}`);
  process.exit(0);
}

const label = flag('--label');
if (label && !['control', 'candidate'].includes(label)) { console.error(`--label must be control or candidate\n${USAGE}`); process.exit(2); }

// ---------------------------------------------------------------- process helpers
function capture(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, ...opts });
  if (r.error) throw r.error;
  if (r.status !== 0 && !opts.allowFail) throw new Error(`${cmd} ${args.join(' ')} exited ${r.status}\n${r.stderr}`);
  return opts.allowFail ? r : r.stdout.trim();
}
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

// ---------------------------------------------------------------- 0. resolve the commit
const REPO = git(['rev-parse', '--show-toplevel'], HERE);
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
console.log(`commit ${sha} (${refInput ?? `HEAD of ${branch}`}), label ${label ?? '(none)'}\n  out      ${OUT}\n  worktree ${WORK}`);

// ---------------------------------------------------------------- 2a. tool versions (before any work, for pairing)
const childPath = `${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH}`;
const toolEnv = { PATH: childPath };
function toolVersions(cwd) {
  const v = (cmd) => lastLine(capture(cmd, ['--version'], { cwd, env: { ...process.env, ...toolEnv }, allowFail: true }).stdout ?? '');
  return { node: process.version, pnpm: v('pnpm'), npm: v('npm'), platform: process.platform, arch: process.arch, os: `${os.type()} ${os.release()}` };
}

let manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : null;
const save = () => {
  manifest.updated = now();
  const tmp = `${MANIFEST}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(manifest, null, 2)}\n`);
  renameSync(tmp, MANIFEST);
};

// The pairing partner: explicit, or for a candidate the control of the merge base with origin/release/5.0.
let partnerFile = flag('--pair-with');
if (!partnerFile && label === 'candidate') {
  const mb = capture('git', ['-C', REPO, 'merge-base', sha, 'origin/release/5.0'], { allowFail: true }).stdout?.trim();
  const f = mb && path.join(PACKS, mb.slice(0, 8), 'manifest.json');
  if (f && existsSync(f) && mb !== sha) { partnerFile = f; console.log(`pairing with the control of the merge base: ${f}`); }
}
let partner = null;
if (partnerFile) {
  partner = JSON.parse(readFileSync(partnerFile, 'utf8'));
  const mine = manifest?.tools ?? toolVersions(REPO);
  const problems = pairProblems(partner, { tools: mine });
  if (problems.length) {
    console.error(`REFUSED: ${partnerFile} was built with other tool versions:\n  ${problems.join('\n  ')}`);
    process.exit(3);
  }
}

const archiveIntact = manifest?.archive?.path && existsSync(manifest.archive.path) && sha256File(manifest.archive.path) === manifest.archive.sha256;
if (manifest && manifest.sha !== sha) { console.error(`${MANIFEST} belongs to ${manifest.sha}, not ${sha}`); process.exit(4); }
if (has('--force') || !archiveIntact) {
  if (manifest && !archiveIntact) console.log('existing manifest has no intact archive: building from scratch');
  manifest = {
    schema: 1, complete: false, sha, sha8, ref: refInput ?? 'HEAD', branch, labels: [], created: now(), updated: null,
    builtFrom: refInput ? `commit ${sha}` : `commit ${sha} (HEAD of ${branch}; uncommitted paths not included)`,
    dirtyPathsNotIncluded: dirtyPaths, packs: OUT, worktree: WORK, steps: {},
  };
} else if (manifest.complete) {
  console.log(`reusing the complete manifest of ${sha8} (archive sha256 verified)`);
}
if (label && !manifest.labels.includes(label)) manifest.labels.push(label);
if (!refInput) manifest.dirtyPathsNotIncluded = dirtyPaths;
save();

const fail = (step, res, msg) => {
  manifest.steps[step] = { ...res, status: 'failed' };
  save();
  console.error(`FAILED at ${step}: ${msg ?? `exit ${res.exitCode}`}; log ${res.log}`);
  process.exit(4);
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
  const wtStatus = capture('git', ['-C', WORK, 'status', '--porcelain', '--untracked-files=no'], {}).split('\n').filter(Boolean);
  if (wtStatus.length) { console.error(`worktree ${WORK} has modified tracked files:\n${wtStatus.join('\n')}`); process.exit(4); }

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
  const buildLog = stripAnsi(readFileSync(b.log, 'utf8'));
  manifest.steps.build = { ...b, status: 'ok', trackedFilesChanged: changed, tsErrorLines: (buildLog.match(/error TS\d+/g) ?? []).length };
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
  const { files } = JSON.parse(readFileSync(manifest.archive.filesManifest.path, 'utf8'));
  manifest.inlinedModules = writeInlinedModules(WORK, files);
  console.log(`inlined-modules.json regenerated (schema ${INLINED_SCHEMA})`);
  save();
}

// ---------------------------------------------------------------- 5a. BL-G2 on that archive
if (has('--regate') && manifest.gate) {
  manifest.gateHistory ??= [];
  const n = manifest.gateHistory.length + 1;
  const kept = path.join(OUT, `gate-${n}`);
  if (existsSync(manifest.gate.out)) renameSync(manifest.gate.out, kept);
  if (existsSync(manifest.gate.log)) renameSync(manifest.gate.log, path.join(OUT, `gate-${n}.log`));
  manifest.gateHistory.push({ ...manifest.gate, out: kept, log: path.join(OUT, `gate-${n}.log`) });
  delete manifest.gate;
  save();
}
if (!has('--skip-gate') && manifest.gate?.status !== 'done') {
  const gateOut = path.join(OUT, 'gate');
  const gateNodeDir = flag('--gate-node') ? path.resolve(flag('--gate-node').replace(/\/node$/, '')) : path.dirname(process.execPath);
  const pm = /^pnpm@([\w.+-]+)$/.exec(manifest.packageJson?.packageManager ?? '')?.[1];
  const shimDir = path.join(OUT, '.gate-bin');
  mkdirSync(shimDir, { recursive: true });
  if (pm) writeFileSync(path.join(shimDir, 'pnpm'), `#!/bin/sh\nexec corepack pnpm@${pm} "$@"\n`, { mode: 0o755 });
  const gatePath = `${pm ? `${shimDir}${path.delimiter}` : ''}${gateNodeDir}${path.delimiter}${process.env.PATH}`;
  const gateEnv = { PATH: gatePath, ...(has('--gate-npm-scripts') ? { npm_config_ignore_scripts: 'false' } : {}) };
  const gateNode = lastLine(capture('node', ['--version'], { env: { ...process.env, PATH: gatePath } }));
  rmSync(gateOut, { recursive: true, force: true });
  mkdirSync(gateOut, { recursive: true });
  // The archive must still be what the worktree dist is (a resumed run could follow a rebuild by hand).
  const id = spawnSync('python3', [path.join(WORK, 'agentic-plans/mui-upgrade-gates/package-dist-identity.py'), manifest.archive.path, WORK], { encoding: 'utf8' });
  if (id.status !== 0) { console.error(`worktree dist no longer matches the archive: ${id.stdout}${id.stderr}`); process.exit(4); }
  console.log(`gate: BL-G2 package.sh on the archive with node ${gateNode} (heavy lock)`);
  const g = runLogged({
    cmd: 'bash', args: ['agentic-plans/mui-upgrade-gates/package.sh'], cwd: WORK,
    env: { ...gateEnv, PACKAGE_FIXTURE_TGZ: manifest.archive.path, PACKAGE_FIXTURE_OUT: gateOut },
    log: path.join(OUT, 'gate.log'), heavy: `pack-local: BL-G2 ${sha8} (node ${gateNode})`,
  });
  manifest.gate = { status: 'done', passed: g.exitCode === 0, node: gateNode, env: { pnpmPinned: pm ?? null, npmIgnoreScripts: has('--gate-npm-scripts') ? 'false (forced)' : 'machine default' }, ...g, out: gateOut, summary: gateSummary(gateOut, g.log) };
  save();
}

// ---------------------------------------------------------------- 5b. measure
if (!has('--skip-measure') && manifest.measure?.status !== 'done') {
  const measureDir = path.join(OUT, 'measure');
  mkdirSync(measureDir, { recursive: true });
  const results = {};
  for (const t of measureTools()) {
    if (!t.entry) { results[t.name] = { status: 'not available' }; continue; }
    const outFile = path.join(measureDir, `${t.name}.json`);
    console.log(`measure: ${t.name} (heavy lock)`);
    const r = runLogged({
      cmd: process.execPath, args: [t.entry, '--archive', manifest.archive.path, '--out', outFile], cwd: REPO, env: toolEnv,
      log: path.join(measureDir, `${t.name}.log`), heavy: `pack-local: measure ${t.name} ${sha8}`,
    });
    results[t.name] = { status: r.exitCode === 0 ? 'ok' : 'failed', ...r, out: existsSync(outFile) ? outFile : null, toolSha256: sha256File(t.entry) };
  }
  manifest.measure = { status: 'done', toolsDir: HERE, results };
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
if (partner) {
  const problems = pairProblems(partner, manifest);
  manifest.pairing = { with: partnerFile, partnerSha: partner.sha, result: problems.length ? `NOT PAIRABLE: ${problems.join('; ')}` : 'same tool versions', notes: pairNotes(partner, manifest) };
}
manifest.complete = Boolean(manifest.archive && manifest.gate && manifest.measure);
save();

console.log(`\narchive   ${manifest.archive.path}\nsha256    ${manifest.archive.sha256}\nintegrity ${manifest.archive.integrity}`);
console.log(`size      ${manifest.archive.packedSize} B packed, ${manifest.archive.unpackedSize} B unpacked, ${manifest.archive.fileCount} files`);
for (const [f, s] of Object.entries(manifest.stylesheets)) console.log(`css       ${f}  ${s.bytes} B  gzip ${s.gzip9} B  ${s.sha256}`);
for (const g of manifest.gateHistory ?? []) console.log(`BL-G2     (earlier, node ${g.node ?? manifest.tools.node}) ${g.passed ? 'PASSED' : `FAILED (exit ${g.exitCode})`}  log ${g.log}`);
if (manifest.gate) console.log(`BL-G2     node ${manifest.gate.node ?? manifest.tools.node}: ${manifest.gate.passed ? 'PASSED' : `FAILED (exit ${manifest.gate.exitCode})`}  log ${manifest.gate.log}`);
if (manifest.measure) for (const [k, v] of Object.entries(manifest.measure.results)) console.log(`measure   ${k}: ${v.status}`);
console.log(`manifest  ${MANIFEST}\n`);
for (const [k, lines] of Object.entries(manifest.installLines)) console.log(`${k}:\n  ${lines.join('\n  ')}`);
const red = (manifest.gate && !manifest.gate.passed) || Object.values(manifest.measure?.results ?? {}).some((r) => r.status === 'failed');
process.exit(red ? 1 : 0);

// ================================================================ helpers used above

/** Archive-reading tools: the known ones (missing = "not available") plus any other tool that takes --archive. */
function measureTools() {
  const known = ['css-stats.mjs', 'package-footprint.mjs', 'vite-probe'];
  const self = new Set(['pack-local.mjs', 'verify-install.mjs', 'lock-diff.mjs', 'with-heavy-lock.sh']);
  const resolve = (name) => {
    const p = path.join(HERE, name);
    if (!existsSync(p)) return null;
    if (statSync(p).isFile()) return p;
    for (const c of ['index.mjs', `${name}.mjs`, 'run.mjs', 'main.mjs']) if (existsSync(path.join(p, c))) return path.join(p, c);
    return null;
  };
  const tools = known.map((n) => ({ name: n.replace(/\.mjs$/, ''), entry: resolve(n) }));
  for (const f of readdirSync(HERE)) {
    if (!f.endsWith('.mjs') || self.has(f) || known.includes(f)) continue;
    if (readFileSync(path.join(HERE, f), 'utf8').includes("'--archive'")) tools.push({ name: f.replace(/\.mjs$/, ''), entry: path.join(HERE, f) });
  }
  return tools;
}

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
