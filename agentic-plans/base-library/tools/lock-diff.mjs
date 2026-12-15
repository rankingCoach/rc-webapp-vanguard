// Lockfile difference by package (plan 01 §3, rc-webapp plan §5.2): did installing an archive change anything besides
// the Vanguard entry?
//
// Usage:
//   node agentic-plans/base-library/tools/lock-diff.mjs <before> <after> [--allow <pkg>[,<pkg>...]] [--out <file.json>]
//   node agentic-plans/base-library/tools/lock-diff.mjs --help
//
// Reads npm `package-lock.json` (lockfileVersion 2 or 3: the `packages` map) and pnpm `pnpm-lock.yaml` (lockfileVersion
// 9, including the multi-document form of pnpm 11+), both parsed into data (a real YAML reader, so flow mappings and
// quoting do not matter) and compared as canonical structures (key order does not matter). Review m0-part1 finding 16.
//
// The contract (rc-webapp plan §5.2): installing an archive may change only
//   npm   packages["node_modules/@rankingcoach/vanguard"]: version, resolved, integrity;
//         packages[""].dependencies["@rankingcoach/vanguard"] (the specifier)
//   pnpm  importers/<dir>/<depType>/@rankingcoach/vanguard: specifier, version;
//         packages/@rankingcoach/vanguard@<x>: version, resolution.integrity, resolution.tarball (the record key may
//         change with the archive path); snapshots/@rankingcoach/vanguard@<x>(<peers>): nothing but the key
// plus, for the dependencies a milestone names with --allow: their own entries, and the Vanguard entry's dependency
// maps (dependencies, peerDependencies, optionalDependencies, peerDependenciesMeta) for those names only. Every other
// difference fails, including other fields of the Vanguard entry and lockfile settings. A Vanguard record that appears
// or disappears without a counterpart on the other side fails too.
// Exit 0: changes within the contract (or none). Exit 1: a change outside it. Exit 2: usage or unreadable input.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseAllDocuments } from 'yaml';

const PKG = '@rankingcoach/vanguard';
const USAGE = 'usage: lock-diff.mjs <before> <after> [--allow <pkg>[,<pkg>...]] [--out <file.json>]';
const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) { console.log(USAGE); process.exit(0); }
const flag = (name) => { const i = argv.indexOf(name); return i === -1 ? undefined : argv[i + 1]; };
const positional = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')));
const [beforeFile, afterFile] = positional;
if (!beforeFile || !afterFile) { console.error(USAGE); process.exit(2); }
const allowedDeps = new Set((flag('--allow') ?? '').split(',').map((s) => s.trim()).filter(Boolean));

const stable = (v) => (v && typeof v === 'object'
  ? (Array.isArray(v) ? `[${v.map(stable).join(',')}]` : `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`)
  : JSON.stringify(v ?? null));
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

/** Leaf paths (dot-joined) where a and b differ; arrays compare as a whole. */
function leafDiff(a, b, prefix = '') {
  if (isObj(a) || isObj(b)) {
    const out = [];
    const ao = isObj(a) ? a : {};
    const bo = isObj(b) ? b : {};
    if (!isObj(a) && a !== undefined) out.push(prefix || '(value)');
    if (!isObj(b) && b !== undefined) out.push(prefix || '(value)');
    for (const k of new Set([...Object.keys(ao), ...Object.keys(bo)])) out.push(...leafDiff(ao[k], bo[k], prefix ? `${prefix}.${k}` : k));
    return [...new Set(out)];
  }
  return stable(a) === stable(b) ? [] : [prefix || '(value)'];
}

