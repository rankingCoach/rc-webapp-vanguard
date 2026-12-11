#!/usr/bin/env node
/**
 * Per-component entry points (arch stream step 2, review row 18), additive and build-config-free: after the library
 * build, writes one forwarder pair per exported component directory of src/index.ts:
 *   dist/subpaths/<Dir>.js    `export { … } from '../index-<chunk>.js'`  (the same chunks the root barrel imports)
 *   dist/subpaths/<Dir>.d.ts  the directory's export statements of src/index.ts, pointed at dist/types
 * package.json `exports` lists them explicitly as `./<Dir>` (no wildcard: D12 keeps wildcard subpaths removed). The
 * root barrel, `./style.css` and `./dist/*` are untouched, so the root entry's chunks and CSS order do not change.
 *
 * Usage: node scripts/build-subpaths.mjs [root]                  write the forwarders (needs dist/index.js)
 *        node scripts/build-subpaths.mjs --print-exports [root]  print the package.json exports entries
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sass from 'sass';
import { commonExports, commonSubpathPlan, scssSubpaths } from './common-subpaths.mjs';

const STATEMENT = /export\s+(type\s+)?\{([^}]*)\}\s+from\s+'([^']+)';/g;
// Non-component entries: `./vanguard-config/…` → `@rankingcoach/vanguard/config` (.vanguard, 5.0); root helpers →
// `./helpers` and root hooks → `./hooks` (W3 spike: names rc-webapp imports from the root). The ambient-activity hook
// stays root-only (one module instance, g1-export-wiring item 4).
const COMPONENT_DIR = /^\.\/((?:core|common)\/[^/]+|vanguard-config(?=\/)|helpers(?=\/)|custom-hooks(?=\/)(?!\/use-ambient-active))/;
const GROUP_NAMES = { 'vanguard-config': 'config', helpers: 'helpers', 'custom-hooks': 'hooks' };
const subpathName = (dir) => GROUP_NAMES[dir] ?? dir.split('/')[1];

/** Per exported component directory: its subpath name, value exports and the index.ts statements to mirror. */
export const subpathPlan = (root) => {
  const source = fs.readFileSync(path.join(root, 'src/index.ts'), 'utf8');
  const plan = new Map();
  for (const [, typeOnly, body, mod] of source.matchAll(STATEMENT)) {
    const dir = COMPONENT_DIR.exec(mod)?.[1];
    if (!dir) continue;
    const entry = plan.get(dir) ?? { dir, name: subpathName(dir), values: [], statements: [] };
    for (const raw of body.split(',').map((s) => s.trim()).filter(Boolean)) {
      if (typeOnly || raw.startsWith('type ')) continue;
      entry.values.push(raw.split(/\s+as\s+/).pop());
    }
    entry.statements.push({ typeOnly: Boolean(typeOnly), body: body.replace(/\s+/g, ' ').trim(), mod });
    plan.set(dir, entry);
  }
  return [...plan.values()];
};

/** Root barrel: exported name → { chunk, imported } for every name it re-exports from a chunk. */
export const barrelMap = (root) => {
  const code = fs.readFileSync(path.join(root, 'dist/index.js'), 'utf8');
  const local = new Map();
  for (const [, specifiers, chunk] of code.matchAll(/import\s*\{([^}]*)\}\s*from\s*"(\.\/[^"]+)";/g)) {
    for (const spec of specifiers.split(',').map((s) => s.trim()).filter(Boolean)) {
      const [imported, as = imported] = spec.split(/\s+as\s+/);
      local.set(as, { chunk, imported });
    }
  }
  const exported = new Map();
  for (const [, list] of code.matchAll(/export\s*\{([^}]*)\};?/g)) {
    for (const spec of list.split(',').map((s) => s.trim()).filter(Boolean)) {
      const [name, as = name] = spec.split(/\s+as\s+/);
      if (local.has(name)) exported.set(as, local.get(name));
    }
  }
  return exported;
};

const typesPath = (mod) => `../types/${mod.replace(/^\.\//, '').replace(/\.(tsx?|jsx?)$/, '')}`;

