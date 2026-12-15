// Import-cost probe: bundle a consumer entry that imports Vanguard exports through the package's public
// specifiers (so `exports` and resolver conditions apply) and report what really ships.
//
// Usage:
//   node agentic-plans/base-library/tools/treeshake-probe.mjs <vanguardRepoRoot> <outDir> [--json <file>] [--check <baseline.json>]
//   node agentic-plans/base-library/tools/treeshake-probe.mjs --archive <package.tgz> --out <result.json>
//        [--check <baseline.json>] [--work <scratch dir>]
//   node agentic-plans/base-library/tools/treeshake-probe.mjs --from <result.json> --check <baseline.json>
//
// Repository mode needs a built `dist/` and links the repository as the package. <outDir> is deleted and recreated:
// it must not exist, be empty, or carry the marker file this tool writes (.treeshake-probe-out); it may not be the
// repository, contain it, or lie inside it (review m0-part1 finding 27). Archive mode installs the archive into an
// empty project in <work>/consumer (with react, react-dom and react-is, see probe-cases.mjs) and bundles against that
// install: HEAVY, run it through tools/with-heavy-lock.sh. An existing install of the same archive in the same --work
// is reused. --from checks an existing result against a baseline without measuring.
// Cases: probe-cases.mjs (shared with vite-probe/): the fixed groups plus one case per primitives/core folder with a
// public subpath. Bundler: esbuild (bundle, splitting, minify). CSS is not counted.
// "eager"  = the entry chunk and every chunk it reaches through static imports.
// "lazy"   = chunks reachable from the eager set only through a dynamic import().
// --check fails (exit 1) when a case is more than 1 % above the baseline in eager gzip bytes (integers, not rounded
// KB), has more lazy chunks, or exists on one side only. A baseline of another tool, an empty one, one with failed
// cases, or an --out naming the baseline: exit 2. A case that fails to build: the result is written with `errors`
// and the exit status is 1.
import { build, version as esbuildVersion } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { mkdirSync, writeFileSync, readFileSync, rmSync, symlinkSync, existsSync, readdirSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PKG, buildCases, caseDirName, caseMetrics, consumerSteps, external, probeResultProblems } from './probe-cases.mjs';
import {
  archiveInfo, checkRecord, compareMetrics, guardPaths, installArchive, inventoryRows, parseArgs, readEvidence, readTarGz,
  refuse, reportCheck, selfFingerprint, workDir,
} from './lib/tool-common.mjs';

const TOOL = 'treeshake-probe';
const OUT_MARKER = '.treeshake-probe-out';
const TOOLS_REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const USAGE = 'usage: treeshake-probe.mjs <vanguardRepoRoot> <outDir> [--json f] [--check f]\n'
  + '       treeshake-probe.mjs --archive <package.tgz> --out <result.json> [--check f] [--work dir]\n'
  + '       treeshake-probe.mjs --from <result.json> --check <baseline.json>';
let opts;
try { opts = parseArgs(process.argv.slice(2), ['--archive', '--out', '--json', '--check', '--work', '--from']); } catch (e) { console.error(e.message); console.error(USAGE); process.exit(2); }
if (opts.help) { console.log(USAGE); process.exit(0); }
if (opts.out && opts.json) { console.error('--out and --json are the same option; give one'); process.exit(2); }
opts.out ??= opts.json;

// Evidence first: nothing is measured or written before the baseline is read and the paths are known to differ.
guardPaths(opts);
const baseline = opts.check ? readEvidence(opts.check, TOOL, 'baseline', probeResultProblems) : null;

function check(rows, caseInventory) {
  const base = baseline.doc;
  const worse = inventoryRows(base.cases.map((c) => c.case), rows.map((c) => c.case), 'case');
  if (base.caseInventory && caseInventory && base.caseInventory.tiersSha256 !== caseInventory.tiersSha256) {
    worse.push({ metric: 'tier manifest', baseline: base.caseInventory.tiersSha256.slice(0, 12), current: caseInventory.tiersSha256.slice(0, 12), change: 'different src/tiers.json', tolerance: 'same' });
  }
  worse.push(...compareMetrics(caseMetrics(base.cases, 'eagerGzipBytes'), caseMetrics(rows, 'eagerGzipBytes'), (k) => (k.endsWith('gzip bytes') ? { pct: 1 } : { abs: 0 })));
  return worse;
}

