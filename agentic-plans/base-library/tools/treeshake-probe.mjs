// Import-cost probe: bundle a consumer entry that imports Vanguard exports through the package's public
// specifiers (so `exports` and resolver conditions apply) and report what really ships.
//
// Usage:
//   node agentic-plans/base-library/tools/treeshake-probe.mjs <vanguardRepoRoot> <outDir> [--json <file>] [--check <baseline.json>]
//   node agentic-plans/base-library/tools/treeshake-probe.mjs --archive <package.tgz> --out <result.json>
//        [--check <baseline.json>] [--work <scratch dir>]
//
// Repository mode needs a built `dist/` and links the repository as the package. Archive mode installs the archive
// into an empty project in <work>/consumer (with react, react-dom and react-is, see probe-cases.mjs) and bundles
// against that install: HEAVY, run it through tools/with-heavy-lock.sh. An existing install of the same archive in
// the same --work is reused.
// Cases: probe-cases.mjs (shared with vite-probe/). Bundler: esbuild (bundle, splitting, minify). CSS is not counted.
// "eager"  = the entry chunk and every chunk it reaches through static imports.
// "lazy"   = chunks reachable from the eager set only through a dynamic import().
// --check fails (exit 1) when a case is more than 1 % above the baseline in gzip bytes, or has more lazy chunks.
import { build, version as esbuildVersion } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { mkdirSync, writeFileSync, readFileSync, rmSync, symlinkSync, existsSync } from 'node:fs';
import path from 'node:path';
import { PKG, cases, caseDirName, consumerSteps, external } from './probe-cases.mjs';
import { archiveInfo, compareMetrics, installArchive, parseArgs, readTarGz, reportCheck, workDir } from './lib/tool-common.mjs';

const USAGE = 'usage: treeshake-probe.mjs <vanguardRepoRoot> <outDir> [--json f] [--check f]\n'
  + '       treeshake-probe.mjs --archive <package.tgz> --out <result.json> [--check f] [--work dir]';
let opts;
try { opts = parseArgs(process.argv.slice(2), ['--archive', '--out', '--json', '--check', '--work']); } catch (e) { console.error(e.message); console.error(USAGE); process.exit(2); }
if (opts.help) { console.log(USAGE); process.exit(0); }

let outRoot, pkgRoot, source;
if (opts.archive) {
  if (!opts.out && !opts.json) { console.error('--archive needs --out'); console.error(USAGE); process.exit(2); }
  const pkgJson = JSON.parse(readTarGz(opts.archive).find((e) => e.path === 'package.json').data.toString('utf8'));
  const work = workDir('treeshake-probe', opts.work);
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
  // A consumer-like layout: <outRoot>/node_modules/@rankingcoach/vanguard -> the repository.
  outRoot = out;
  pkgRoot = path.resolve(root);
  rmSync(outRoot, { recursive: true, force: true });
  mkdirSync(path.join(outRoot, 'node_modules/@rankingcoach'), { recursive: true });
  symlinkSync(pkgRoot, path.join(outRoot, 'node_modules', PKG), 'dir');
  source = { mode: 'repository', root: pkgRoot };
}

// Module names relative to the package root (dist/...), other packages as nm:<path>.
const short = (f) => {
  const abs = path.resolve(f);
  const m = abs.match(/node_modules\/@rankingcoach\/vanguard\/(.*)$/);
  if (m) return m[1];
  if (abs.startsWith(pkgRoot + path.sep)) return path.relative(pkgRoot, abs);
  return abs.replace(/^.*node_modules\//, 'nm:');
};

const rows = [];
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
  rows.push({
    case: name,
    eagerModules: Object.keys(weight).length,
    eagerRawKB: +(raw / 1024).toFixed(1),
    eagerGzipKB: +(gz / 1024).toFixed(1),
    lazyChunks: lazy.length,
    lazyRawKB: +(lazy.reduce((s, k) => s + outs[k].bytes, 0) / 1024).toFixed(0),
    top: Object.entries(weight).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([f, b]) => `${(b / 1024).toFixed(1)}KB ${short(f)}`),
  });
}

for (const c of cases) await run(c.name, c.source);

console.table(rows.map(({ top, ...r }) => r));
const jsonOut = opts.out || opts.json;
if (jsonOut) {
  writeFileSync(jsonOut, JSON.stringify({
    tool: 'treeshake-probe',
    measured: new Date().toISOString().slice(0, 10),
    source,
    bundler: `esbuild ${esbuildVersion}: bundle, splitting, minify; public package specifiers; externals ${external.filter((e) => !e.includes('*')).join(', ')}`,
    cases: rows,
  }, null, 2) + '\n');
}

const baselineFile = opts.check;
if (baselineFile) {
  const flat = (cs) => {
    const m = new Map();
    for (const c of cs) { m.set(`${c.case} | eager gzip KB`, c.eagerGzipKB); m.set(`${c.case} | lazy chunks`, c.lazyChunks); }
    return m;
  };
  const baseline = JSON.parse(readFileSync(baselineFile, 'utf8')).cases;
  // Same rule as before: only cases present on both sides are compared.
  const current = flat(rows.filter((r) => baseline.some((b) => b.case === r.case)));
  const base = flat(baseline.filter((b) => rows.some((r) => r.case === b.case)));
  reportCheck(compareMetrics(base, current, (k) => (k.endsWith('gzip KB') ? { pct: 1 } : { abs: 0 })), baselineFile);
}