export const writeSubpaths = (root) => {
  const map = barrelMap(root);
  const out = path.join(root, 'dist/subpaths');
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const plan = subpathPlan(root);
  for (const { name, values, statements } of plan) {
    const byChunk = new Map();
    for (const value of values) {
      const hit = map.get(value);
      const from = hit ? `.${hit.chunk}` : '../index.js';
      const spec = hit ? (hit.imported === value ? value : `${hit.imported} as ${value}`) : value;
      byChunk.set(from, [...(byChunk.get(from) ?? []), spec]);
    }
    const js = [...byChunk].map(([from, specs]) => `export { ${specs.join(', ')} } from '${from}';`);
    fs.writeFileSync(path.join(out, `${name}.js`), `${js.join('\n')}\n`);
    const dts = statements.map(
      ({ typeOnly, body, mod }) => `export ${typeOnly ? 'type ' : ''}{${body.replace(/^\{|\}$/g, '')}} from '${typesPath(mod)}';`,
    );
    fs.writeFileSync(path.join(out, `${name}.d.ts`), `${dts.join('\n')}\n`);
  }
  return plan.length + writeCommonSubpaths(root);
};

/**
 * 5.0 `./common/<Name>`: dist/subpaths/common/<Name>.{js,d.ts} re-export the folder's entry modules (the emitted files
 * named in dist/.entry-files.json, written by vite.config.lib.ts); a scss-only folder ships its CSS module source.
 */
export const writeCommonSubpaths = (root) => {
  const files = JSON.parse(fs.readFileSync(path.join(root, 'dist/.entry-files.json'), 'utf8'));
  const out = path.join(root, 'dist/subpaths/common');
  fs.mkdirSync(out, { recursive: true });
  const plan = commonSubpathPlan(root);
  for (const { name, entries, scss } of plan) {
    if (scss) continue;
    const js = [];
    const dts = [];
    for (const entry of entries) {
      const mod = entry.replace(/^src\//, '');
      const file = files[mod];
      if (!file) throw new Error(`no emitted file for ${entry} in dist/.entry-files.json`);
      const hasDefault = /^export default /m.test(fs.readFileSync(path.join(root, entry), 'utf8'));
      const types = `../../types/${mod.replace(/\.(tsx?|mts|cts)$/, '')}`;
      js.push(`export * from '../../${file}';`);
      dts.push(`export * from '${types}';`);
      if (hasDefault) {
        js.push(`export { default } from '../../${file}';`);
        dts.push(`export { default } from '${types}';`);
      }
    }
    fs.writeFileSync(path.join(out, `${name}.js`), `${js.join('\n')}\n`);
    fs.writeFileSync(path.join(out, `${name}.d.ts`), `${dts.join('\n')}\n`);
  }
  // CSS modules ship compiled (Vanguard's `@styles/*` imports resolved), still named .module.scss for the consumer.
  for (const { file } of scssSubpaths(root)) {
    const target = path.join(root, 'dist/subpaths', file.replace(/^src\//, ''));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const { css } = sass.compile(path.join(root, file), { importers: [stylesImporter(root)] });
    fs.writeFileSync(target, `${css}\n`);
  }
  return plan.length;
};

/** `@styles/<name>` → src/styles/<name> (the tsconfig/vite alias), for compiling a shipped CSS module. */
const stylesImporter = (root) => ({
  findFileUrl: (url) => (url.startsWith('@styles/') ? pathToFileURL(path.join(root, 'src/styles', url.slice(8))) : null),
});

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const print = args[0] === '--print-exports';
  const root = path.resolve((print ? args[1] : args[0]) ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
  if (print) {
    const entries = {
      ...Object.fromEntries(
        subpathPlan(root).map(({ name }) => [
          `./${name}`,
          { types: `./dist/subpaths/${name}.d.ts`, import: `./dist/subpaths/${name}.js` },
        ]),
      ),
      ...commonExports(root),
    };
    console.log(JSON.stringify(entries, null, 2));
  } else {
    if (!fs.existsSync(path.join(root, 'dist/index.js'))) {
      console.error(`missing dist/index.js under ${root}: build first`);
      process.exit(2);
    }
    console.log(`dist/subpaths: ${writeSubpaths(root)} component entry points`);
  }
}
