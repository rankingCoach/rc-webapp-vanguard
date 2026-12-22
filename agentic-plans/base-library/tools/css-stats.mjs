// Stylesheet statistics for every stylesheet a Vanguard archive ships (plan 02 §1 and §3, plan 05 "Current state").
const USAGE = `
Usage:
  node agentic-plans/base-library/tools/css-stats.mjs --archive <package.tgz> --out <result.json>
       [--check <baseline.json>] [--work <scratch dir>]
  node agentic-plans/base-library/tools/css-stats.mjs --from <result.json> --check <baseline.json>

Reads the archive in memory (nothing is installed, not a heavy run). For every *.css file in it:

  bytes, gzip, brotli   raw size; gzip = Node zlib level 9 (same as treeshake-probe); brotli = Node default (q 11)
  rules                 style rules (postcss Rule nodes), keyframe steps excluded
  selectors             complex selectors in those rules (comma-separated parts)
  important             declarations with !important
  muiTokens             occurrences of a .Mui* class in selectors
  unanchoredSelectors   selectors with no Vanguard anchor. Anchors: a class a CSS module of the archive defines
                        (read from the *.module.*.js class maps), a class starting with vanguard- / vg- / vng-,
                        an attribute selector [data-slot...] or [data-vg-...]. Classes inside :not(...) do not anchor.
  collidingClassTokens  class tokens defined by more than one CSS module (first token of a module map value; the
                        others are composes). Counted over the module maps in the sheet's top folder; null if
                        that folder has none.
  layers                @layer at-rules, the layer names, and the style rules inside @layer blocks

--check fails (exit 1) when bytes, gzip, brotli, important, muiTokens, unanchoredSelectors or
collidingClassTokens of a sheet is above the baseline (tolerance 0), a sheet exists on one side only (a new sheet
gets its budget by re-recording the baseline, plan 02 §3), or the measurement definitions differ.
rules, selectors and layers are reported but not gated (new layers are an intended change in plan 05).
--from checks an existing result without measuring. A baseline of another tool, one without sheets, or an output
naming the baseline or the archive: exit 2 (the baseline is read before anything is written). The outputs are --out
and a copy of the result, <work>/css-stats.json.
`;
import postcss from 'postcss';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import {
  archiveInfo, checkRecord, compareMetrics, guardOutput, guardPaths, inventoryRows, parseArgs, readEvidence, readTarGz,
  reportCheck, selfFingerprint, sha256, usageExit, workDir, writeJson,
} from './lib/tool-common.mjs';
import { writeFileSync } from 'node:fs';
import path from 'node:path';

const TOOL = 'css-stats';
let opts;
try { opts = parseArgs(process.argv.slice(2), ['--archive', '--out', '--check', '--work', '--from']); } catch (e) { usageExit(USAGE, e.message); }
if (opts.help) usageExit(USAGE);
guardPaths(opts);
if (!opts.from && (!opts.archive || !opts.out)) usageExit(USAGE, '--archive and --out are required');

