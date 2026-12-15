// Shared plumbing for the size tools in agentic-plans/base-library/tools/ (never shipped).
//
// Every tool follows one contract (plan 02 §1, lane rules):
//   node <tool> --archive <package.tgz> --out <result.json> [--check <baseline.json>] [--work <scratch dir>]
// It prints a table, writes JSON, and with --check exits 1 when a value is worse than the baseline by more than
// its tolerance, printing a table of what got worse. Usage errors exit 2.
//
// The tools never take the heavy lock themselves (the lock is not re-entrant and the caller may already hold it).
// A run that installs the archive or runs a bundler is heavy: start it through tools/with-heavy-lock.sh.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import os from 'node:os';
import path from 'node:path';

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
    if (typeof b !== 'number' || typeof c !== 'number') continue;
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
