// Lockfile difference by package (plan 01 §3): did installing an archive change anything besides Vanguard?
//
// Usage:
//   node agentic-plans/base-library/tools/lock-diff.mjs <before> <after> [--allow <pkg>[,<pkg>...]] [--out <file.json>]
//   node agentic-plans/base-library/tools/lock-diff.mjs --help
//
// Reads npm `package-lock.json` (lockfileVersion 2 or 3: the `packages` map) and pnpm `pnpm-lock.yaml`
// (lockfileVersion 9, including the multi-document form of pnpm 11+ whose first document holds the package-manager
// dependencies). Every changed entry is attributed to a package name:
//   npm   packages["node_modules/a/node_modules/@b/c"] -> @b/c; the root entry "" -> the dependency whose range changed
//   pnpm  packages / snapshots keys -> the name before the version; importers/<dir>/<depType>/<name> -> <name>
// Anything else (lockfile settings, overrides, root metadata) is attributed to "(lockfile)".
// `@rankingcoach/vanguard` is always allowed; --allow adds the dependencies a milestone names.
// Exit 0: changes only in allowed packages (or none). Exit 1: a change outside them. Exit 2: usage or unreadable input.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const USAGE = 'usage: lock-diff.mjs <before> <after> [--allow <pkg>[,<pkg>...]] [--out <file.json>]';
const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) { console.log(USAGE); process.exit(0); }
const flag = (name) => { const i = argv.indexOf(name); return i === -1 ? undefined : argv[i + 1]; };
const positional = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')));
const [beforeFile, afterFile] = positional;
if (!beforeFile || !afterFile) { console.error(USAGE); process.exit(2); }
const allowed = new Set(['@rankingcoach/vanguard', ...(flag('--allow') ?? '').split(',').map((s) => s.trim()).filter(Boolean)]);

// ---------------------------------------------------------------- npm
const npmNameOfKey = (key) => {
  const at = key.lastIndexOf('node_modules/');
  return at < 0 ? key : key.slice(at + 'node_modules/'.length);
};
function npmEntries(text) {
  const lock = JSON.parse(text);
  if (!lock.packages) throw new Error('package-lock.json without a `packages` map (lockfileVersion 1 is not supported)');
  const entries = new Map();
  for (const [k, v] of Object.entries(lock)) if (k !== 'packages') entries.set(`(top)/${k}`, { owner: '(lockfile)', value: JSON.stringify(v) });
  for (const [key, value] of Object.entries(lock.packages)) {
    if (key === '') {
      for (const [field, v] of Object.entries(value)) {
        if (v && typeof v === 'object' && /ependencies$/.test(field)) {
          for (const [dep, range] of Object.entries(v)) entries.set(`""/${field}/${dep}`, { owner: dep, value: JSON.stringify(range) });
        } else entries.set(`""/${field}`, { owner: '(lockfile)', value: JSON.stringify(v) });
      }
      continue;
    }
    entries.set(key, { owner: value.name && value.link ? value.name : npmNameOfKey(key), value: JSON.stringify(value), fields: value });
  }
  return entries;
}

