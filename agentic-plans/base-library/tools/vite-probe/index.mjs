// Import cost with Vite (plan 02 §1, §2): the cases of treeshake-probe (probe-cases.mjs), built for production
// with Vite 7 from an installed archive, the way rc-webapp builds (Rollup, esbuild minify, target es2020, ESM).
const USAGE = `
Usage:
  node agentic-plans/base-library/tools/vite-probe/index.mjs --archive <package.tgz> --out <result.json>
       [--check <baseline.json>] [--work <scratch dir>] [--vite <version>]

HEAVY (installs into a scratch project, then runs one Vite production build per case): run it through
tools/with-heavy-lock.sh. An existing install of the same archive and recipe in the same --work is reused.

Install: an empty project in <work>/consumer with react, react-dom, react-is (see probe-cases.mjs), vite
(default ${'7.3.8'}, the version rc-webapp's html/react/package.json pins) and the archive, all with
\`npm install --ignore-scripts\`. Each case is an entry module importing through the public specifiers, built
with Vite's JS API: configFile false, mode production, build.minify esbuild, build.target es2020, sourcemap off,
rollup output format es, modulePreload left at Vite's default; externals as treeshake-probe.

Per case:
  eager      the entry chunk and every chunk it reaches through static imports (eagerModules = modules with
             rendered code in those chunks), raw and gzip (Node zlib level 9, per chunk, as treeshake-probe)
  lazy       chunks reachable from the eager set only through import(); their count and raw bytes
  css        CSS assets the eager chunks import (Vite's importedCss), raw bytes

--check fails (exit 1) when a case's eager gzip bytes or lazy raw bytes are more than 1 % above the baseline,
or it has more lazy chunks than the baseline, or a baseline case is missing.
`;
import { gzipSync } from 'node:zlib';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PKG, cases, caseDirName, consumerSteps, external } from '../probe-cases.mjs';
import { archiveInfo, compareMetrics, installArchive, kb, parseArgs, readTarGz, reportCheck, usageExit, workDir, writeJson } from '../lib/tool-common.mjs';

let opts;
try { opts = parseArgs(process.argv.slice(2), ['--archive', '--out', '--check', '--work', '--vite']); } catch (e) { usageExit(USAGE, e.message); }
if (opts.help) usageExit(USAGE);
if (!opts.archive || !opts.out) usageExit(USAGE, '--archive and --out are required');
const VITE_VERSION = opts.vite || '7.3.8';

const pkgJson = JSON.parse(readTarGz(opts.archive).find((e) => e.path === 'package.json').data.toString('utf8'));
const work = workDir('vite-probe', opts.work);
const steps = [...consumerSteps(pkgJson), { name: 'bundler', specs: [`vite@${VITE_VERSION}`] }];
const { dir: consumer, fresh } = installArchive(work, opts.archive, steps);
console.log(`${fresh ? 'installed' : 'reusing install'}: ${consumer}`);

const vitePkgDir = path.join(consumer, 'node_modules/vite');
const vitePkg = JSON.parse(readFileSync(path.join(vitePkgDir, 'package.json'), 'utf8'));
const viteExport = vitePkg.exports['.'];
const viteEntry = path.join(vitePkgDir, typeof viteExport === 'string' ? viteExport : (viteExport.import?.default || viteExport.import || viteExport.default));
const vite = await import(pathToFileURL(viteEntry).href);

