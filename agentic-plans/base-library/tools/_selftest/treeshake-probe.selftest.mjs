// treeshake-probe.mjs and probe-cases.mjs self-test (review m0-part1 findings 4, 15, 27):
// `node _selftest/treeshake-probe.selftest.mjs`. No install, no build: the checks run on fixture results through
// --from, the case list is generated from the repository's package.json and src/tiers.json, and the repository-mode
// output guard runs on scratch directories before anything is bundled.
import { existsSync, linkSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { buildCases, CASE_TIERS, fixedCases, subpathOfFolder, TIERS_FILE } from '../probe-cases.mjs';
import { REPO, expect, expectTrue, finish, runTool, scratch, sha256File, writeJson } from './lib.mjs';

const T = 'treeshake-probe.mjs';
const dir = scratch('treeshake');
const p = (f) => path.join(dir, f);

// ---------------------------------------------------------------- finding 15: the case list
const pkg = JSON.parse(readFileSync(path.join(REPO, 'package.json'), 'utf8'));
const tiers = JSON.parse(readFileSync(TIERS_FILE, 'utf8'));
const { cases, inventory } = buildCases(pkg);
const names = new Set(cases.map((c) => c.name));
const exportKeys = new Set(Object.keys(pkg.exports).map((k) => k.replace(/^\.\/?/, '')));
const expected = Object.entries(tiers.folders).filter(([f, v]) => CASE_TIERS.includes(v.tier) && exportKeys.has(subpathOfFolder(f) ?? '\0'));
expectTrue(`every primitives/core folder with a public subpath has a case (${expected.length})`, expected.every(([f, v]) => names.has(`${v.tier}: ${subpathOfFolder(f)} (import *)`)), expected.filter(([f, v]) => !names.has(`${v.tier}: ${subpathOfFolder(f)} (import *)`)).map(([f]) => f).join(', '));
for (const n of ['primitives: Link (import *)', 'primitives: Textarea (import *)', 'core: Drawer (import *)', 'core: Menu (import *)']) expectTrue(`case named in the review exists: ${n}`, names.has(n));
expectTrue(`the ${fixedCases.length} fixed groups keep their names`, fixedCases.every((c) => names.has(c.name)) && names.has('SurfaceCard (common)') && names.has('root barrel: everything'));
expectTrue('the inventory lists folders without a subpath and the tier manifest hash', Array.isArray(inventory.withoutSubpath) && /^[0-9a-f]{64}$/.test(inventory.tiersSha256) && inventory.total === cases.length);
let threw = '';
try { buildCases({ name: 'x', exports: { '.': './dist/index.js' } }); } catch (e) { threw = e.message; }
expectTrue('a package without any tier subpath yields an error, not an empty list', /no folder of the tiers/.test(threw), threw);

// ---------------------------------------------------------------- findings 4 and 15: the check
const row = (name, gz, extra = {}) => ({ case: name, eagerGzipBytes: gz, eagerGzipKB: +(gz / 1024).toFixed(1), lazyChunks: 0, ...extra });
const result = (edit) => {
  const doc = {
    tool: 'treeshake-probe', source: { mode: 'archive', sha256: 'a'.repeat(64) },
    caseInventory: { tiersSha256: 't'.repeat(64), total: 3 },
    cases: [row('SurfaceCard (common)', 301), row('primitives: Link (import *)', 20000), row('core: Drawer (import *)', 30000)],
    errors: [],
  };
  edit?.(doc);
  return doc;
};
const base = writeJson(p('base.json'), result());
expect('a result is within itself', runTool(T, ['--from', base, '--check', base]), 0, 'within baseline');
expect('301 -> 305 B (+1.3 %, both 0.3 KB) fails', runTool(T, ['--from', writeJson(p('grow.json'), result((d) => { d.cases[0] = row('SurfaceCard (common)', 305); })), '--check', base]), 1, 'SurfaceCard (common) | eager gzip bytes');
expect('30000 -> 31500 B (+5 %) fails', runTool(T, ['--from', writeJson(p('five.json'), result((d) => { d.cases[2] = row('core: Drawer (import *)', 31500); })), '--check', base]), 1, 'core: Drawer (import *) | eager gzip bytes');
expect('one more lazy chunk fails', runTool(T, ['--from', writeJson(p('lazy.json'), result((d) => { d.cases[1].lazyChunks = 1; })), '--check', base]), 1, 'lazy chunks');
expect('a case missing from the result fails (it was skipped before)', runTool(T, ['--from', writeJson(p('miss.json'), result((d) => { d.cases.pop(); })), '--check', base]), 1, 'case core: Drawer (import *)');
expect('a case missing from the baseline fails', runTool(T, ['--from', writeJson(p('new.json'), result((d) => { d.cases.push(row('core: Menu (import *)', 1)); })), '--check', base]), 1, 'case core: Menu (import *)');
expect('a different tier manifest fails', runTool(T, ['--from', writeJson(p('tiers.json'), result((d) => { d.caseInventory.tiersSha256 = 'u'.repeat(64); })), '--check', base]), 1, 'tier manifest');
const before = sha256File(base);
expect('--out equal to --check is refused (archive mode)', runTool(T, ['--archive', p('none.tgz'), '--out', base, '--check', base]), 2, 'name the same file');
expect('--json equal to --check is refused (repository mode)', runTool(T, [p('root'), p('o'), '--json', base, '--check', base]), 2, 'name the same file');
expectTrue('the baseline is untouched', sha256File(base) === before);
// PR review of the tools, finding 2 (fixed 2026-12-22): the archive is a file the run reads; --out (and --json) may not name it either.
writeFileSync(p('pkg.tgz'), 'stands for an archive: the guard runs before it is read');
linkSync(p('pkg.tgz'), p('pkg-link.tgz'));
const archiveBefore = sha256File(p('pkg.tgz'));
expect('--out equal to --archive is refused', runTool(T, ['--archive', p('pkg.tgz'), '--out', p('pkg.tgz')]), 2, 'name the same file');
expect('--json through a hard link to the archive is refused', runTool(T, ['--archive', p('pkg.tgz'), '--json', p('pkg-link.tgz')]), 2, 'name the same file');
expectTrue('the archive is untouched', sha256File(p('pkg.tgz')) === archiveBefore);
expect('an empty baseline is refused', runTool(T, ['--from', base, '--check', writeJson(p('empty.json'), { tool: 'treeshake-probe', cases: [] })]), 2, 'no cases');
expect('a baseline in rounded KB only (older tool) is refused', runTool(T, ['--from', base, '--check', writeJson(p('kb.json'), result((d) => { for (const c of d.cases) delete c.eagerGzipBytes; }))]), 2, 'no integer eagerGzipBytes');
expect('a baseline of another tool is refused', runTool(T, ['--from', base, '--check', writeJson(p('other.json'), result((d) => { d.tool = 'vite-probe'; }))]), 2, 'not of treeshake-probe');

// ---------------------------------------------------------------- finding 27: repository mode never deletes a foreign directory
const root = p('repo');
mkdirSync(path.join(root, 'dist'), { recursive: true });
writeFileSync(path.join(root, 'dist/index.js'), 'export const x = 1;\n');
writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: '@rankingcoach/vanguard', exports: { '.': './dist/index.js' } }));
const victim = p('victim');
mkdirSync(victim);
writeFileSync(path.join(victim, 'keep.txt'), 'precious');
expect('a non-empty directory without the marker is refused', runTool(T, [root, victim]), 2, 'was not made by this tool');
expectTrue('its content survives', existsSync(path.join(victim, 'keep.txt')));
expect('the repository itself is refused', runTool(T, [root, root]), 2, 'is the repository given');
expectTrue('the repository survives', existsSync(path.join(root, 'package.json')) && existsSync(path.join(root, 'dist/index.js')));
expect('an ancestor of the repository is refused', runTool(T, [root, dir]), 2, 'an ancestor of the repository given');
expect('a directory inside the repository is refused', runTool(T, [root, path.join(root, 'probe-out')]), 2, 'lies inside the repository given');
expect('the repository these tools live in is refused', runTool(T, [root, REPO]), 2, 'the repository these tools live in');
expect('a directory inside the tools repository is refused', runTool(T, [root, path.join(REPO, 'tmp-probe')]), 2, 'lies inside the repository these tools live in');
const fresh = p('fresh');
const r = runTool(T, [root, fresh]);
expectTrue('a new directory is accepted and marked (the fake package then fails its case list)', !/<outDir>/.test(r.out) && existsSync(path.join(fresh, '.treeshake-probe-out')), r.out.split('\n').slice(-3).join(' | '));
expectTrue('a marked directory is accepted again', !/<outDir>/.test(runTool(T, [root, fresh]).out));
finish('treeshake-probe');