// ---------------------------------------------------------------- entries: key -> { owner, kind, value }
// kind: 'vanguard-npm' | 'vanguard-root' | 'vanguard-importer' | 'vanguard-package' | 'vanguard-snapshot' | 'package' | 'lockfile'
const npmNameOfKey = (key) => { const at = key.lastIndexOf('node_modules/'); return at < 0 ? key : key.slice(at + 'node_modules/'.length); };
function npmEntries(text) {
  const lock = JSON.parse(text);
  if (!isObj(lock.packages)) throw new Error('package-lock.json without a `packages` map (lockfileVersion 1 is not supported)');
  const entries = new Map();
  for (const [k, v] of Object.entries(lock)) if (k !== 'packages') entries.set(`(top)/${k}`, { owner: '(lockfile)', kind: 'lockfile', value: v });
  for (const [key, value] of Object.entries(lock.packages)) {
    if (key === '') {
      for (const [field, v] of Object.entries(value)) {
        if (isObj(v) && /ependencies$/.test(field)) {
          for (const [dep, range] of Object.entries(v)) entries.set(`""/${field}/${dep}`, { owner: dep, kind: dep === PKG ? 'vanguard-root' : 'package', value: range });
        } else entries.set(`""/${field}`, { owner: '(lockfile)', kind: 'lockfile', value: v });
      }
      continue;
    }
    const owner = value.name && value.link ? value.name : npmNameOfKey(key);
    entries.set(key, { owner, kind: owner === PKG && key === `node_modules/${PKG}` ? 'vanguard-npm' : 'package', value });
  }
  return entries;
}
const pnpmNameOfKey = (key) => { const at = key.indexOf('@', 1); return at < 0 ? key : key.slice(0, at); };
function pnpmEntries(text) {
  const docs = parseAllDocuments(text);
  const entries = new Map();
  const data = docs.map((d) => {
    if (d.errors?.length) throw new Error(`YAML: ${d.errors[0].message}`);
    return d.toJSON();
  }).filter((d) => d !== null && d !== undefined);
  if (!data.length) throw new Error('empty pnpm lockfile');
  data.forEach((doc, i) => {
    if (!isObj(doc)) throw new Error(`document ${i} is not a mapping`);
    const prefix = data.length > 1 ? `doc${i}/` : '';
    for (const [section, node] of Object.entries(doc)) {
      if (section === 'packages' || section === 'snapshots') {
        if (node !== null && !isObj(node)) throw new Error(`${section} is not a mapping`);
        for (const [key, child] of Object.entries(node ?? {})) {
          const owner = pnpmNameOfKey(key);
          // Vanguard records are matched by name, not by key: the key carries the archive path.
          const id = owner === PKG ? `${prefix}${section}/${PKG}#${Object.keys(node).filter((k) => pnpmNameOfKey(k) === PKG).indexOf(key)}` : `${prefix}${section}/${key}`;
          entries.set(id, { owner, kind: owner === PKG ? (section === 'packages' ? 'vanguard-package' : 'vanguard-snapshot') : 'package', value: child, key });
        }
      } else if (section === 'importers') {
        if (!isObj(node)) throw new Error('importers is not a mapping');
        for (const [imp, impNode] of Object.entries(node)) {
          for (const [depType, depsNode] of Object.entries(impNode ?? {})) {
            if (!isObj(depsNode) || !Object.keys(depsNode).length) { entries.set(`${prefix}importers/${imp}/${depType}`, { owner: '(lockfile)', kind: 'lockfile', value: depsNode }); continue; }
            for (const [name, dep] of Object.entries(depsNode)) entries.set(`${prefix}importers/${imp}/${depType}/${name}`, { owner: name, kind: name === PKG ? 'vanguard-importer' : 'package', value: dep });
          }
        }
      } else entries.set(`${prefix}${section}`, { owner: '(lockfile)', kind: 'lockfile', value: node });
    }
  });
  return entries;
}

/** Which changed leaf paths of a Vanguard record the contract allows. */
const DEP_MAPS = /^(dependencies|peerDependencies|optionalDependencies|peerDependenciesMeta)\.(@[^.]+\/[^.]+|[^.]+)/;
function vanguardLeafAllowed(kind, leaf) {
  const own = {
    'vanguard-npm': ['version', 'resolved', 'integrity'],
    'vanguard-root': ['(value)'],
    'vanguard-importer': ['specifier', 'version'],
    'vanguard-package': ['version', 'resolution.integrity', 'resolution.tarball'],
    'vanguard-snapshot': [],
  }[kind] ?? [];
  if (own.includes(leaf)) return true;
  const m = DEP_MAPS.exec(leaf);
  return Boolean(m && allowedDeps.has(m[2]));
}

