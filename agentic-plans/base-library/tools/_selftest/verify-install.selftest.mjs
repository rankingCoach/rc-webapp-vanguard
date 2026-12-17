// verify-install.mjs self-test (review m0-part1 finding 3): `node _selftest/verify-install.selftest.mjs`.
// A fake installed package, a fake archive, files.json, a manifest and npm/pnpm lockfiles in a scratch directory.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, finish, runTool, scratch, sha256, writeJson } from './lib.mjs';

const T = 'verify-install.mjs';
const dir = scratch('verify-install');
const p = (...f) => path.join(dir, ...f);
const P = p('app/node_modules/@rankingcoach/vanguard');
mkdirSync(path.join(P, 'dist'), { recursive: true });
mkdirSync(p('packs'), { recursive: true });
const installed = { 'package.json': JSON.stringify({ name: '@rankingcoach/vanguard', version: '5.0.0-rc.1' }), 'dist/index.js': 'new\n', 'dist/vanguard.css': 'a{}\n' };
for (const [rel, c] of Object.entries(installed)) writeFileSync(path.join(P, rel), c);
writeFileSync(p('packs/v.tgz'), 'archive bytes');
const archiveSha = sha256(readFileSync(p('packs/v.tgz')));
const integrity = `sha512-${createHash('sha512').update(readFileSync(p('packs/v.tgz'))).digest('base64')}`;
const inventory = (files, over = {}) => ({ sha: 'c'.repeat(40), archiveSha256: archiveSha, files, ...over });
const filesOf = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { bytes: Buffer.byteLength(v), sha256: sha256(Buffer.from(v)) }]));

/** Writes files.json and a manifest; `edit` changes the manifest. Returns the manifest path. */
function fixture(name, { files = filesOf(installed), inv = {}, edit } = {}) {
  const fj = writeJson(p('packs', `${name}.files.json`), inventory(files, inv));
  const m = {
    sha: 'c'.repeat(40), sha8: 'cccccccc', packageJson: { name: '@rankingcoach/vanguard', version: '5.0.0-rc.1' },
    stylesheets: { 'dist/vanguard.css': { sha256: sha256(Buffer.from(installed['dist/vanguard.css'])) } },
    archive: { file: 'v.tgz', path: p('packs/v.tgz'), sha256: archiveSha, integrity, filesManifest: { path: fj, sha256: sha256(readFileSync(fj)), count: Object.keys(files).length } },
  };
  edit?.(m);
  return writeJson(p('packs', `${name}.manifest.json`), m);
}
const npmLock = (entry) => writeJson(p('app/package-lock.json'), { lockfileVersion: 3, packages: { '': {}, 'node_modules/@rankingcoach/vanguard': entry } });
const good = fixture('good');

npmLock({ version: '5.0.0-rc.1', resolved: 'file:../packs/v.tgz', integrity });
expect('npm: a correct install passes', runTool(T, [P, good, '--lock', p('app/package-lock.json')]), 0, 'PASS');

// The review's case: an old install with its old inventory, a new manifest whose inventory digest differs.
const oldInstalled = { ...installed, 'dist/index.js': 'old\n' };
const staleManifest = fixture('stale', { files: filesOf(oldInstalled), edit: (m) => { m.archive.filesManifest.sha256 = 'f'.repeat(64); } });
writeFileSync(path.join(P, 'dist/index.js'), 'old\n');
expect('npm: a stale inventory (digest differs from the manifest) fails', runTool(T, [P, staleManifest, '--lock', p('app/package-lock.json')]), 1, 'inventory');
writeFileSync(path.join(P, 'dist/index.js'), 'new\n');
expect('an inventory of another archive fails', runTool(T, [P, fixture('otherarch', { inv: { archiveSha256: 'b'.repeat(64) } }), '--lock', p('app/package-lock.json')]), 1, 'belongs to archive');
expect('an inventory of another commit fails', runTool(T, [P, fixture('othersha', { inv: { sha: 'd'.repeat(40) } }), '--lock', p('app/package-lock.json')]), 1, 'belongs to commit');
expect('an inventory count that differs fails', runTool(T, [P, fixture('count', { edit: (m) => { m.archive.filesManifest.count += 1; } }), '--lock', p('app/package-lock.json')]), 1, 'inventory');
expect('a missing archive fails', runTool(T, [P, fixture('noarch', { edit: (m) => { m.archive.path = p('packs/missing.tgz'); } }), '--lock', p('app/package-lock.json')]), 1, 'archive');
expect('an archive with other bytes fails', runTool(T, [P, fixture('archsha', { edit: (m) => { m.archive.sha256 = 'e'.repeat(64); } }), '--lock', p('app/package-lock.json')]), 1, 'archive');
npmLock({ version: '5.0.0-rc.1', resolved: 'file:../elsewhere/v.tgz', integrity });
expect('npm: resolved naming another file of the same name fails', runTool(T, [P, good, '--lock', p('app/package-lock.json')]), 1, 'lockfile resolved');
writeJson(p('app/package-lock.json'), { lockfileVersion: 3, packages: { '': {}, 'node_modules/other/node_modules/@rankingcoach/vanguard': { resolved: 'file:../packs/v.tgz', integrity } } });
expect('npm: no entry for the installed path fails (no fallback to another entry)', runTool(T, [P, good, '--lock', p('app/package-lock.json')]), 1, 'no entry');

// pnpm: the importer selects the old record; another record has the wanted integrity.
const pnpm = (sel) => {
  writeFileSync(p('app/pnpm-lock.yaml'), `lockfileVersion: '9.0'
importers:
  .:
    dependencies:
      '@rankingcoach/vanguard':
        specifier: ${sel}
        version: ${sel}(react@19.2.0)
packages:
  '@rankingcoach/vanguard@file:old/v.tgz':
    resolution: {integrity: sha512-OLD, tarball: file:old/v.tgz}
    version: 5.0.0-rc.1
  '@rankingcoach/vanguard@file:../packs/v.tgz':
    resolution: {integrity: ${integrity}, tarball: file:../packs/v.tgz}
    version: 5.0.0-rc.1
`);
  return p('app/pnpm-lock.yaml');
};
expect('pnpm: the record the importer selects is used (old one: fails)', runTool(T, [P, good, '--lock', pnpm('file:old/v.tgz')]), 1, 'importer "." -> @rankingcoach/vanguard@file:old/v.tgz');
expect('pnpm: the importer selecting the archive passes', runTool(T, [P, good, '--lock', pnpm('file:../packs/v.tgz')]), 0, 'PASS');
writeFileSync(p('app/pnpm-lock.yaml'), "lockfileVersion: '9.0'\nimporters:\n  .:\n    dependencies: {}\npackages:\n  '@rankingcoach/vanguard@file:../packs/v.tgz':\n    resolution: {integrity: x}\n");
expect('pnpm: an importer without the dependency fails', runTool(T, [P, good, '--lock', p('app/pnpm-lock.yaml')]), 1, 'has no @rankingcoach/vanguard dependency');
finish('verify-install');
