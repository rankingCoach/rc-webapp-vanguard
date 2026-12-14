// Import-cost probe: bundle a consumer entry that imports Vanguard exports through the package's public
// specifiers (so `exports` and resolver conditions apply) and report what really ships.
//
// Usage:
//   node agentic-plans/base-library/tools/treeshake-probe.mjs <vanguardRepoRoot> <outDir> [--json <file>] [--check <baseline.json>]
//
// Needs a built `dist/`. Bundler: esbuild (bundle, splitting, minify). CSS is not counted.
// "eager"  = the entry chunk and every chunk it reaches through static imports.
// "lazy"   = chunks reachable from the eager set only through a dynamic import().
// --check fails (exit 1) when a case is more than 1 % above the baseline in gzip bytes, or has more lazy chunks.
import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { mkdirSync, writeFileSync, readFileSync, rmSync, symlinkSync, existsSync } from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); return i === -1 ? undefined : argv[i + 1]; };
const [root, outRoot] = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')));
if (!root || !outRoot) { console.error('usage: treeshake-probe.mjs <vanguardRepoRoot> <outDir> [--json f] [--check f]'); process.exit(2); }
if (!existsSync(path.join(root, 'dist/index.js'))) { console.error('no dist/index.js: run `pnpm run build-lib` first'); process.exit(2); }

const PKG = '@rankingcoach/vanguard';
const cases = {
  'Text': [['Text', 'Text']],
  'Icon': [['Icon', 'Icon']],
  'Button': [['Button', 'Button']],
  'Input': [['Input', 'Input']],
  'CheckBox': [['CheckBox', 'CheckBox']],
  'Switch': [['Switch', 'Switch']],
  'Select': [['Select', 'Select']],
  'Tooltip': [['Tooltip', 'Tooltip']],
  'Modal': [['Modal', 'Modal']],
  'DataTable': [['DataTable', 'DataTable']],
  'DatePicker': [['DatePicker', 'DatePicker']],
  'form5 (Button+Input+Select+CheckBox+Switch)': [['Button', 'Button'], ['Input', 'Input'], ['Select', 'Select'], ['CheckBox', 'CheckBox'], ['Switch', 'Switch']],
  'SurfaceCard (common)': [['common/SurfaceCard', 'SurfaceCard']],
  'root barrel: {Button}': [['', 'Button']],
};
const external = ['react', 'react-dom', 'react/*', 'react-dom/*', 'imask', 'react-imask'];

// A consumer-like layout: <outRoot>/node_modules/@rankingcoach/vanguard -> the repository.
rmSync(outRoot, { recursive: true, force: true });
mkdirSync(path.join(outRoot, 'node_modules/@rankingcoach'), { recursive: true });
symlinkSync(path.resolve(root), path.join(outRoot, 'node_modules', PKG), 'dir');

const rows = [];
async function run(name, entrySrc) {
  const dir = path.join(outRoot, 'cases', name.replace(/[^a-z0-9]+/gi, '_'));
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
  const short = (f) => f.replace(/^.*node_modules\/(?!@rankingcoach\/vanguard)/, 'nm:').replace(/^.*\/dist\//, '');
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

for (const [name, imports] of Object.entries(cases)) {
  const src = imports.map(([sub, exported], i) => `import { ${exported} as X${i} } from ${JSON.stringify(sub ? `${PKG}/${sub}` : PKG)};`).join('\n')
    + `\nconsole.log(${imports.map((_, i) => `X${i}`).join(', ')});\n`;
  await run(name, src);
}
await run('root barrel: everything', `import * as V from ${JSON.stringify(PKG)};\nconsole.log(V);\n`);

console.table(rows.map(({ top, ...r }) => r));
const jsonOut = flag('--json');
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ measured: new Date().toISOString().slice(0, 10), cases: rows }, null, 2));

const baselineFile = flag('--check');
if (baselineFile) {
  const baseline = new Map(JSON.parse(readFileSync(baselineFile, 'utf8')).cases.map((c) => [c.case, c]));
  const worse = [];
  for (const r of rows) {
    const b = baseline.get(r.case); if (!b) continue;
    if (r.eagerGzipKB > b.eagerGzipKB * 1.01) worse.push(`${r.case}: eager gzip ${b.eagerGzipKB} -> ${r.eagerGzipKB} KB`);
    if (r.lazyChunks > b.lazyChunks) worse.push(`${r.case}: lazy chunks ${b.lazyChunks} -> ${r.lazyChunks}`);
  }
  if (worse.length) { console.error('\nABOVE BASELINE:\n' + worse.join('\n')); process.exit(1); }
  console.log('\nwithin baseline');
}
