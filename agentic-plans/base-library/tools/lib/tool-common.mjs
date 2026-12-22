// Shared plumbing for the size tools in agentic-plans/base-library/tools/ (never shipped).
//
// Every tool follows one contract (plan 02 §1, lane rules):
//   node <tool> --archive <package.tgz> --out <result.json> [--check <baseline.json>] [--work <scratch dir>]
//   node <tool> --from <result.json> --check <baseline.json>       (check an existing result, measure nothing)
// It prints a table, writes JSON, and with --check exits 1 when a value is worse than the baseline by more than
// its tolerance, or an item (sheet, case, folder) exists on one side only, printing a table of what got worse.
// Usage errors and unusable evidence (a baseline of another tool, an empty one, --out naming the baseline or the
// archive) exit 2.
// The baseline is read before anything is written; the check outcome is recorded in the result (`check`).
//
// The tools never take the heavy lock themselves (the lock is not re-entrant and the caller may already hold it).
// A run that installs the archive or runs a bundler is heavy: start it through tools/with-heavy-lock.sh.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PKG = '@rankingcoach/vanguard';
export const PACKS = process.env.VG_PACKS || path.join(os.homedir(), 'Projects/vanguard-packs');

// --name value pairs plus bare --flags; everything else is positional.
export function parseArgs(argv, valueFlags) {
  const opts = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (valueFlags.includes(a)) {
      if (i + 1 >= argv.length) throw new Error(`${a} needs a value`);
      opts[a.slice(2)] = argv[++i];
    } else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else opts._.push(a);
  }
  return opts;
}

export function usageExit(text, message) {
  if (message) console.error(`error: ${message}\n`);
  (message ? console.error : console.log)(text.trim());
  process.exit(message ? 2 : 0);
}

export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// A fresh scratch directory unless --work names one.
export function workDir(tool, given) {
  const dir = given
    ? path.resolve(given)
    : path.join(PACKS, '.work/tools', `${tool}-${new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '')}-${process.pid}`);
  mkdirSync(dir, { recursive: true });
  return dir;
}

// Reads a .tgz in memory. Returns [{ path, type: 'file'|'dir'|'symlink'|'other', size, data }], paths without the
// leading `package/` that npm pack writes. Handles ustar prefix, GNU long names and pax `path` records.
export function readTarGz(file) {
  const buf = gunzipSync(readFileSync(file));
  const entries = [];
  let off = 0, longName = null, paxPath = null;
  const str = (b, s, l) => { const t = b.subarray(s, s + l); const z = t.indexOf(0); return t.subarray(0, z === -1 ? l : z).toString('utf8'); };
  while (off + 512 <= buf.length) {
    const h = buf.subarray(off, off + 512);
    if (h.every((x) => x === 0)) break;
    const size = parseInt(str(h, 124, 12).trim() || '0', 8);
    const type = String.fromCharCode(h[156] || 48);
    const data = buf.subarray(off + 512, off + 512 + size);
    off += 512 + Math.ceil(size / 512) * 512;
    if (type === 'L') { longName = str(data, 0, data.length); continue; }
    if (type === 'x') {
      for (const rec of data.toString('utf8').split('\n')) { const m = rec.match(/^\d+ path=(.*)$/); if (m) paxPath = m[1]; }
      continue;
    }
    if (type === 'g') continue;
    let name = paxPath || longName || (str(h, 345, 155) ? `${str(h, 345, 155)}/${str(h, 0, 100)}` : str(h, 0, 100));
    paxPath = longName = null;
    name = name.replace(/^package\//, '').replace(/\/$/, '');
    const kind = type === '0' || type === '\0' || type === '7' ? 'file' : type === '5' ? 'dir' : type === '2' ? 'symlink' : 'other';
    entries.push({ path: name, type: kind, size: kind === 'file' ? size : 0, data: kind === 'file' ? data : null });
  }
  return entries;
}

export function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, ...opts });
  if (r.status !== 0) {
    throw new Error(`${cmd} ${args.join(' ')} failed (${r.status ?? r.signal})\n${(r.stderr || '').slice(-4000)}`);
  }
  return r.stdout;
}

