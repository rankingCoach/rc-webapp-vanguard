// vite-probe/index.mjs self-test (review m0-part1 findings 4 and 15): `node _selftest/vite-probe.selftest.mjs`.
// No install, no build: the checks run on fixture results through --from; the path guard runs before the archive is read.
import { linkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, expectTrue, finish, runTool, scratch, sha256File, writeJson } from './lib.mjs';

const T = 'vite-probe/index.mjs';
const dir = scratch('vite-probe');
const p = (f) => path.join(dir, f);
const row = (name, gz, extra = {}) => ({ case: name, eagerGzipBytes: gz, eagerGzipKB: +(gz / 1024).toFixed(1), lazyChunks: 0, lazyRawBytes: 0, ...extra });
const result = (edit) => {
  const doc = {
    tool: 'vite-probe', source: { mode: 'archive', sha256: 'a'.repeat(64) },
    caseInventory: { tiersSha256: 't'.repeat(64), total: 3 },
    cases: [row('SurfaceCard (common)', 301), row('primitives: Link (import *)', 20000), row('core: Drawer (import *)', 30000)],
    errors: [],
  };
  edit?.(doc);
  return doc;
};
const base = writeJson(p('base.json'), result());

expect('a result is within itself', runTool(T, ['--from', base, '--check', base]), 0, 'within baseline');
// Finding 15: rounding to 0.1 KB hid growth; integer bytes are gated.
expect('301 -> 303 B (+0.7 %) is within', runTool(T, ['--from', writeJson(p('ok.json'), result((d) => { d.cases[0] = row('SurfaceCard (common)', 303); })), '--check', base]), 0);
expect('301 -> 305 B (+1.3 %, both 0.3 KB) fails', runTool(T, ['--from', writeJson(p('grow.json'), result((d) => { d.cases[0] = row('SurfaceCard (common)', 305); })), '--check', base]), 1, 'SurfaceCard (common) | eager gzip bytes');
expect('one more lazy chunk fails', runTool(T, ['--from', writeJson(p('lazy.json'), result((d) => { d.cases[1].lazyChunks = 1; })), '--check', base]), 1, 'lazy chunks');
// Finding 15: the full inventory is checked, a case missing on either side fails.
expect('a case missing from the result fails', runTool(T, ['--from', writeJson(p('miss.json'), result((d) => { d.cases.pop(); })), '--check', base]), 1, 'case core: Drawer (import *)');
expect('a case missing from the baseline fails', runTool(T, ['--from', writeJson(p('new.json'), result((d) => { d.cases.push(row('core: Menu (import *)', 1)); })), '--check', base]), 1, 'case core: Menu (import *)');
expect('a different tier manifest fails', runTool(T, ['--from', writeJson(p('tiers.json'), result((d) => { d.caseInventory.tiersSha256 = 'u'.repeat(64); })), '--check', base]), 1, 'tier manifest');

// Finding 4: --out naming the baseline is refused before anything is read, installed or written.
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

// Missing, empty, stale and failed evidence.
expect('an empty baseline is refused', runTool(T, ['--from', base, '--check', writeJson(p('empty.json'), { tool: 'vite-probe', cases: [] })]), 2, 'no cases');
expect('a baseline in rounded KB only (older tool) is refused', runTool(T, ['--from', base, '--check', writeJson(p('kb.json'), result((d) => { for (const c of d.cases) delete c.eagerGzipBytes; }))]), 2, 'no integer eagerGzipBytes');
expect('a baseline with a failed case is refused', runTool(T, ['--from', base, '--check', writeJson(p('err.json'), result((d) => { d.errors = [{ case: 'x', error: 'boom' }]; }))]), 2, 'failed to build');
expect('a baseline of another tool is refused', runTool(T, ['--from', base, '--check', writeJson(p('other.json'), result((d) => { d.tool = 'treeshake-probe'; }))]), 2, 'not of vite-probe');
finish('vite-probe');
