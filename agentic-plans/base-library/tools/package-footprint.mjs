// Package and install footprint of a Vanguard archive (plan 02 §1 and §3, baseline 00 §3).
const USAGE = `
Usage:
  node agentic-plans/base-library/tools/package-footprint.mjs --archive <package.tgz> --out <result.json>
       [--check <baseline.json>] [--work <scratch dir>]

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
bytes of the installed package itself. Disk usage is reported, not gated (it depends on the file system).
`;
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import {
  PKG, archiveInfo, compareMetrics, installArchive, parseArgs, readTarGz, reportCheck, run, treeSize, usageExit, workDir, writeJson,
} from './lib/tool-common.mjs';

let opts;
try { opts = parseArgs(process.argv.slice(2), ['--archive', '--out', '--check', '--work']); } catch (e) { usageExit(USAGE, e.message); }
if (opts.help) usageExit(USAGE);
if (!opts.archive || !opts.out) usageExit(USAGE, '--archive and --out are required');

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

const result = { tool: 'package-footprint', measured: new Date().toISOString(), package: `${pkgJson.name}@${pkgJson.version}`, archive, install };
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

if (opts.check) {
  const flat = (r) => {
    const m = new Map([
      ['archive bytes', r.archive.bytes], ['unpacked bytes', r.archive.unpackedBytes], ['unpacked files', r.archive.files],
      ['node_modules bytes', r.install.steps.archive.bytes], ['node_modules packages', r.install.steps.archive.packages],
    ]);
    if (r.install.vanguard) m.set(`installed ${PKG} bytes`, r.install.vanguard.bytes);
    for (const [k, v] of Object.entries(r.archive.folders)) { m.set(`folder ${k} bytes`, v.bytes); m.set(`folder ${k} files`, v.files); }
    return m;
  };
  const base = flat(JSON.parse(readFileSync(opts.check, 'utf8')));
  const cur = flat(result);
  for (const k of base.keys()) if (k.startsWith('folder ') && !cur.has(k)) cur.set(k, 0); // a removed folder is not worse
  reportCheck(compareMetrics(base, cur, () => ({ pct: 1 })), opts.check);
}