// ---------------------------------------------------------------- diff
function read(file) {
  const text = readFileSync(file, 'utf8');
  const kind = path.basename(file).endsWith('.yaml') || /^(---\s*\n)?lockfileVersion: /.test(text) ? 'pnpm' : 'npm';
  return { kind, sha256: createHash('sha256').update(text).digest('hex'), entries: kind === 'pnpm' ? pnpmEntries(text) : npmEntries(text) };
}
let before;
let after;
try { before = read(beforeFile); after = read(afterFile); } catch (e) { console.error(`cannot read lockfiles: ${e.message}`); process.exit(2); }
if (before.kind !== after.kind) { console.error(`different lockfile kinds: ${before.kind} vs ${after.kind}`); process.exit(2); }

const changes = [];
for (const [key, b] of before.entries) {
  const a = after.entries.get(key);
  if (!a) { changes.push({ key: b.key ?? key, owner: b.owner, kind: 'removed', entryKind: b.kind }); continue; }
  const leaves = leafDiff(b.value, a.value);
  const keyChanged = b.key !== undefined && a.key !== b.key;
  if (!leaves.length && !keyChanged) continue;
  changes.push({ key: a.key ?? key, ...(keyChanged ? { from: b.key } : {}), owner: a.owner, kind: 'changed', entryKind: a.kind, fields: leaves });
}
for (const [key, a] of after.entries) if (!before.entries.has(key)) changes.push({ key: a.key ?? key, owner: a.owner, kind: 'added', entryKind: a.kind });

for (const c of changes) {
  if (c.owner === PKG) {
    if (c.kind !== 'changed') { c.allowed = false; c.why = `a Vanguard ${c.entryKind} record was ${c.kind} without a counterpart`; continue; }
    const bad = c.fields.filter((f) => !vanguardLeafAllowed(c.entryKind, f));
    c.allowed = !bad.length;
    if (bad.length) c.why = `Vanguard ${c.entryKind} fields outside the contract: ${bad.join(', ')}`;
  } else {
    c.allowed = allowedDeps.has(c.owner);
    if (!c.allowed) c.why = c.owner === '(lockfile)' ? 'lockfile settings or root metadata changed' : `${c.owner} is not a dependency the milestone names (--allow)`;
  }
}

const byPackage = {};
for (const c of changes) {
  byPackage[c.owner] ??= { package: c.owner, allowed: true, added: 0, removed: 0, changed: 0, keys: [] };
  const r = byPackage[c.owner];
  r[c.kind] += 1;
  r.allowed &&= c.allowed;
  r.keys.push(`${c.allowed ? '' : '! '}${c.kind} ${c.from ? `${c.from} -> ` : ''}${c.key}${c.fields ? ` [${c.fields.join(',')}]` : ''}${c.why ? `  (${c.why})` : ''}`);
}
const rows = Object.values(byPackage).sort((x, y) => Number(x.allowed) - Number(y.allowed) || x.package.localeCompare(y.package));
const outside = rows.filter((r) => !r.allowed);

console.log(`lockfile kind ${before.kind}\n  before ${beforeFile}  sha256 ${before.sha256}  ${before.entries.size} entries\n  after  ${afterFile}  sha256 ${after.sha256}  ${after.entries.size} entries`);
console.log(`contract: ${PKG} entry (version, resolved/tarball, integrity, specifier) plus --allow: ${[...allowedDeps].join(', ') || '(none)'}`);
if (rows.length) console.table(rows.map(({ keys, ...r }) => r));
for (const r of rows) for (const k of r.keys.slice(0, 20)) console.log(`  ${r.allowed ? ' ' : '!'} ${r.package}: ${k}${r.keys.length > 20 && k === r.keys[19] ? ` (+${r.keys.length - 20} more)` : ''}`);
const result = {
  kind: before.kind, before: { file: beforeFile, sha256: before.sha256 }, after: { file: afterFile, sha256: after.sha256 },
  allowed: [PKG, ...allowedDeps], changedPackages: rows.length, outsideAllowed: outside.map((r) => r.package), packages: rows,
  verdict: outside.length ? 'FAIL' : 'PASS',
};
const out = flag('--out');
if (out) writeFileSync(out, `${JSON.stringify(result, null, 2)}\n`);
console.log(outside.length ? `\nFAIL: ${outside.length} package(s) changed outside the contract: ${outside.map((r) => r.package).join(', ')}` : `\nPASS: ${rows.length ? 'changes only within the contract' : 'no change'}`);
process.exit(outside.length ? 1 : 0);