// Size of a tree without following symlinks. bytes = sum of st_size; disk = allocated blocks (st_blocks * 512).
export function treeSize(dir) {
  let bytes = 0, disk = 0, files = 0;
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      const st = lstatSync(p);
      disk += st.blocks * 512;
      if (e.isDirectory()) walk(p);
      else { bytes += st.size; files++; }
    }
  };
  if (existsSync(dir)) walk(dir);
  return { bytes, disk, files };
}

const npmFlags = ['--ignore-scripts', '--no-audit', '--no-fund', '--no-update-notifier', '--loglevel=error'];

// Installs the archive into <work>/consumer, the way a consumer does: an empty project, `npm install` of the
// listed extras (exact versions) and then of the archive. Reuses an existing install when its marker records the
// same archive hash and the same recipe. Returns { dir, marker, fresh }.
//   steps: [{ name, specs: ['react@19.2.0', ...] }]; the archive is installed as the last step.
//   onStep(name, dir, npmJson) is called after each step (used by package-footprint to measure in between).
export function installArchive(work, archive, steps, onStep) {
  const dir = path.join(work, 'consumer');
  const markerFile = path.join(dir, '.vg-tool-install.json');
  const archiveSha = sha256(readFileSync(archive));
  const recipe = { archiveSha, steps: steps.map((s) => s.specs), npm: run('npm', ['--version']).trim(), node: process.version };
  if (existsSync(markerFile) && !onStep) {
    const marker = JSON.parse(readFileSync(markerFile, 'utf8'));
    if (JSON.stringify(marker.recipe) === JSON.stringify(recipe)) return { dir, marker, fresh: false };
  }
  if (existsSync(dir)) {
    if (!existsSync(markerFile) && readdirSync(dir).length) throw new Error(`${dir} exists and was not made by these tools; pass another --work`);
    rmSync(dir, { recursive: true, force: true });
  }
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'vg-tool-consumer', version: '0.0.0', private: true }, null, 2) + '\n');
  // An .npmrc of its own keeps the project from inheriting a parent workspace; registry settings still come from
  // the user's ~/.npmrc.
  writeFileSync(path.join(dir, '.npmrc'), 'package-lock=true\n');
  const results = [];
  for (const s of [...steps, { name: 'archive', specs: [path.resolve(archive)] }]) {
    const out = run('npm', ['install', '--json', '--save-exact', ...npmFlags, ...s.specs], { cwd: dir });
    let json = {};
    try { json = JSON.parse(out.slice(out.indexOf('{'))); } catch { /* npm prints nothing parseable on some versions */ }
    results.push({ step: s.name, specs: s.specs, added: json.added ?? null });
    if (onStep) onStep(s.name, dir, json);
  }
  const marker = { recipe, results, installed: new Date().toISOString() };
  writeFileSync(markerFile, JSON.stringify(marker, null, 2) + '\n');
  return { dir, marker, fresh: true };
}

export function archiveInfo(archive) {
  const buf = readFileSync(archive);
  return { file: path.resolve(archive), bytes: buf.length, sha256: sha256(buf) };
}

export function writeJson(file, data) {
  mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
}

// Compares flat metric maps. metrics: Map<key, number>. tol(key) -> { pct } or { abs } or null (not gated).
// A gated key present in the baseline and missing now counts as worse. Returns rows that got worse.
export function compareMetrics(base, cur, tol) {
  const worse = [];
  for (const [key, b] of base) {
    const t = tol(key);
    if (!t) continue;
    if (!cur.has(key)) { worse.push({ metric: key, baseline: b, current: 'missing', change: '', tolerance: fmtTol(t) }); continue; }
    const c = cur.get(key);
    if (typeof b !== 'number' || typeof c !== 'number' || !Number.isFinite(b) || !Number.isFinite(c)) {
      worse.push({ metric: key, baseline: b, current: c, change: 'not a number', tolerance: fmtTol(t) });
      continue;
    }
    const limit = t.pct !== undefined ? b * (1 + t.pct / 100) : b + (t.abs ?? 0);
    if (c > limit + 1e-9) {
      worse.push({ metric: key, baseline: b, current: c, change: b ? `${(((c - b) / b) * 100).toFixed(2)} %` : `+${c}`, tolerance: fmtTol(t) });
    }
  }
  return worse;
}
const fmtTol = (t) => (t.pct !== undefined ? `+${t.pct} %` : `+${t.abs ?? 0}`);

