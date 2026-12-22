// Package and install footprint of a Vanguard archive (plan 02 §1 and §3, baseline 00 §3).
const USAGE = `
Usage:
  node agentic-plans/base-library/tools/package-footprint.mjs --archive <package.tgz> --out <result.json>
       [--check <baseline.json>] [--work <scratch dir>]
  node agentic-plans/base-library/tools/package-footprint.mjs --from <result.json> --check <baseline.json>

HEAVY (installs into a scratch project): run it through tools/with-heavy-lock.sh.

Archive (read in memory): archive bytes, unpacked bytes and file count (sum of regular files, as npm pack's
unpackedSize), and files and bytes per top folder ("(root)" = files at the package root).

Install: an empty project in <work>/consumer, \`npm install --ignore-scripts\` of react and react-dom at the
archive's own devDependency version, measured; then \`npm install --ignore-scripts <archive>\`, measured again.
For node_modules it reports bytes (sum of st_size, symlinks not followed), disk (allocated blocks), files,
packages (package-lock entries below node_modules) and top-level packages, plus the largest top-level packages.
MB in the table = 10^6 bytes. duKiB = disk / 1024, which is what \`du -sk node_modules\` prints; 00 §3 wrote
its install sizes as that number / 1000 (167,044 KiB -> "167.0 MB").

--check fails (exit 1) when one of these is more than 1 % above the baseline: archive bytes, unpacked bytes,
unpacked files, bytes or files of a top folder, node_modules bytes and packages after the archive install,
bytes of the installed package itself. A top folder that is new counts against a baseline of 0; a removed one is not
worse. Disk usage is reported, not gated (it depends on the file system). --from checks an existing result without
measuring. A baseline of another tool, one without an archive install or without the installed package, or an
--out naming the baseline: exit 2 (the baseline is read before anything is written).
`;
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import {
  PKG, archiveInfo, checkRecord, compareMetrics, guardPaths, installArchive, parseArgs, readEvidence, readTarGz, reportCheck,
  run, selfFingerprint, treeSize, usageExit, workDir, writeJson,
} from './lib/tool-common.mjs';

const TOOL = 'package-footprint';
let opts;
try { opts = parseArgs(process.argv.slice(2), ['--archive', '--out', '--check', '--work', '--from']); } catch (e) { usageExit(USAGE, e.message); }
if (opts.help) usageExit(USAGE);
guardPaths(opts);
if (!opts.from && (!opts.archive || !opts.out)) usageExit(USAGE, '--archive and --out are required');

const footprintProblems = (doc) => {
  const p = [];
  const isInt = (v) => Number.isInteger(v) && v > 0;
  if (!isInt(doc.archive?.bytes) || !isInt(doc.archive?.unpackedBytes) || !isInt(doc.archive?.files)) p.push('no archive bytes/unpacked bytes/files');
  if (!doc.archive?.folders || !Object.keys(doc.archive.folders).length) p.push('no top folders');
  const a = doc.install?.steps?.archive;
  if (!isInt(a?.bytes) || !isInt(a?.packages)) p.push('no node_modules measurement after the archive install');
  if (!isInt(doc.install?.vanguard?.bytes)) p.push(`no installed ${PKG}`);
  return p;
};
const flat = (r) => {
  const m = new Map([
    ['archive bytes', r.archive.bytes], ['unpacked bytes', r.archive.unpackedBytes], ['unpacked files', r.archive.files],
    ['node_modules bytes', r.install.steps.archive.bytes], ['node_modules packages', r.install.steps.archive.packages],
    [`installed ${PKG} bytes`, r.install.vanguard.bytes],
  ]);
  for (const [k, v] of Object.entries(r.archive.folders)) { m.set(`folder ${k} bytes`, v.bytes); m.set(`folder ${k} files`, v.files); }
  return m;
};
// Evidence first: the baseline is read before anything is measured or written.
const baseline = opts.check ? readEvidence(opts.check, TOOL, 'baseline', footprintProblems) : null;
function check(result) {
  const base = flat(baseline.doc);
  const cur = flat(result);
  for (const k of base.keys()) if (k.startsWith('folder ') && !cur.has(k)) cur.set(k, 0); // a removed folder is not worse
  for (const k of cur.keys()) if (k.startsWith('folder ') && !base.has(k)) base.set(k, 0); // a new folder is measured against 0
  return compareMetrics(base, cur, () => ({ pct: 1 }));
}
if (opts.from) {
  const cur = readEvidence(opts.from, TOOL, 'result (--from)', footprintProblems);
  console.log(`checking ${cur.file} (sha256 ${cur.sha256.slice(0, 12)}) against ${baseline.file}`);
  reportCheck(check(cur.doc), opts.check);
  process.exit(0);
}