if (opts.from) {
  const cur = readEvidence(opts.from, TOOL, 'result (--from)', probeResultProblems);
  console.log(`checking ${cur.file} (sha256 ${cur.sha256.slice(0, 12)}, ${cur.doc.cases.length} cases) against ${baseline.file} (${baseline.doc.cases.length} cases)`);
  reportCheck(check(cur.doc.cases, cur.doc.caseInventory), opts.check);
  process.exit(0);
}

/** Repository mode: the output directory is deleted and recreated, so it must be this tool's own and away from repos. */
function guardRepositoryOut(outDir, root) {
  const real = (p) => { try { return realpathSync(p); } catch { return path.resolve(p); } };
  // The real path of the deepest existing ancestor plus the rest, so a symlinked parent cannot hide an overlap.
  const resolveDeep = (p) => {
    let dir = path.resolve(p); const tail = [];
    while (!existsSync(dir) && path.dirname(dir) !== dir) { tail.unshift(path.basename(dir)); dir = path.dirname(dir); }
    return path.join(real(dir), ...tail);
  };
  const out = resolveDeep(outDir);
  const inside = (a, b) => a === b || a.startsWith(b.endsWith(path.sep) ? b : b + path.sep);
  for (const [what, repo] of [['the repository given', real(root)], ['the repository these tools live in', real(TOOLS_REPO)]]) {
    if (inside(repo, out)) refuse(`<outDir> ${outDir} is ${out === repo ? '' : 'an ancestor of '}${what} (${repo}); it would be deleted`);
    if (inside(out, repo)) refuse(`<outDir> ${outDir} lies inside ${what} (${repo}); pick a scratch directory outside it`);
  }
  if (existsSync(out)) {
    if (!statSync(out).isDirectory()) refuse(`<outDir> ${outDir} exists and is not a directory`);
    const content = readdirSync(out);
    if (content.length && !content.includes(OUT_MARKER)) refuse(`<outDir> ${outDir} is not empty and was not made by this tool (no ${OUT_MARKER}); it is not deleted`);
  }
  return out;
}

let outRoot, pkgRoot, source, pkgJson;
if (opts.archive) {
  if (!opts.out) { console.error('--archive needs --out'); console.error(USAGE); process.exit(2); }
  pkgJson = JSON.parse(readTarGz(opts.archive).find((e) => e.path === 'package.json').data.toString('utf8'));
  const work = workDir(TOOL, opts.work);
  const { dir } = installArchive(work, opts.archive, consumerSteps(pkgJson));
  pkgRoot = path.join(dir, 'node_modules', PKG);
  outRoot = path.join(dir, 'probe-esbuild');
  rmSync(outRoot, { recursive: true, force: true });
  mkdirSync(outRoot, { recursive: true });
  source = { mode: 'archive', ...archiveInfo(opts.archive), install: dir };
} else {
  const [root, out] = opts._;
  if (!root || !out) { console.error(USAGE); process.exit(2); }
  if (!existsSync(path.join(root, 'dist/index.js'))) { console.error('no dist/index.js: run `pnpm run build-lib` first'); process.exit(2); }
  outRoot = guardRepositoryOut(out, root);
  pkgRoot = path.resolve(root);
  pkgJson = JSON.parse(readFileSync(path.join(pkgRoot, 'package.json'), 'utf8'));
  // A consumer-like layout: <outRoot>/node_modules/@rankingcoach/vanguard -> the repository.
  rmSync(outRoot, { recursive: true, force: true });
  mkdirSync(path.join(outRoot, 'node_modules/@rankingcoach'), { recursive: true });
  writeFileSync(path.join(outRoot, OUT_MARKER), `made by treeshake-probe.mjs; deleted and recreated on every run\n`);
  symlinkSync(pkgRoot, path.join(outRoot, 'node_modules', PKG), 'dir');
  source = { mode: 'repository', root: pkgRoot };
}

let cases, caseInventory;
try { ({ cases, inventory: caseInventory } = buildCases(pkgJson)); } catch (e) { refuse(`cannot build the case list: ${e.message}`); }

