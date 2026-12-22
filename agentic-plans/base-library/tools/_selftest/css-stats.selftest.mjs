// css-stats.mjs self-test (review m0-part1 finding 4, size-tool part): `node _selftest/css-stats.selftest.mjs`.
// No build, no network: two tiny archives made with tar.
import { copyFileSync, existsSync, linkSync, mkdirSync, readFileSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { expect, expectTrue, finish, makeArchive, runTool, scratch, sha256File, writeJson } from './lib.mjs';

const T = 'css-stats.mjs';
const dir = scratch('css-stats');
const p = (f) => path.join(dir, f);
const pkg = JSON.stringify({ name: '@rankingcoach/vanguard', version: '0.0.0', exports: { './style.css': './dist/vanguard.css' } });
const a1 = makeArchive(p('one.tgz'), { 'package.json': pkg, 'dist/vanguard.css': '.vg-a{color:red}\n.b{color:blue!important}\n' });
const a2 = makeArchive(p('two.tgz'), { 'package.json': pkg, 'dist/vanguard.css': '.vg-a{color:red}\n.b{color:blue!important}\n', 'dist-wordpress/vanguard.css': '.x{margin:0}\n' });

// A baseline measured from archive one.
expect('measures a small archive', runTool(T, ['--archive', a1, '--out', p('base.json'), '--work', p('w')]), 0);
expect('a result is within itself (--from)', runTool(T, ['--from', p('base.json'), '--check', p('base.json')]), 0, 'within baseline');

// Finding 4: --out naming the baseline must not overwrite it and pass.
const smaller = JSON.parse(readFileSync(p('base.json'), 'utf8'));
smaller.sheets[0].bytes -= 10; smaller.sheets[0].important = 0;
writeJson(p('smaller.json'), smaller);
copyFileSync(p('smaller.json'), p('same.json'));
const before = sha256File(p('same.json'));
expect('--out equal to --check is refused', runTool(T, ['--archive', a1, '--out', p('same.json'), '--check', p('same.json'), '--work', p('w')]), 2, 'name the same file');
expectTrue('the baseline named by --out is untouched', sha256File(p('same.json')) === before);
symlinkSync(p('smaller.json'), p('link.json'));
expect('--out through a symlink to the baseline is refused', runTool(T, ['--archive', a1, '--out', p('link.json'), '--check', p('smaller.json'), '--work', p('w')]), 2, 'name the same file');
expect('--out as another spelling of the baseline is refused', runTool(T, ['--archive', a1, '--out', path.join(dir, 'w', '..', 'smaller.json'), '--check', p('smaller.json'), '--work', p('w')]), 2, 'name the same file');
expect('a measurement worse than the baseline fails (exit 1, written to a separate --out)', runTool(T, ['--archive', a1, '--out', p('cur.json'), '--check', p('smaller.json'), '--work', p('w')]), 1, 'WORSE THAN BASELINE');
expectTrue('the result records the failed check', JSON.parse(readFileSync(p('cur.json'), 'utf8')).check?.verdict === 'worse');

// PR review of the tools, finding 1 (fixed 2026-12-22): the copy the tool keeps in --work is an output too. A baseline that lies where
// that copy goes (also behind a hard link or a symlink) was replaced by the failing measurement, and the same run then
// passed.
const a3 = makeArchive(p('worse.tgz'), { 'package.json': pkg, 'dist/vanguard.css': '.vg-a{color:red}\n.b{color:blue!important}\n.c{color:green!important}\n' });
const baseBefore = sha256File(p('base.json'));
mkdirSync(p('kept'));
copyFileSync(p('base.json'), p('kept/css-stats.json'));
const kept = ['--archive', a3, '--out', p('kept-out.json'), '--check', p('kept/css-stats.json'), '--work', p('kept')];
expect('a baseline that lies where the --work copy goes is refused', runTool(T, kept), 2, 'name the same file');
expectTrue('that baseline is untouched and no result was written', sha256File(p('kept/css-stats.json')) === baseBefore && !existsSync(p('kept-out.json')));
expect('the same run again is refused again (it passed before)', runTool(T, kept), 2, 'name the same file');
mkdirSync(p('hard'));
linkSync(p('base.json'), p('hard/css-stats.json'));
expect('a --work copy that is a hard link to the baseline is refused', runTool(T, ['--archive', a3, '--out', p('hard-out.json'), '--check', p('base.json'), '--work', p('hard')]), 2, 'name the same file');
mkdirSync(p('soft'));
symlinkSync(p('base.json'), p('soft/css-stats.json'));
expect('a --work copy that is a symlink to the baseline is refused', runTool(T, ['--archive', a3, '--out', p('soft-out.json'), '--check', p('base.json'), '--work', p('soft')]), 2, 'name the same file');
expectTrue('the baseline behind the links is untouched', sha256File(p('base.json')) === baseBefore);
expect('the worse archive fails against that baseline when the copy goes elsewhere', runTool(T, ['--archive', a3, '--out', p('worse.json'), '--check', p('base.json'), '--work', p('w')]), 1, 'WORSE THAN BASELINE');
expectTrue('and the copy in --work is still written', JSON.parse(readFileSync(p('w/css-stats.json'), 'utf8')).check?.verdict === 'worse');

// PR review of the tools, finding 2 (fixed 2026-12-22): the archive is a file the run reads; --out naming it replaced it with JSON.
copyFileSync(a1, p('copy.tgz'));
linkSync(p('copy.tgz'), p('copy-link.tgz'));
const archiveBefore = sha256File(p('copy.tgz'));
expect('--out equal to --archive is refused', runTool(T, ['--archive', p('copy.tgz'), '--out', p('copy.tgz'), '--work', p('w')]), 2, 'name the same file');
expect('--out through a hard link to the archive is refused', runTool(T, ['--archive', p('copy.tgz'), '--out', p('copy-link.tgz'), '--work', p('w')]), 2, 'name the same file');
expectTrue('the archive is untouched', sha256File(p('copy.tgz')) === archiveBefore);

// Missing, empty and mismatched evidence.
writeJson(p('empty.json'), { tool: 'css-stats', sheets: [] });
expect('an empty baseline is refused', runTool(T, ['--from', p('base.json'), '--check', p('empty.json')]), 2, 'no sheets');
writeJson(p('other.json'), { ...JSON.parse(readFileSync(p('base.json'), 'utf8')), tool: 'package-footprint' });
expect('a baseline of another tool is refused', runTool(T, ['--from', p('base.json'), '--check', p('other.json')]), 2, 'not of css-stats');
expect('a missing baseline is refused', runTool(T, ['--from', p('base.json'), '--check', p('nope.json')]), 2, 'does not exist');
expect('--from with --out is refused', runTool(T, ['--from', p('base.json'), '--check', p('base.json'), '--out', p('x.json')]), 2, 'takes no --out');
const otherDef = JSON.parse(readFileSync(p('base.json'), 'utf8'));
otherDef.definitions.gzip = 'Apple gzip -9 -n';
writeJson(p('otherdef.json'), otherDef);
expect('a baseline measured with other definitions fails', runTool(T, ['--from', p('base.json'), '--check', p('otherdef.json')]), 1, 'definitions');

// Inventory: a sheet on one side only.
expect('measures an archive with a second sheet', runTool(T, ['--archive', a2, '--out', p('two.json'), '--work', p('w')]), 0);
expect('a new sheet without a budget fails', runTool(T, ['--from', p('two.json'), '--check', p('base.json')]), 1, 'sheet dist-wordpress/vanguard.css');
expect('a sheet missing from the result fails', runTool(T, ['--from', p('base.json'), '--check', p('two.json')]), 1, 'sheet dist-wordpress/vanguard.css');
finish('css-stats');
