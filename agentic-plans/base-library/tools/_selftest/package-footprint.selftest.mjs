// package-footprint.mjs self-test (review m0-part1 finding 4, size-tool part): `node _selftest/package-footprint.selftest.mjs`.
// No install: the checks run on fixture results through --from; the path guards run before the archive is read.
import { linkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, expectTrue, finish, runTool, scratch, sha256File, writeJson } from './lib.mjs';

const T = 'package-footprint.mjs';
const dir = scratch('package-footprint');
const p = (f) => path.join(dir, f);
const result = (over = {}) => {
  const doc = {
    tool: 'package-footprint', package: '@rankingcoach/vanguard@0.0.0',
    archive: { file: '/x.tgz', bytes: 1000, sha256: 'a'.repeat(64), unpackedBytes: 5000, files: 10, folders: { dist: { files: 8, bytes: 4000 }, '(root)': { files: 2, bytes: 1000 } } },
    install: { steps: { archive: { bytes: 100000, packages: 20 } }, vanguard: { name: '@rankingcoach/vanguard', bytes: 5000 } },
  };
  return over(doc) ?? doc;
};
const base = writeJson(p('base.json'), result((d) => d));

expect('a result is within itself', runTool(T, ['--from', base, '--check', base]), 0, 'within baseline');
expect('+0.5 % node_modules is within the 1 % tolerance', runTool(T, ['--from', writeJson(p('half.json'), result((d) => { d.install.steps.archive.bytes = 100500; })), '--check', base]), 0);
expect('+2 % node_modules fails', runTool(T, ['--from', writeJson(p('two.json'), result((d) => { d.install.steps.archive.bytes = 102000; })), '--check', base]), 1, 'node_modules bytes');
expect('a new top folder fails (measured against 0)', runTool(T, ['--from', writeJson(p('newf.json'), result((d) => { d.archive.folders.extra = { files: 1, bytes: 10 }; })), '--check', base]), 1, 'folder extra');
expect('a removed top folder is not worse', runTool(T, ['--from', writeJson(p('rmf.json'), result((d) => { delete d.archive.folders['(root)']; })), '--check', base]), 0);

// Finding 4: --out naming the baseline is refused before the archive is read or anything installed.
const before = sha256File(base);
expect('--out equal to --check is refused', runTool(T, ['--archive', p('none.tgz'), '--out', base, '--check', base]), 2, 'name the same file');
expectTrue('the baseline is untouched', sha256File(base) === before);
// PR review of the tools, finding 2 (fixed 2026-12-22): the archive is a file the run reads; --out may not name it either.
writeFileSync(p('pkg.tgz'), 'stands for an archive: the guard runs before it is read');
linkSync(p('pkg.tgz'), p('pkg-link.tgz'));
const archiveBefore = sha256File(p('pkg.tgz'));
expect('--out equal to --archive is refused', runTool(T, ['--archive', p('pkg.tgz'), '--out', p('pkg.tgz')]), 2, 'name the same file');
expect('--out through a hard link to the archive is refused', runTool(T, ['--archive', p('pkg.tgz'), '--out', p('pkg-link.tgz')]), 2, 'name the same file');
expectTrue('the archive is untouched', sha256File(p('pkg.tgz')) === archiveBefore);

// Missing, empty and mismatched evidence.
expect('an empty baseline is refused', runTool(T, ['--from', base, '--check', writeJson(p('empty.json'), { tool: 'package-footprint' })]), 2, 'not usable evidence');
expect('a baseline without the installed package is refused', runTool(T, ['--from', base, '--check', writeJson(p('nov.json'), result((d) => { d.install.vanguard = null; }))]), 2, 'no installed');
expect('a result without the installed package is refused', runTool(T, ['--from', writeJson(p('nov2.json'), result((d) => { d.install.vanguard = null; })), '--check', base]), 2, 'no installed');
expect('a baseline of another tool is refused', runTool(T, ['--from', base, '--check', writeJson(p('other.json'), result((d) => { d.tool = 'css-stats'; }))]), 2, 'not of package-footprint');
finish('package-footprint');