// Module names relative to the package root (dist/...), other packages as nm:<path>.
const short = (f) => {
  const abs = path.resolve(f);
  const m = abs.match(/node_modules\/@rankingcoach\/vanguard\/(.*)$/);
  if (m) return m[1];
  if (abs.startsWith(pkgRoot + path.sep)) return path.relative(pkgRoot, abs);
  return abs.replace(/^.*node_modules\//, 'nm:');
};

const rows = [];
const errors = [];
async function run(name, entrySrc) {
  const dir = path.join(outRoot, 'cases', caseDirName(name));
  mkdirSync(dir, { recursive: true });
  const entry = path.join(dir, 'entry.mjs');
  writeFileSync(entry, entrySrc);
  const result = await build({
    entryPoints: [entry], bundle: true, format: 'esm', splitting: true, minify: true, metafile: true,
    outdir: path.join(dir, 'out'), external, logLevel: 'silent', loader: { '.css': 'empty' },
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  const outs = result.metafile.outputs;
  const entryOut = Object.keys(outs).find((k) => outs[k].entryPoint && outs[k].entryPoint.endsWith('entry.mjs'));
  const walk = (starts, kinds) => {
    const seen = new Set(); const stack = [...starts];
    while (stack.length) {
      const k = stack.pop(); if (seen.has(k) || !outs[k]) continue; seen.add(k);
      for (const i of outs[k].imports) if (!i.external && kinds.includes(i.kind)) stack.push(i.path);
    }
    return seen;
  };
  const eager = walk([entryOut], ['import-statement']);
  const all = walk([entryOut], ['import-statement', 'dynamic-import']);
  const lazy = [...all].filter((k) => !eager.has(k) && k.endsWith('.js'));
  let raw = 0, gz = 0; const weight = {};
  for (const k of eager) {
    const bytes = readFileSync(k); raw += bytes.length; gz += gzipSync(bytes, { level: 9 }).length;
    for (const [input, v] of Object.entries(outs[k].inputs)) weight[input] = (weight[input] || 0) + v.bytesInOutput;
  }
  const lazyRaw = lazy.reduce((s, k) => s + outs[k].bytes, 0);
  rows.push({
    case: name,
    eagerModules: Object.keys(weight).length,
    eagerRawBytes: raw,
    eagerGzipBytes: gz,
    eagerRawKB: +(raw / 1024).toFixed(1),
    eagerGzipKB: +(gz / 1024).toFixed(1),
    lazyChunks: lazy.length,
    lazyRawBytes: lazyRaw,
    lazyRawKB: +(lazyRaw / 1024).toFixed(0),
    top: Object.entries(weight).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([f, b]) => `${(b / 1024).toFixed(1)}KB ${short(f)}`),
  });
}

const t0 = Date.now();
for (const c of cases) {
  try { await run(c.name, c.source); } catch (e) {
    errors.push({ case: c.name, error: String(e.message ?? e).slice(0, 2000) });
    console.error(`case failed: ${c.name}: ${String(e.message ?? e).split('\n')[0]}`);
  }
}
const durationS = Math.round((Date.now() - t0) / 1000);

console.table(rows.map(({ top, eagerRawBytes, lazyRawBytes, ...r }) => r));
console.log(`${rows.length} of ${cases.length} cases measured in ${durationS} s (${caseInventory.fixed} fixed, ${caseInventory.tier} tier cases; ${caseInventory.withoutSubpath.length} tier folders without a public subpath)`);
const worse = baseline && !errors.length ? check(rows, caseInventory) : null;
const doc = {
  tool: TOOL,
  measured: new Date().toISOString(),
  source,
  bundler: `esbuild ${esbuildVersion}: bundle, splitting, minify; public package specifiers; externals ${external.filter((e) => !e.includes('*')).join(', ')}`,
  toolFingerprint: selfFingerprint(import.meta.url),
  node: process.version,
  durationS,
  caseInventory,
  cases: rows,
  errors,
  ...(worse ? { check: checkRecord(baseline, worse) } : {}),
};
if (opts.out) {
  mkdirSync(path.dirname(path.resolve(opts.out)), { recursive: true });
  writeFileSync(opts.out, JSON.stringify(doc, null, 2) + '\n');
}
if (errors.length) {
  console.error(`\nMEASUREMENT INCOMPLETE: ${errors.length} case(s) failed to build:`);
  for (const e of errors) console.error(`  ${e.case}: ${e.error.split('\n')[0]}`);
  process.exit(1);
}
if (worse) reportCheck(worse, opts.check);