const isExternal = (id) => external.some((e) => (e.endsWith('/*') ? id.startsWith(e.slice(0, -1)) : id === e));
const pkgRoot = path.join(consumer, 'node_modules', PKG);
const short = (id) => {
  const clean = id.replace(/^\0/, '').replace(/\?.*$/, '');
  if (clean.startsWith(pkgRoot + path.sep)) return path.relative(pkgRoot, clean);
  if (clean.includes('node_modules/')) return clean.replace(/^.*node_modules\//, 'nm:');
  return path.basename(clean);
};

const probeRoot = path.join(consumer, 'probe-vite');
rmSync(probeRoot, { recursive: true, force: true });
const rows = [];
for (const c of cases) {
  const dir = path.join(probeRoot, 'cases', caseDirName(c.name));
  mkdirSync(dir, { recursive: true });
  const entry = path.join(dir, 'entry.mjs');
  writeFileSync(entry, c.source);
  const warnings = [];
  const res = await vite.build({
    root: dir, configFile: false, envFile: false, logLevel: 'silent', mode: 'production', publicDir: false,
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      outDir: path.join(dir, 'out'), emptyOutDir: true, minify: 'esbuild', target: 'es2020', sourcemap: false,
      reportCompressedSize: false, copyPublicDir: false, write: true,
      rollupOptions: {
        input: entry, external: isExternal,
        output: { format: 'es', inlineDynamicImports: false },
        onwarn: (w) => warnings.push(w.code || w.message),
      },
    },
  });
  const output = (Array.isArray(res) ? res : [res]).flatMap((r) => r.output);
  const byName = new Map(output.map((o) => [o.fileName, o]));
  const entryChunk = output.find((o) => o.type === 'chunk' && o.isEntry);
  const walk = (start, dynamic) => {
    const seen = new Set(); const stack = [start];
    while (stack.length) {
      const f = stack.pop(); const o = byName.get(f);
      if (seen.has(f) || !o || o.type !== 'chunk') continue; seen.add(f);
      stack.push(...o.imports.filter((i) => byName.has(i)));
      if (dynamic) stack.push(...o.dynamicImports.filter((i) => byName.has(i)));
    }
    return seen;
  };
  const eager = walk(entryChunk.fileName, false);
  const all = walk(entryChunk.fileName, true);
  const lazy = [...all].filter((f) => !eager.has(f));
  let raw = 0, gz = 0, css = 0; const weight = {}; const cssFiles = new Set();
  for (const f of eager) {
    const o = byName.get(f); const buf = Buffer.from(o.code);
    raw += buf.length; gz += gzipSync(buf, { level: 9 }).length;
    for (const [id, m] of Object.entries(o.modules)) if (m.renderedLength > 0) weight[id] = (weight[id] || 0) + m.renderedLength;
    for (const cf of o.viteMetadata?.importedCss || []) cssFiles.add(cf);
  }
  for (const cf of cssFiles) { const a = byName.get(cf); if (a) css += Buffer.byteLength(a.source); }
  const lazyRaw = lazy.reduce((s, f) => s + Buffer.byteLength(byName.get(f).code), 0);
  rows.push({
    case: c.name,
    eagerModules: Object.keys(weight).length,
    eagerChunks: eager.size,
    eagerRawBytes: raw, eagerGzipBytes: gz, eagerRawKB: kb(raw), eagerGzipKB: kb(gz),
    lazyChunks: lazy.length, lazyRawBytes: lazyRaw, lazyRawKB: +(lazyRaw / 1024).toFixed(0),
    eagerCssBytes: css,
    warnings: [...new Set(warnings)],
    top: Object.entries(weight).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([id, b]) => `${(b / 1024).toFixed(1)}KB ${short(id)}`),
  });
  console.log(`built: ${c.name}`);
}

const result = {
  tool: 'vite-probe',
  measured: new Date().toISOString(),
  source: { mode: 'archive', ...archiveInfo(opts.archive), install: consumer },
  package: `${pkgJson.name}@${pkgJson.version}`,
  bundler: `vite ${vitePkg.version}: production, minify esbuild, target es2020, format es; public package specifiers; externals ${external.filter((e) => !e.includes('*')).join(', ')}`,
  cases: rows,
};
writeJson(opts.out, result);
console.table(rows.map(({ top, warnings, eagerRawBytes, eagerGzipBytes, lazyRawBytes, ...r }) => r));

if (opts.check) {
  const flat = (cs) => {
    const m = new Map();
    for (const c of cs) {
      m.set(`${c.case} | eager gzip bytes`, c.eagerGzipBytes);
      m.set(`${c.case} | lazy raw bytes`, c.lazyRawBytes);
      m.set(`${c.case} | lazy chunks`, c.lazyChunks);
    }
    return m;
  };
  const base = JSON.parse(readFileSync(opts.check, 'utf8'));
  reportCheck(compareMetrics(flat(base.cases), flat(rows), (k) => (k.endsWith('lazy chunks') ? { abs: 0 } : { pct: 1 })), opts.check);
}