export function reportCheck(worse, baselineFile) {
  if (worse.length) {
    console.error(`\nWORSE THAN BASELINE (${baselineFile}):`);
    console.table(worse);
    process.exit(1);
  }
  console.log(`\nwithin baseline (${baselineFile})`);
}

export const kb = (n) => +(n / 1024).toFixed(1);

// ================================================================ evidence guards (review m0-part1 findings 4, 14)
//
// A gate built on these tools must not pass on missing, empty, stale or mismatched evidence, and must not bless its
// own baseline. The size tools therefore:
//   - refuse an --out, or any other file they write (guardOutput), that names a file they read (--check, --from,
//     --archive), also through a symlink, a hard link or another spelling (guardPaths), and read the baseline before
//     anything is written (readEvidence at start-up);
//   - refuse a baseline of another tool, an empty one, or one whose case or sheet inventory differs from the current
//     one (inventoryRows: missing on either side is worse);
//   - record a fingerprint of their own code and of every file it imports (toolFingerprint), so that a caller can tell
//     whether two results were produced by the same tool version.

/** Exit 2 with a message that names the problem (unusable evidence or arguments). */
export function refuse(message) {
  console.error(`REFUSED: ${message}`);
  process.exit(2);
}

/** Device+inode identity of an existing file, or the real path of its parent plus its name for a new one. */
function fileIdentity(file) {
  const abs = path.resolve(file);
  if (existsSync(abs)) {
    const st = statSync(abs); // follows symlinks: a link to the baseline is the baseline
    return { key: `${st.dev}:${st.ino}`, real: realpathSync(abs) };
  }
  let dir = path.dirname(abs);
  const tail = [path.basename(abs)];
  while (!existsSync(dir) && path.dirname(dir) !== dir) { tail.unshift(path.basename(dir)); dir = path.dirname(dir); }
  return { key: null, real: path.join(realpathSync(dir), ...tail) };
}

/** True when a and b name the same file (same inode, or the same real path). */
export function sameFile(a, b) {
  const x = fileIdentity(a);
  const y = fileIdentity(b);
  return (x.key && x.key === y.key) || x.real === y.real;
}

/** The options that name a file a run reads: the baseline, a stored result, the archive it measures. */
const INPUT_OPTIONS = ['check', 'from', 'archive'];

/**
 * A file a run writes may not be a file it reads (--check, --from, --archive), also through a symlink, a hard link or
 * another spelling. `what` names the output in the message. Call it for every file a tool writes outside --out (a copy
 * in --work), before that file is written.
 */
export function guardOutput(file, opts, what) {
  for (const input of INPUT_OPTIONS) {
    if (opts[input] && sameFile(file, opts[input])) {
      refuse(`${what} ${file} and --${input} ${opts[input]} name the same file; a run must not overwrite a file it reads`);
    }
  }
}

/** --out may not be a file the run reads (--check, --from, --archive). Call before measuring or writing anything. */
export function guardPaths(opts) {
  if (opts.out) guardOutput(opts.out, opts, '--out');
  if (opts.from && opts.out) refuse('--from checks an existing result and measures nothing; it takes no --out');
  if (opts.from && !opts.check) refuse('--from needs --check <baseline.json>');
}

/**
 * Reads a result or baseline JSON of `tool`, before anything is written. Refuses a missing or unparsable file, a
 * result of another tool, and one that `validate(doc)` finds unusable (it returns a list of problems).
 */
export function readEvidence(file, tool, role, validate) {
  if (!existsSync(file)) refuse(`${role} ${file} does not exist`);
  let doc;
  const raw = readFileSync(file);
  try { doc = JSON.parse(raw.toString('utf8')); } catch (e) { refuse(`${role} ${file} is not JSON: ${e.message}`); }
  if (!doc || typeof doc !== 'object') refuse(`${role} ${file} is empty`);
  if (doc.tool !== tool) refuse(`${role} ${file} is a result of ${JSON.stringify(doc.tool ?? null)}, not of ${tool}`);
  const problems = validate ? validate(doc) : [];
  if (problems.length) refuse(`${role} ${file} is not usable evidence:\n  ${problems.join('\n  ')}`);
  return { doc, sha256: sha256(raw), file: path.resolve(file) };
}

