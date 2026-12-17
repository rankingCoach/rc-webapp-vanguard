// Installed Vanguard against the manifest of the archive it should come from (plan 01 §3), so that a cached archive
// of the same name cannot be mistaken for the new one.
//
// Usage:
//   node agentic-plans/base-library/tools/verify-install.mjs <installed package dir> <manifest.json>
//        [--lock <lockfile>] [--stylesheets-only] [--out <file.json>]
//   node agentic-plans/base-library/tools/verify-install.mjs --help
//
// Checks (all must pass):
//   archive      the archive the manifest names exists, with the recorded sha256 and npm integrity string
//   inventory    files.json (manifest.archive.filesManifest) has the recorded sha256, belongs to this archive and this
//                commit, and lists the recorded number of files (review m0-part1 finding 3: a stale inventory beside a
//                new manifest must not vouch for an old install)
//   lockfile     the lockfile entry of exactly this installed package: npm `packages["<path of the installed dir>"]`;
//                pnpm: the importer of the project that contains the installed dir, its @rankingcoach/vanguard
//                version, and the `packages` record that version selects. Its integrity equals
//                manifest.archive.integrity and its resolved/tarball, resolved against the lockfile's directory, is
//                the archive file itself. The lockfile is --lock, else the nearest package-lock.json or
//                pnpm-lock.yaml above the installed directory (the path as given, symlinks not followed).
//   package.json name and version equal the manifest's.
//   stylesheets  every shipped stylesheet of the manifest exists and has the recorded sha256.
//   files        (unless --stylesheets-only) every file of files.json beside the manifest exists with the recorded
//                sha256, and no other file is installed. A Vanguard postinstall that removes assets (`.vanguardrc`
//                mode) shows up here as missing files; install with --ignore-scripts.
// Exit 0 pass, 1 fail, 2 usage.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseAllDocuments } from 'yaml';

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
const real = (p) => { try { return realpathSync(p); } catch { return path.resolve(p); } };
const PKG = '@rankingcoach/vanguard';

// ---------------------------------------------------------------- archive and inventory, before any file is compared
const archive = manifest.archive ?? {};
let files = null;
if (!archive.path || !existsSync(archive.path)) check('archive', false, `${archive.path ?? '(no archive in the manifest)'} not found`);
else {
  const buf = readFileSync(archive.path);
  const got = sha256(buf);
  const integ = `sha512-${createHash('sha512').update(buf).digest('base64')}`;
  check('archive', got === archive.sha256 && integ === archive.integrity, `${archive.path} sha256 ${got}${got === archive.sha256 ? '' : ` (manifest ${archive.sha256})`}${integ === archive.integrity ? '' : `; integrity ${integ} (manifest ${archive.integrity})`}`);
}
{
  const fm = archive.filesManifest;
  if (!fm?.path || !fm.sha256 || !Number.isInteger(fm.count)) check('inventory', false, 'the manifest records no files.json path, digest and count');
  else if (!existsSync(fm.path)) check('inventory', false, `${fm.path} not found`);
  else {
    const raw = readFileSync(fm.path);
    const doc = JSON.parse(raw.toString('utf8'));
    const n = Object.keys(doc.files ?? {}).length;
    const problems = [];
    if (sha256(raw) !== fm.sha256) problems.push(`digest ${sha256(raw)}, manifest ${fm.sha256}`);
    if (doc.archiveSha256 !== archive.sha256) problems.push(`belongs to archive ${doc.archiveSha256}, manifest ${archive.sha256}`);
    if (doc.sha !== manifest.sha) problems.push(`belongs to commit ${doc.sha}, manifest ${manifest.sha}`);
    if (n !== fm.count) problems.push(`${n} files, manifest ${fm.count}`);
    check('inventory', !problems.length, `${fm.path}: ${problems.length ? problems.join('; ') : `${n} files, digest and archive match`}`);
    if (!problems.length) files = doc.files;
  }
}
/** A file: specifier or a resolved/tarball string, resolved against the lockfile's directory. */
const fileTarget = (lockDir, spec) => (typeof spec === 'string' && spec.startsWith('file:') ? real(path.resolve(lockDir, spec.slice(5))) : null);
const archiveReal = archive.path ? real(archive.path) : null;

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
const want = archive.integrity;
if (!lockFile) check('lockfile', false, 'no package-lock.json or pnpm-lock.yaml found above the installed directory');
else if (lockFile.endsWith('.json')) {
  const lockDir = path.dirname(path.resolve(lockFile));
  const lock = JSON.parse(readFileSync(lockFile, 'utf8'));
  const rel = path.relative(lockDir, path.resolve(pkgDir)).split(path.sep).join('/');
  const entry = lock.packages?.[rel];
  if (!entry) check('lockfile', false, `${lockFile}: no entry "${rel}" (the installed directory)`);
  else {
    check('lockfile integrity', entry.integrity === want, `${lockFile} [${rel}] integrity ${entry.integrity ?? '(none)'}; manifest ${want}`);
    const target = fileTarget(lockDir, entry.resolved);
    check('lockfile resolved', target !== null && target === archiveReal, `resolved ${entry.resolved ?? '(none)'} -> ${target ?? '(not a file: path)'}; archive ${archiveReal}`);
  }
} else {
  // pnpm: the importer of the project that holds the installed directory selects one packages record.
  const lockDir = path.dirname(path.resolve(lockFile));
  const project = path.resolve(pkgDir, ...PKG.split('/').map(() => '..'), '..');
  const importerKey = path.relative(lockDir, project).split(path.sep).join('/') || '.';
  let docs = [];
  try { docs = parseAllDocuments(readFileSync(lockFile, 'utf8')).map((d) => { if (d.errors?.length) throw d.errors[0]; return d.toJSON(); }).filter(Boolean); } catch (e) { check('lockfile', false, `${lockFile}: not readable YAML (${e.message})`); }
  let selected = null;
  for (const d of docs) {
    const imp = d.importers?.[importerKey];
    for (const depType of ['dependencies', 'devDependencies', 'optionalDependencies']) {
      const dep = imp?.[depType]?.[PKG];
      if (dep) selected = { doc: d, depType, version: typeof dep === 'string' ? dep : dep.version, specifier: dep.specifier };
    }
  }
  if (docs.length && !selected) check('lockfile', false, `${lockFile}: importer "${importerKey}" has no ${PKG} dependency`);
  else if (selected) {
    const base = String(selected.version).replace(/\(.*$/, ''); // peer suffix
    const key = `${PKG}@${base}`;
    const rec = selected.doc.packages?.[key];
    if (!rec) check('lockfile', false, `${lockFile}: importer "${importerKey}" selects ${key}, which has no packages record`);
    else {
      check('lockfile integrity', rec.resolution?.integrity === want, `${lockFile} importer "${importerKey}" -> ${key}: integrity ${rec.resolution?.integrity ?? '(none)'}; manifest ${want}`);
      const target = fileTarget(lockDir, rec.resolution?.tarball ?? base);
      check('lockfile resolved', target !== null && target === archiveReal, `tarball ${rec.resolution?.tarball ?? base} -> ${target ?? '(not a file: path)'}; archive ${archiveReal}`);
    }
  }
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
  if (!files) check('files', false, 'not compared: the inventory is not usable (see "inventory")');
  else {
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