const VANGUARD_PREFIXES = ['vanguard-', 'vg-', 'vng-'];
const ANCHOR_ATTRS = /\[\s*data-(slot|vg-)/;
const GATED = ['bytes', 'gzip', 'brotli', 'important', 'muiTokens', 'unanchoredSelectors', 'collidingClassTokens'];

const sheetProblems = (doc) => {
  const p = [];
  if (!Array.isArray(doc.sheets) || !doc.sheets.length) p.push('no sheets');
  else for (const x of doc.sheets) for (const k of GATED.filter((g) => g !== 'collidingClassTokens')) if (!Number.isInteger(x[k])) p.push(`sheet ${x.path}: ${k} is not an integer`);
  if (!doc.definitions) p.push('no measurement definitions');
  return p;
};
// Evidence first: the baseline is read before anything is measured or written.
const baseline = opts.check ? readEvidence(opts.check, TOOL, 'baseline', sheetProblems) : null;
function check(cur) {
  const flat = (r) => {
    const m = new Map();
    for (const x of r.sheets) for (const k of GATED) if (x[k] !== null && x[k] !== undefined) m.set(`${x.path} ${k}`, x[k]);
    return m;
  };
  const base = baseline.doc;
  const worse = inventoryRows(base.sheets.map((x) => x.path), cur.sheets.map((x) => x.path), 'sheet');
  if (JSON.stringify(base.definitions) !== JSON.stringify(cur.definitions)) {
    worse.push({ metric: 'definitions', baseline: JSON.stringify(base.definitions).slice(0, 60), current: JSON.stringify(cur.definitions).slice(0, 60), change: 'different measurement', tolerance: 'same' });
  }
  worse.push(...compareMetrics(flat(base), flat(cur), () => ({ abs: 0 })));
  return worse;
}
if (opts.from) {
  const cur = readEvidence(opts.from, TOOL, 'result (--from)', sheetProblems);
  console.log(`checking ${cur.file} (sha256 ${cur.sha256.slice(0, 12)}, ${cur.doc.sheets.length} sheets) against ${baseline.file} (${baseline.doc.sheets.length} sheets)`);
  reportCheck(check(cur.doc), opts.check);
  process.exit(0);
}

const entries = readTarGz(opts.archive);
const work = workDir('css-stats', opts.work);
// The copy kept in the work directory is an output like --out: it may not name a file this run reads (a baseline kept
// as <work>/css-stats.json would be replaced by the failing measurement and pass the next time).
const workCopy = path.join(work, 'css-stats.json');
guardOutput(workCopy, opts, 'the copy in --work');
const pkgJson = JSON.parse(entries.find((e) => e.path === 'package.json').data.toString('utf8'));

// Export keys that point at a stylesheet, so the table can say `style.css` for dist/vanguard.css.
const exportNames = new Map();
for (const [key, val] of Object.entries(pkgJson.exports || {})) {
  const target = typeof val === 'string' ? val : val && (val.default || val.import || val.style);
  if (typeof target === 'string' && target.endsWith('.css')) exportNames.set(target.replace(/^\.\//, ''), key.replace(/^\.\//, ''));
}

// CSS module class maps: dist/index-Foo.module.scss.js, ...scss2.js (a second source module with the same name).
const MODULE_MAP = /\.module\.(s?css|sass|less)\d*\.js$/;
const top = (p) => p.split('/')[0];
const moduleMaps = new Map(); // top folder -> [{ file, defined:Set, all:Set }]
const allModuleTokens = new Set();
for (const e of entries) {
  if (e.type !== 'file' || !MODULE_MAP.test(e.path)) continue;
  const src = e.data.toString('utf8');
  const defined = new Set(), all = new Set();
  for (const m of src.matchAll(/"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'/g)) {
    const toks = (m[1] ?? m[2]).trim().split(/\s+/).filter(Boolean);
    if (!toks.length) continue;
    defined.add(toks[0]);
    for (const t of toks) { all.add(t); allModuleTokens.add(t); }
  }
  if (!moduleMaps.has(top(e.path))) moduleMaps.set(top(e.path), []);
  moduleMaps.get(top(e.path)).push({ file: e.path, defined, all });
}

function collisions(folder) {
  const maps = moduleMaps.get(folder);
  if (!maps) return null;
  const owners = new Map();
  for (const m of maps) for (const t of m.defined) { if (!owners.has(t)) owners.set(t, []); owners.get(t).push(m.file); }
  return [...owners].filter(([, files]) => files.length > 1).map(([token, files]) => ({ token, modules: files.sort() }))
    .sort((a, b) => a.token.localeCompare(b.token));
}

function stripNot(sel) {
  let out = '', i = 0;
  while (i < sel.length) {
    if (sel.startsWith(':not(', i)) {
      let depth = 0, j = i + 4;
      for (; j < sel.length; j++) { if (sel[j] === '(') depth++; else if (sel[j] === ')' && --depth === 0) break; }
      i = j + 1; continue;
    }
    out += sel[i++];
  }
  return out;
}
const classesOf = (sel) => [...sel.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]);

function analyse(file, buf) {
  const text = buf.toString('utf8');
  const root = postcss.parse(text, { from: file });
  const s = {
    rules: 0, selectors: 0, important: 0, muiTokens: 0, unanchoredSelectors: 0,
    unanchoredByKind: { mui: 0, 'global class': 0, 'element, :root or attribute only': 0 }, atRules: {},
    layers: { atRules: 0, names: [], rulesInLayers: 0 },
  };
  const globalClasses = new Map();
  const layerNames = new Set();
  root.walk((n) => {
    if (n.type === 'atrule') {
      s.atRules[n.name] = (s.atRules[n.name] || 0) + 1;
      if (n.name === 'layer') { s.layers.atRules++; for (const l of n.params.split(',')) if (l.trim()) layerNames.add(l.trim()); }
      return;
    }
    if (n.type === 'decl') { if (n.important) s.important++; return; }
    if (n.type !== 'rule') return;
    let inKeyframes = false, inLayer = false;
    for (let p = n.parent; p && p.type !== 'root'; p = p.parent) {
      if (p.type === 'atrule' && /keyframes$/i.test(p.name)) inKeyframes = true;
      if (p.type === 'atrule' && p.name === 'layer') inLayer = true;
    }
    if (inKeyframes) return;
    s.rules++;
    if (inLayer) s.layers.rulesInLayers++;
    for (const sel of n.selectors) {
      s.selectors++;
      s.muiTokens += (sel.match(/\.Mui[\w-]*/g) || []).length;
      const positive = stripNot(sel);
      const cls = classesOf(positive);
      const anchored = ANCHOR_ATTRS.test(positive)
        || cls.some((c) => allModuleTokens.has(c) || VANGUARD_PREFIXES.some((p) => c.startsWith(p)));
      if (anchored) continue;
      s.unanchoredSelectors++;
      const globals = cls.filter((c) => !c.startsWith('Mui'));
      if (globals.length) {
        s.unanchoredByKind['global class']++;
        for (const c of new Set(globals)) globalClasses.set(c, (globalClasses.get(c) || 0) + 1);
      } else if (cls.length) s.unanchoredByKind.mui++;
      else s.unanchoredByKind['element, :root or attribute only']++;
    }
  });
  s.layers.names = [...layerNames];
  const col = collisions(top(file));
  return {
    path: file,
    export: exportNames.get(file) || null,
    sha256: sha256(buf),
    bytes: buf.length,
    gzip: gzipSync(buf, { level: 9 }).length,
    brotli: brotliCompressSync(buf).length,
    ...s,
    collidingClassTokens: col ? col.length : null,
    collisions: col,
    moduleMaps: moduleMaps.get(top(file))?.length ?? 0,
    unanchoredGlobalClassesTop: [...globalClasses].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 40)
      .map(([c, n]) => `${c} ${n}`),
  };
}

const sheets = entries.filter((e) => e.type === 'file' && e.path.endsWith('.css')).sort((a, b) => a.path.localeCompare(b.path))
  .map((e) => analyse(e.path, e.data));

const result = {
  tool: 'css-stats',
  measured: new Date().toISOString(),
  archive: archiveInfo(opts.archive),
  package: `${pkgJson.name}@${pkgJson.version}`,
  definitions: {
    gzip: 'Node zlib gzipSync level 9', brotli: 'Node zlib brotliCompressSync, default quality 11',
    vanguardClassPrefixes: VANGUARD_PREFIXES, anchorAttributes: '[data-slot*], [data-vg-*]',
    moduleMapPattern: String(MODULE_MAP),
  },
  toolFingerprint: selfFingerprint(import.meta.url),
  node: process.version,
  sheets,
};
if (!sheets.length) { console.error(`no stylesheet in ${opts.archive}: nothing to measure`); process.exit(1); }
const worse = baseline ? check(result) : null;
if (worse) result.check = checkRecord(baseline, worse);
writeJson(opts.out, result);
writeFileSync(workCopy, JSON.stringify(result, null, 2));

console.table(sheets.map((x) => ({
  sheet: x.export ? `${x.path} (${x.export})` : x.path, bytes: x.bytes, gzip: x.gzip, brotli: x.brotli, rules: x.rules,
  important: x.important, muiTokens: x.muiTokens, unanchored: x.unanchoredSelectors,
  colliding: x.collidingClassTokens, layerAtRules: x.layers.atRules, layers: x.layers.names.join(' '),
})));
for (const x of sheets) {
  if (x.collisions?.length) console.log(`${x.path}: colliding class tokens: ${x.collisions.map((c) => `${c.token} (${c.modules.map((m) => path.basename(m)).join(', ')})`).join('; ')}`);
  console.log(`${x.path}: unanchored by kind: ${JSON.stringify(x.unanchoredByKind)}`);
}

if (worse) reportCheck(worse, opts.check);