/** Rows for a check table: an item present on one side only is worse, whichever side it is missing from. */
export function inventoryRows(baseKeys, curKeys, what) {
  const b = new Set(baseKeys);
  const c = new Set(curKeys);
  const rows = [];
  for (const k of b) if (!c.has(k)) rows.push({ metric: `${what} ${k}`, baseline: 'present', current: 'missing', change: '', tolerance: 'same inventory' });
  for (const k of c) if (!b.has(k)) rows.push({ metric: `${what} ${k}`, baseline: 'missing', current: 'present', change: '', tolerance: 'same inventory' });
  return rows;
}

/** The check outcome as recorded in a result: which baseline, its hash, the rows that got worse. */
export function checkRecord(evidence, worse) {
  return { baseline: evidence.file, baselineSha256: evidence.sha256, verdict: worse.length ? 'worse' : 'within', worse };
}

const TOOLS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stableJson = (v) => (v && typeof v === 'object'
  ? (Array.isArray(v) ? `[${v.map(stableJson).join(',')}]` : `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stableJson(v[k])}`).join(',')}}`)
  : JSON.stringify(v));

function packageVersion(fromFile, spec) {
  const name = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
  for (let dir = path.dirname(fromFile); ; dir = path.dirname(dir)) {
    const p = path.join(dir, 'node_modules', name, 'package.json');
    if (existsSync(p)) return { name, version: JSON.parse(readFileSync(p, 'utf8')).version ?? null };
    if (path.dirname(dir) === dir) return { name, version: null };
  }
}

/**
 * Fingerprint of a tool: sha256 of its entry file, of every module it imports through a relative specifier (followed
 * recursively), of every data file a scanned module names in a `@fingerprint-input <relative path>` comment line (`// @fingerprint-input <path>`), and the
 * installed version of every package it imports. Two results with the same fingerprint were produced by the same code.
 */
export function toolFingerprint(entry) {
  const files = {};
  const packages = {};
  const seen = new Set();
  const visit = (file) => {
    const abs = path.resolve(file);
    if (seen.has(abs)) return;
    seen.add(abs);
    const rel = path.relative(TOOLS_DIR, abs).split(path.sep).join('/');
    if (!existsSync(abs)) { files[rel] = null; return; }
    const data = readFileSync(abs);
    files[rel] = sha256(data);
    if (!/\.(mjs|js|cjs)$/.test(abs)) return;
    const raw = data.toString('utf8');
    // Imports named in comments do not count: whole-line // comments and JSDoc body lines are dropped (a block-comment
    // regex is not used: a glob such as 'assets/**' in a string would open one).
    const text = raw.replace(/^\s*(?:\/\/|\/\*|\*).*$/gm, '');
    const specs = [
      ...text.matchAll(/^\s*(?:import|export)\b[^;'"]*?\bfrom\s*(['"])([^'"\n]+)\1/gm), // static, also multi-line
      ...text.matchAll(/^\s*import\s*(['"])([^'"\n]+)\1/gm), // side-effect import
      ...text.matchAll(/\bimport\s*\(\s*(['"])([^'"\n]+)\1\s*\)/g), // dynamic import of a string literal
    ].map((m) => m[2]);
    for (const s of specs) {
      if (s.startsWith('node:')) continue;
      if (s.startsWith('.')) visit(path.resolve(path.dirname(abs), s));
      else { const p = packageVersion(abs, s); packages[p.name] = p.version; }
    }
    for (const m of raw.matchAll(/^\s*\/\/\s*@fingerprint-input\s+(\S+)\s*$/gm)) visit(path.resolve(path.dirname(abs), m[1]));
  };
  visit(entry);
  const sortedFiles = Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)));
  const sortedPackages = Object.fromEntries(Object.entries(packages).sort(([a], [b]) => a.localeCompare(b)));
  return { sha256: sha256(stableJson({ files: sortedFiles, packages: sortedPackages })), files: sortedFiles, packages: sortedPackages };
}

/** The fingerprint of the calling tool (pass import.meta.url). */
export const selfFingerprint = (metaUrl) => toolFingerprint(fileURLToPath(metaUrl));
