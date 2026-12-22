import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { classifyForwarders, forwarderNames } from './build-subpaths.mjs';

/**
 * Review R-F1 finding 10: every dist/subpaths forwarder exports at run time exactly the names its declaration file
 * exports as values, so a name dropped from a forwarder (or from its `.d.ts`) fails here, without the control archive.
 * Run-time names come from linking the forwarder as an ES module in a child Node process (`vm.SourceTextModule`, no
 * evaluation, so a module that would read the DOM still links); bare imports (react, MUI, …) are stubbed with the
 * names the dist imports from them. Declaration names come from `typescript5` (build-subpaths.mjs `classifyForwarders`).
 */
const root = path.resolve(__dirname, '..');
const subpaths = path.join(root, 'dist/subpaths');
const built = fs.existsSync(path.join(root, 'dist/index.js')) && fs.existsSync(subpaths);

const LINKER = String.raw`
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const [dist, vite] = process.argv.slice(1);
const { parseAst } = await import(vite);
const context = vm.createContext({});
const bare = new Map();
const note = (source) => {
  for (const node of parseAst(source).body) {
    if (!node.source || node.source.value.startsWith('.')) continue;
    const names = bare.get(node.source.value) ?? new Set();
    for (const s of node.specifiers ?? []) {
      if (s.type === 'ImportSpecifier') names.add(s.imported.name ?? s.imported.value);
      else if (s.type === 'ImportDefaultSpecifier') names.add('default');
      else if (s.type === 'ExportSpecifier') names.add(s.local.name ?? s.local.value);
    }
    bare.set(node.source.value, names);
  }
};
const files = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } };
walk(dist);
for (const f of files) note(fs.readFileSync(f, 'utf8'));
const modules = new Map();
const load = (file) => {
  if (!modules.has(file)) modules.set(file, new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), { identifier: file, context }));
  return modules.get(file);
};
const stubs = new Map();
const linker = (specifier, referencing) => {
  if (specifier.startsWith('.')) {
    const target = path.resolve(path.dirname(referencing.identifier), specifier);
    if (!target.endsWith('.js')) return new vm.SyntheticModule(['default'], () => {}, { context, identifier: target });
    return load(target);
  }
  if (!stubs.has(specifier)) {
    stubs.set(specifier, new vm.SyntheticModule([...new Set(['default', ...(bare.get(specifier) ?? [])])], () => {}, { context, identifier: specifier }));
  }
  return stubs.get(specifier);
};
const out = {};
const sub = path.join(dist, 'subpaths');
for (const f of files.filter((f) => f.startsWith(sub + path.sep)).sort()) {
  const m = load(f);
  await m.link(linker);
  out[path.relative(sub, f).slice(0, -3).split(path.sep).join('/')] = Reflect.ownKeys(m.namespace).filter((k) => typeof k === 'string').sort();
}
console.log(JSON.stringify(out));
`;

describe.skipIf(!built)('forwarder names', () => {
  test('each forwarder exports at run time exactly the value names of its declaration file', () => {
    const vite = path.join(root, 'node_modules/vite/dist/node/index.js');
    const runtime: Record<string, string[]> = JSON.parse(
      execFileSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', '--input-type=module', '-e', LINKER, path.join(root, 'dist'), vite], {
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      }),
    );
    const names: string[] = forwarderNames(subpaths);
    expect(Object.keys(runtime).sort()).toEqual(names);
    const kinds: Map<string, Map<string, string>> = classifyForwarders(root, subpaths, names);
    const mismatches: string[] = [];
    for (const name of names) {
      const declared = [...(kinds.get(name)?.keys() ?? [])].sort();
      const missingAtRuntime = declared.filter((n) => !runtime[name].includes(n));
      const missingInDeclaration = runtime[name].filter((n) => !declared.includes(n));
      if (missingAtRuntime.length || missingInDeclaration.length) {
        mismatches.push(`${name}: run time lacks [${missingAtRuntime.join(', ')}], declaration lacks [${missingInDeclaration.join(', ')}]`);
      }
    }
    expect(mismatches).toEqual([]);
    expect(Object.values(runtime).flat().length).toBeGreaterThan(600);
  });
});
