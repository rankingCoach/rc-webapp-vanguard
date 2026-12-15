// Installed Vanguard against the manifest of the archive it should come from (plan 01 §3), so that a cached archive
// of the same name cannot be mistaken for the new one.
//
// Usage:
//   node agentic-plans/base-library/tools/verify-install.mjs <installed package dir> <manifest.json>
//        [--lock <lockfile>] [--stylesheets-only] [--out <file.json>]
//   node agentic-plans/base-library/tools/verify-install.mjs --help
//
// Checks (all must pass):
//   lockfile     the lockfile's integrity string for @rankingcoach/vanguard equals manifest.archive.integrity and its
//                resolved/tarball names the archive file. The lockfile is --lock, else the nearest package-lock.json
//                or pnpm-lock.yaml above the installed directory (the path as given, symlinks not followed).
//   package.json name and version equal the manifest's.
//   stylesheets  every shipped stylesheet of the manifest exists and has the recorded sha256.
//   files        (unless --stylesheets-only) every file of files.json beside the manifest exists with the recorded
//                sha256, and no other file is installed. A Vanguard postinstall that removes assets (`.vanguardrc`
//                mode) shows up here as missing files; install with --ignore-scripts.
// Exit 0 pass, 1 fail, 2 usage.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const USAGE = 'usage: verify-install.mjs <installed package dir> <manifest.json> [--lock <lockfile>] [--stylesheets-only] [--out <file.json>]';
const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) { console.log(USAGE); process.exit(0); }
const flag = (name) => { const i = argv.indexOf(name); return i === -1 ? undefined : argv[i + 1]; };
const positional = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && ['--lock', '--out'].includes(argv[i - 1])));
const [pkgDir, manifestFile] = positional;
if (!pkgDir || !manifestFile) { console.error(USAGE); process.exit(2); }
if (!existsSync(path.join(pkgDir, 'package.json'))) { console.error(`${pkgDir}: no package.json (not installed?)`); process.exit(2); }

const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const checks = [];
const check = (name, ok, detail) => checks.push({ check: name, result: ok ? 'pass' : 'FAIL', detail });

// ---------------------------------------------------------------- lockfile
function findLock(start) {
  let dir = path.resolve(start);
  for (;;) {
    for (const f of ['package-lock.json', 'pnpm-lock.yaml']) if (existsSync(path.join(dir, f))) return path.join(dir, f);
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}
const lockFile = flag('--lock') ?? findLock(path.dirname(path.resolve(pkgDir)));
const want = manifest.archive.integrity;
const archiveName = manifest.archive.file;
if (!lockFile) check('lockfile', false, 'no package-lock.json or pnpm-lock.yaml found above the installed directory');
else if (lockFile.endsWith('.json')) {
  const lock = JSON.parse(readFileSync(lockFile, 'utf8'));
  const rel = path.relative(path.dirname(lockFile), path.resolve(pkgDir)).split(path.sep).join('/');
  const entry = lock.packages?.[rel] ?? lock.packages?.['node_modules/@rankingcoach/vanguard'];
  if (!entry) check('lockfile', false, `${lockFile}: no entry ${rel}`);
  else {
    check('lockfile integrity', entry.integrity === want, `${lockFile} [${rel}] integrity ${entry.integrity ?? '(none)'}; manifest ${want}`);
    check('lockfile resolved', typeof entry.resolved === 'string' && entry.resolved.endsWith(archiveName), `resolved ${entry.resolved}`);
  }
} else {
  // pnpm: the packages entry of @rankingcoach/vanguard carries `resolution: {integrity: …, tarball: file:…}`.
  const text = readFileSync(lockFile, 'utf8');
  const found = [...text.matchAll(/^ {2}(?:'(@rankingcoach\/vanguard@[^']+)'|(@rankingcoach\/vanguard@\S+)):\n((?: {4}.*\n?)+)/gm)]
    .map((m) => ({ key: m[1] ?? m[2], integrity: m[3].match(/integrity: ([^,}\s]+)/)?.[1], tarball: m[3].match(/tarball: ([^,}\s]+)/)?.[1] }))
    .filter((f) => f.integrity);
  const hit = found.find((f) => f.integrity === want);
  check('lockfile integrity', Boolean(hit), `${lockFile}: ${found.length ? found.map((f) => `${f.key} integrity ${f.integrity}`).join('; ') : 'no @rankingcoach/vanguard entry'}; manifest ${want}`);
  check('lockfile resolved', Boolean(hit && (hit.tarball ?? hit.key).endsWith(archiveName)), `tarball ${hit?.tarball ?? hit?.key ?? '(none)'}`);
}

// ---------------------------------------------------------------- package.json
const pkg = JSON.parse(readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
check('package name/version', pkg.name === manifest.packageJson.name && pkg.version === manifest.packageJson.version,
  `installed ${pkg.name}@${pkg.version}; manifest ${manifest.packageJson.name}@${manifest.packageJson.version}`);

// ---------------------------------------------------------------- stylesheets
for (const [rel, s] of Object.entries(manifest.stylesheets ?? {})) {
  const f = path.join(pkgDir, rel);
  const got = existsSync(f) ? sha256(readFileSync(f)) : null;
  check(`stylesheet ${rel}`, got === s.sha256, got ? `sha256 ${got}${got === s.sha256 ? '' : ` (manifest ${s.sha256})`}` : 'missing');
}

// ---------------------------------------------------------------- every file
if (!argv.includes('--stylesheets-only')) {
  const filesJson = manifest.archive.filesManifest?.path ?? path.join(path.dirname(manifestFile), 'files.json');
  if (!existsSync(filesJson)) check('files', false, `${filesJson} not found`);
  else {
    const { files } = JSON.parse(readFileSync(filesJson, 'utf8'));
    const walk = (dir, base, out) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) { if (!(dir === base && e.name === 'node_modules')) walk(p, base, out); } else if (e.isFile()) out.push(path.relative(base, p).split(path.sep).join('/'));
      }
      return out;
    };
    const installed = new Set(walk(path.resolve(pkgDir), path.resolve(pkgDir), []));
    const missing = [];
    const differ = [];
    for (const [rel, f] of Object.entries(files)) {
      if (!installed.has(rel)) { missing.push(rel); continue; }
      if (sha256(readFileSync(path.join(pkgDir, rel))) !== f.sha256) differ.push(rel);
    }
    const extra = [...installed].filter((rel) => !files[rel]);
    const ok = !missing.length && !differ.length && !extra.length;
    check('files', ok, `${Object.keys(files).length} in archive, ${installed.size} installed; missing ${missing.length}, different ${differ.length}, extra ${extra.length}`
      + (ok ? '' : `; first: ${[...missing.slice(0, 3).map((r) => `-${r}`), ...differ.slice(0, 3).map((r) => `~${r}`), ...extra.slice(0, 3).map((r) => `+${r}`)].join(' ')}`));
  }
}

console.log(`verify-install: ${path.resolve(pkgDir)}\n  against ${manifestFile} (${manifest.sha8}, archive sha256 ${manifest.archive.sha256})`);
console.table(checks);
const failed = checks.filter((c) => c.result !== 'pass');
const out = flag('--out');
if (out) writeFileSync(out, `${JSON.stringify({ pkgDir: path.resolve(pkgDir), manifest: manifestFile, lockFile, checks, verdict: failed.length ? 'FAIL' : 'PASS' }, null, 2)}\n`);
console.log(failed.length ? `FAIL: ${failed.map((c) => c.check).join(', ')}` : 'PASS');
process.exit(failed.length ? 1 : 0);