const entries = readTarGz(opts.archive);
const pkgJson = JSON.parse(entries.find((e) => e.path === 'package.json').data.toString('utf8'));
const files = entries.filter((e) => e.type === 'file');
const folders = {};
for (const f of files) {
  const top = f.path.includes('/') ? f.path.split('/')[0] : '(root)';
  folders[top] ??= { files: 0, bytes: 0 };
  folders[top].files++; folders[top].bytes += f.size;
}
const archive = {
  ...archiveInfo(opts.archive),
  unpackedBytes: files.reduce((s, f) => s + f.size, 0),
  files: files.length,
  folders: Object.fromEntries(Object.entries(folders).sort((a, b) => b[1].bytes - a[1].bytes)),
};

function measure(dir) {
  const nm = path.join(dir, 'node_modules');
  const size = treeSize(nm);
  const lock = JSON.parse(readFileSync(path.join(dir, 'package-lock.json'), 'utf8'));
  const packages = Object.keys(lock.packages || {}).filter((k) => k.includes('node_modules/')).length;
  const topLevel = [];
  for (const e of existsSync(nm) ? readdirSync(nm, { withFileTypes: true }) : []) {
    if (e.name.startsWith('.') || !e.isDirectory()) continue;
    if (e.name.startsWith('@')) for (const s of readdirSync(path.join(nm, e.name))) topLevel.push(`${e.name}/${s}`);
    else topLevel.push(e.name);
  }
  const perPackage = topLevel.map((name) => ({ name, ...treeSize(path.join(nm, name)) })).sort((a, b) => b.bytes - a.bytes);
  return { bytes: size.bytes, disk: size.disk, duKiB: Math.round(size.disk / 1024), files: size.files, packages, topLevelPackages: topLevel.length, perPackage };
}

const work = workDir('package-footprint', opts.work);
const reactStep = { name: 'react only', specs: [`react@${pkgJson.devDependencies?.react}`, `react-dom@${pkgJson.devDependencies?.['react-dom']}`] };
const install = { npm: run('npm', ['--version']).trim(), node: process.version, steps: {} };
installArchive(work, opts.archive, [reactStep], (step, dir, json) => {
  install.steps[step] = { added: json.added ?? null, ...measure(dir) };
});
const full = install.steps.archive;
install.vanguard = full.perPackage.find((p) => p.name === PKG) || null;
for (const s of Object.values(install.steps)) s.perPackage = s.perPackage.slice(0, 15);

const result = {
  tool: TOOL, measured: new Date().toISOString(), package: `${pkgJson.name}@${pkgJson.version}`,
  toolFingerprint: selfFingerprint(import.meta.url), node: process.version, archive, install,
};
const incomplete = footprintProblems(result);
const worse = baseline && !incomplete.length ? check(result) : null;
if (worse) result.check = checkRecord(baseline, worse);
writeJson(opts.out, result);

const mb = (n) => +(n / 1e6).toFixed(1);
console.table({
  archive: { bytes: archive.bytes, files: '', MB: mb(archive.bytes) },
  unpacked: { bytes: archive.unpackedBytes, files: archive.files, MB: mb(archive.unpackedBytes) },
  ...Object.fromEntries(Object.entries(archive.folders).map(([k, v]) => [`  ${k}`, { bytes: v.bytes, files: v.files, MB: mb(v.bytes) }])),
});
console.table(Object.fromEntries(Object.entries(install.steps).map(([k, s]) => [`node_modules after ${k}`, {
  bytes: s.bytes, MB: mb(s.bytes), duKiB: s.duKiB, files: s.files, packages: s.packages, topLevel: s.topLevelPackages, added: s.added,
}])));
console.table(full.perPackage.slice(0, 12).map((p) => ({ package: p.name, MB: mb(p.bytes), duKiB: Math.round(p.disk / 1024), files: p.files })));

if (incomplete.length) { console.error(`\nMEASUREMENT INCOMPLETE: ${incomplete.join('; ')}`); process.exit(1); }
if (worse) reportCheck(worse, opts.check);