// ---------------------------------------------------------------- pnpm (indentation-based reader for lockfile YAML)
const unquote = (s) => s.replace(/^'(.*)'$/, '$1').replace(/^"(.*)"$/, '$1');
const pnpmNameOfKey = (key) => { const k = unquote(key); const at = k.indexOf('@', 1); return at < 0 ? k : k.slice(0, at); };
function yamlTree(lines) {
  const root = { children: new Map(), text: '' };
  const stack = [{ indent: -1, node: root }];
  for (const raw of lines) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    const indent = raw.length - raw.trimStart().length;
    while (stack.length > 1 && stack.at(-1).indent >= indent) stack.pop();
    const parent = stack.at(-1).node;
    const line = raw.trim();
    const m = line.match(/^('[^']*'|"[^"]*"|[^:\s][^:]*?):(?:\s+(.*))?$/);
    if (!m || line.startsWith('- ')) { parent.text += `${line}\n`; continue; }
    const node = { children: new Map(), text: m[2] ?? '' };
    parent.children.set(unquote(m[1]), node);
    stack.push({ indent, node });
  }
  return root;
}
const serialise = (node) => `${node.text}${[...node.children].map(([k, c]) => `{${k}:${serialise(c)}}`).join('')}`;
function pnpmEntries(text) {
  const entries = new Map();
  const docs = text.split(/^---\s*$/m).filter((d) => d.trim());
  docs.forEach((doc, i) => {
    const prefix = docs.length > 1 ? `doc${i}/` : '';
    const tree = yamlTree(doc.split('\n'));
    for (const [section, node] of tree.children) {
      if (section === 'packages' || section === 'snapshots') {
        for (const [key, child] of node.children) entries.set(`${prefix}${section}/${key}`, { owner: pnpmNameOfKey(key), value: serialise(child) });
      } else if (section === 'importers') {
        for (const [imp, impNode] of node.children) {
          for (const [depType, depsNode] of impNode.children) {
            if (!depsNode.children.size) { entries.set(`${prefix}importers/${imp}/${depType}`, { owner: '(lockfile)', value: serialise(depsNode) }); continue; }
            for (const [name, dep] of depsNode.children) entries.set(`${prefix}importers/${imp}/${depType}/${name}`, { owner: name, value: serialise(dep) });
          }
        }
      } else entries.set(`${prefix}${section}`, { owner: '(lockfile)', value: serialise(node) });
    }
  });
  return entries;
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
  if (!a) changes.push({ key, owner: b.owner, kind: 'removed' });
  else if (a.value !== b.value) {
    const fields = b.fields && a.fields
      ? [...new Set([...Object.keys(b.fields), ...Object.keys(a.fields)])].filter((f) => JSON.stringify(b.fields[f]) !== JSON.stringify(a.fields[f]))
      : undefined;
    changes.push({ key, owner: a.owner, kind: 'changed', ...(fields ? { fields } : {}) });
  }
}
for (const [key, a] of after.entries) if (!before.entries.has(key)) changes.push({ key, owner: a.owner, kind: 'added' });

const byPackage = {};
for (const c of changes) {
  byPackage[c.owner] ??= { package: c.owner, allowed: allowed.has(c.owner), added: 0, removed: 0, changed: 0, keys: [] };
  byPackage[c.owner][c.kind] += 1;
  byPackage[c.owner].keys.push(c.fields ? `${c.kind} ${c.key} [${c.fields.join(',')}]` : `${c.kind} ${c.key}`);
}
const rows = Object.values(byPackage).sort((x, y) => Number(x.allowed) - Number(y.allowed) || x.package.localeCompare(y.package));
const outside = rows.filter((r) => !r.allowed);

console.log(`lockfile kind ${before.kind}\n  before ${beforeFile}  sha256 ${before.sha256}  ${before.entries.size} entries\n  after  ${afterFile}  sha256 ${after.sha256}  ${after.entries.size} entries`);
console.log(`allowed: ${[...allowed].join(', ')}`);
if (rows.length) console.table(rows.map(({ keys, ...r }) => r));
for (const r of rows) for (const k of r.keys.slice(0, 20)) console.log(`  ${r.allowed ? ' ' : '!'} ${r.package}: ${k}${r.keys.length > 20 && k === r.keys[19] ? ` (+${r.keys.length - 20} more)` : ''}`);
const result = {
  kind: before.kind, before: { file: beforeFile, sha256: before.sha256 }, after: { file: afterFile, sha256: after.sha256 },
  allowed: [...allowed], changedPackages: rows.length, outsideAllowed: outside.map((r) => r.package), packages: rows,
  verdict: outside.length ? 'FAIL' : 'PASS',
};
const out = flag('--out');
if (out) writeFileSync(out, `${JSON.stringify(result, null, 2)}\n`);
console.log(outside.length ? `\nFAIL: ${outside.length} package(s) changed outside the allowed set: ${outside.map((r) => r.package).join(', ')}` : `\nPASS: ${rows.length ? 'changes only in allowed packages' : 'no change'}`);
process.exit(outside.length ? 1 : 0);
