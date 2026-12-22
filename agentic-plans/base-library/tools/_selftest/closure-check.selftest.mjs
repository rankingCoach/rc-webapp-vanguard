#!/usr/bin/env node
// Self-test of closure-check.mjs: every false green of review m0-part1 finding 5 (and the closure-check half of
// finding 4) must now be reported. No build, no network: a fixture checkout and a hand-written module graph in a
// temporary directory. Exit 0 only when every case behaves; otherwise prints each failed case and exits 1.
//
//   node agentic-plans/base-library/tools/_selftest/closure-check.selftest.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import { linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { M0_NO_ENTRY, checkClosures, compareWithBaseline, externalPackageOf } from '../closure-check.mjs';

const TOOL = path.join(path.dirname(fileURLToPath(import.meta.url)), '../closure-check.mjs');
const root = mkdtempSync(path.join(os.tmpdir(), 'vg-closure-selftest-'));
const write = (rel, content) => {
  const file = path.join(root, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
};

const failures = [];
let passed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? `: ${detail}` : ''}`);
};

// ── fixture checkout: three exported core folders, the three M0 exceptions, one infrastructure folder ─────────────
const exported = ['core/Btn', 'core/Sel', 'core/Txt'];
for (const dir of exported) write(`src/${dir}/${path.basename(dir)}.tsx`, `export const ${path.basename(dir)} = 1;\n`);
for (const dir of Object.keys(M0_NO_ENTRY)) write(`src/${dir}/${path.basename(dir)}.tsx`, 'export const x = 1;\n');
write('src/core/Infra/Infra.tsx', 'export const Infra = 1;\n');
write('src/index.ts', exported.map((dir) => `export * from './${dir}/${path.basename(dir)}';`).join('\n'));
for (const file of ['services/a.service.ts', 'services/b.service.ts', 'services/c.service.ts']) write(`src/${file}`, 'export {};\n');
// the two plan readers closure-check imports from the checkout
const plan = exported.map((dir) => ({
  dir,
  name: path.basename(dir),
  statements: [{ typeOnly: false, body: path.basename(dir), mod: `./${dir}/${path.basename(dir)}` }],
}));
// (the plan is read from a JSON file on each call: an ES module is evaluated once per process)
write(
  'codemods/lib/subpath-plan.mjs',
  "import { readFileSync } from 'node:fs';\nexport const subpathPlan = (root) => JSON.parse(readFileSync(`${root}/plan.json`, 'utf8'));\n",
);
write('plan.json', JSON.stringify(plan));
write('scripts/common-subpaths.mjs', 'export const commonSubpathPlan = () => [];\n');

const tiers = {
  version: 1,
  folders: {
    'core/Btn': { tier: 'primitives' },
    'core/Sel': { tier: 'core' },
    'core/Txt': { tier: 'primitives' },
    'core/Infra': { tier: 'core', infrastructure: true },
    'core/AutocompleteWithAnchor': { tier: 'core' },
    'core/DateRange': { tier: 'primitives' },
    'core/ListItem': { tier: 'core' },
  },
  shared: {},
};
const abs = (rel) => `${root}/${rel}`;
const baseGraph = () => ({
  'index.js': { modules: { [abs('src/index.ts')]: 0 }, imports: ['index-Btn.js', 'index-Sel.js', 'index-Txt.js'], dynamicImports: [], isEntry: true },
  'index-Btn.js': { modules: { [abs('src/core/Btn/Btn.tsx')]: 1 }, imports: ['react', 'index-svc.js'], dynamicImports: [], isEntry: false },
  'index-svc.js': { modules: { [abs('src/services/a.service.ts')]: 1 }, imports: [], dynamicImports: [], isEntry: false },
  'index-Sel.js': { modules: { [abs('src/core/Sel/Sel.tsx')]: 1 }, imports: ['react/jsx-runtime'], dynamicImports: ['index-lazy.js'], isEntry: false },
  'index-lazy.js': {
    modules: { [abs('node_modules/.pnpm/rxjs@7.8.1/node_modules/rxjs/dist/esm5/index.js')]: 1 },
    imports: [],
    dynamicImports: [],
    isEntry: false,
  },
  'index-Txt.js': { modules: { [abs('src/core/Txt/Txt.tsx')]: 1 }, imports: [], dynamicImports: [], isEntry: false },
});
const run = async (graph, manifest = tiers) => checkClosures({ graph, manifest, root });

const tmpFile = (name, data) => {
  const file = path.join(root, name);
  writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data));
  return file;
};
const cli = (args) => spawnSync(process.execPath, [TOOL, '--root', root, ...args], { encoding: 'utf8' });

try {
  // the clean fixture: no problem, the M0 exceptions named, denied modules recorded by identity per mode
  const clean = await run(baseGraph());
  check('clean fixture has no inventory problem', clean.problems.length === 0, JSON.stringify(clean.problems));
  const row = (result, entry) => result.rows.find((r) => r.entry === entry);
  check('the three M0 exceptions are rows with status "no entry" and a reason', Object.keys(M0_NO_ENTRY).every((e) => row(clean, e)?.status === 'no entry' && row(clean, e)?.exception));
  check('infrastructure is not measured', !row(clean, 'core/Infra'));
  check('identity of a bundled package file is version-free', clean.sets[row(clean, 'core/Sel').lazy.rxjs?.set]?.[0] === 'rxjs/dist/esm5/index.js');
  check('a baseline compared with itself is within', compareWithBaseline(clean, clean).worse.length === 0);

  // finding 5a: an entry's row disappears from the result
  {
    const current = { ...clean, rows: clean.rows.filter((r) => r.entry !== 'core/Sel') };
    const { worse } = compareWithBaseline(clean, current);
    check('5a: a baseline entry missing from the result is worse', worse.some((w) => w.entry === 'core/Sel' && /missing/.test(w.hit)), JSON.stringify(worse));
  }
  // finding 5b: an entry becomes "no entry" (export removed from src/index.ts)
  {
    write('plan.json', JSON.stringify(plan.filter((p) => p.dir !== 'core/Btn')));
    const current = await run(baseGraph());
    write('plan.json', JSON.stringify(plan));
    check('5b: a folder that lost its entry is an inventory problem', current.problems.some((p) => p.includes('no entry: core/Btn')), JSON.stringify(current.problems));
    const { worse } = compareWithBaseline(clean, current);
    check('5b: an entry that became "no entry" is worse', worse.some((w) => w.entry === 'core/Btn' && /no longer measured/.test(w.hit)), JSON.stringify(worse));
  }
  // finding 5c: one forbidden service becomes several (same pattern, more modules)
  {
    const graph = baseGraph();
    graph['index-svc.js'].modules[abs('src/services/b.service.ts')] = 1;
    graph['index-svc.js'].modules[abs('src/services/c.service.ts')] = 1;
    const current = await run(graph);
    const { worse } = compareWithBaseline(clean, current);
    const hits = worse.filter((w) => w.entry === 'core/Btn').map((w) => w.hit);
    check('5c: more modules of an already-hit pattern are worse, by identity', hits.includes('eager src/services/b.service.ts') && hits.includes('eager src/services/c.service.ts'), JSON.stringify(worse));
  }
  // finding 5d: a lazy module that becomes eager
  {
    const graph = baseGraph();
    graph['index-Sel.js'].imports.push('index-lazy.js');
    graph['index-Sel.js'].dynamicImports = [];
    const { worse } = compareWithBaseline(clean, await run(graph));
    check('5d: a denied module moving from lazy to eager is worse', worse.some((w) => w.entry === 'core/Sel' && w.hit === 'eager rxjs/dist/esm5/index.js'), JSON.stringify(worse));
    // and the improvement (eager → lazy) is not
    const { worse: back } = compareWithBaseline(await run(graph), clean);
    check('5d: eager → lazy is not worse', back.length === 0, JSON.stringify(back));
  }
  // finding 5e: an edge to a chunk the graph does not contain
  {
    const graph = baseGraph();
    graph['index-Txt.js'].imports.push('index-Gone.js');
    const current = await run(graph);
    check('5e: an edge to a missing chunk is an inventory problem', current.problems.some((p) => p.includes('index-Gone.js')), JSON.stringify(current.problems));
  }
  // finding 5f: an externalised forbidden package
  {
    const graph = baseGraph();
    graph['index-Txt.js'].imports.push('rxjs/operators');
    graph['index-Txt.js'].dynamicImports.push('libphonenumber-js');
    const current = await run(graph);
    check('5f: an external package is classified, not a problem', current.problems.length === 0, JSON.stringify(current.problems));
    const { worse } = compareWithBaseline(clean, current);
    const hits = worse.filter((w) => w.entry === 'core/Txt').map((w) => w.hit);
    check('5f: an external denied package is a hit (eager and lazy)', hits.includes('eager rxjs/operators (external)') && hits.includes('lazy libphonenumber-js (external)'), JSON.stringify(worse));
    check('externalPackageOf: bare specifiers only', externalPackageOf('@react-spring/web') === '@react-spring/web' && externalPackageOf('react/jsx-runtime') === 'react' && externalPackageOf('index-x.js') === null && externalPackageOf('./a') === null);
  }
  // finding 5g: a fourth folder without an entry is not absorbed by the exception list
  {
    write('src/core/Hidden/Hidden.tsx', 'export const Hidden = 1;\n');
    const current = await run(baseGraph(), { ...tiers, folders: { ...tiers.folders, 'core/Hidden': { tier: 'core' } } });
    rmSync(path.join(root, 'src/core/Hidden'), { recursive: true });
    check('5g: "no entry" outside the M0 exception list is a problem', current.problems.some((p) => p.includes('no entry: core/Hidden')), JSON.stringify(current.problems));
  }
  // finding 5h: a thinned tier manifest (a folder dropped) cannot hide an entry
  {
    const thin = structuredClone(tiers);
    delete thin.folders['core/Sel'];
    const current = await run(baseGraph(), thin);
    check('5h: a tiered folder missing from the manifest is a problem', current.problems.some((p) => p.includes('no entry for core/Sel')), JSON.stringify(current.problems));
    const { worse } = compareWithBaseline(clean, current);
    check('5h: and its baseline row is reported missing', worse.some((w) => w.entry === 'core/Sel'), JSON.stringify(worse));
  }
  // an entry module that is not in the graph
  {
    const graph = baseGraph();
    delete graph['index-Txt.js'];
    graph['index.js'].imports = graph['index.js'].imports.filter((c) => c !== 'index-Txt.js');
    const current = await run(graph);
    check('an entry whose modules are not in the graph is a problem', current.problems.some((p) => p.startsWith('core/Txt: entry modules not in the graph')), JSON.stringify(current.problems));
  }
  // the old baseline shape cannot be compared
  {
    let threw = false;
    try {
      compareWithBaseline({ rows: clean.rows.map((r) => ({ ...r, eager: {}, lazy: {} })) }, clean);
    } catch {
      threw = true;
    }
    check('a baseline without module sets is refused', threw);
  }

  // ── CLI: finding 4 (write before read, same file, --check-against-ref) ─────────────────────────────────────────
  const graphFile = tmpFile('graph.json', baseGraph());
  const tiersFile = tmpFile('tiers.json', tiers);
  const base = ['--graph', graphFile, '--tiers', tiersFile];
  {
    const r = cli([...base, '--out', path.join(root, 'clean.json')]);
    check('CLI: the clean fixture exits 0', r.status === 0, r.stderr);
  }
  const cleanDoc = JSON.parse(readFileSync(path.join(root, 'clean.json'), 'utf8'));
  {
    // a baseline thinned by hand (one denied module less), then --out and --check on the same file
    const thinned = structuredClone(cleanDoc);
    delete thinned.rows.find((r) => r.entry === 'core/Btn').eager['services/*.service'];
    const same = tmpFile('same.json', `${JSON.stringify(thinned)}\n`);
    const before = readFileSync(same, 'utf8');
    const r = cli([...base, '--out', same, '--check', same]);
    check('4: --out and --check on the same file is refused (exit 2)', r.status === 2, `status ${r.status}`);
    check('4: and the baseline is left as it was', readFileSync(same, 'utf8') === before);
    const r2 = cli([...base, '--out', path.join(root, 'other.json'), '--check', same]);
    check('4: --check against the thinned baseline fails', r2.status === 1, `status ${r2.status}`);
    // PR review of the tools, finding 3 (fixed 2026-12-22): a hard link to the baseline has another real path, so a
    // comparison of real paths let the failed check write its result into the baseline
    const alias = path.join(root, 'same-hard-link.json');
    linkSync(same, alias);
    const r3 = cli([...base, '--out', alias, '--check', same]);
    check('--out as a hard link to the --check file is refused (exit 2)', r3.status === 2, `status ${r3.status}`);
    check('and the baseline behind the hard link is left as it was', readFileSync(same, 'utf8') === before);
    const r4 = cli([...base, '--out', path.join(root, 'other.json'), '--check', same]);
    check('and the check against it still fails', r4.status === 1, `status ${r4.status}`);
  }
  {
    // --check-against-ref: the committed baseline lacks a hit that the working-tree copy has absorbed
    const repo = path.join(root, 'baseline-repo');
    mkdirSync(repo);
    const git = (...args) =>
      execFileSync('git', ['-c', 'user.name=fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', ...args], { cwd: repo, stdio: 'pipe' });
    git('init', '-q');
    const file = path.join(repo, 'closure.json');
    const accepted = structuredClone(cleanDoc);
    delete accepted.rows.find((r) => r.entry === 'core/Btn').eager['services/*.service'];
    writeFileSync(file, JSON.stringify(accepted));
    git('add', 'closure.json');
    git('commit', '-qm', 'accepted');
    writeFileSync(file, JSON.stringify(cleanDoc));
    const wt = cli([...base, '--check', file]);
    check('4: the absorbed working-tree baseline alone passes', wt.status === 0, wt.stderr);
    const r = cli([...base, '--check', file, '--check-against-ref', 'HEAD']);
    check('4: --check-against-ref fails on the hit the working tree absorbed', r.status === 1, `status ${r.status} ${r.stderr}`);
    const missing = cli([...base, '--check', file, '--check-against-ref', 'HEAD~5']);
    check('4: an unreadable ref fails', missing.status === 1, `status ${missing.status}`);
    const noCheck = cli([...base, '--check-against-ref', 'HEAD']);
    check('4: --check-against-ref without --check is a usage error', noCheck.status === 2, `status ${noCheck.status}`);
  }
} catch (error) {
  failures.push(`crashed: ${error.stack}`);
} finally {
  rmSync(root, { recursive: true, force: true });
}

for (const failure of failures) console.error(`FAIL ${failure}`);
console.log(`closure-check self-test: ${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
