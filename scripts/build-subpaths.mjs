#!/usr/bin/env node
/**
 * Per-component entry points (arch stream step 2, review row 18), additive and build-config-free: after the library
 * build, writes one forwarder pair per exported component directory of src/index.ts:
 *   dist/subpaths/<Dir>.js    `export { … } from '../index-<chunk>.js'`  (the same chunks the root barrel imports)
 *   dist/subpaths/<Dir>.d.ts  the directory's export statements of src/index.ts, pointed at dist/types
 * package.json `exports` lists them explicitly as `./<Dir>` (no wildcard: D12 keeps wildcard subpaths removed). The
 * root barrel and `./style.css` are untouched (no `./dist/*` since G5), so the root entry's chunks and CSS order do not change.
 *
 * Usage: node scripts/build-subpaths.mjs [root]                  write the forwarders (needs dist/index.js)
 *        node scripts/build-subpaths.mjs --print-exports [root]  print the package.json exports entries
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sass from 'sass';
import { subpathPlan } from '../codemods/lib/subpath-plan.mjs';
import { commonExports, commonSubpathPlan, scssPartialSubpaths, scssSubpaths } from './common-subpaths.mjs';

export { subpathPlan };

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
  for (const { file } of scssPartialSubpaths(root)) writeScssPartial(root, file);
  return plan.length;
};

const VANGUARD_STYLES = ['_spacings.scss', '_design-language.scss'];

/**
 * A mixin partial for consumers that `@import` it (SurfaceCard): its `@import "@styles/…"` lines become one namespaced
 * `@use` of shipped copies of Vanguard's style partials, and its references to their members are prefixed, so the
 * consumer's file gets the partial's own mixin and nothing else of Vanguard's (no global `$x2`, `card-surface`, …).
 */
export const scssPartialSource = (root, file) => {
  const styles = VANGUARD_STYLES.map((name) => fs.readFileSync(path.join(root, 'src/styles', name), 'utf8')).join('\n');
  const variables = new Set([...styles.matchAll(/^\$([\w-]+)\s*:/gm)].map(([, name]) => name));
  const mixins = new Set([...styles.matchAll(/@mixin\s+([\w-]+)/g)].map(([, name]) => name));
  const body = fs
    .readFileSync(path.join(root, file), 'utf8')
    .replace(/^@import\s+["']@styles\/[^"']+["'];\s*\n/gm, '')
    .replace(/\$([\w-]+)(?![\w-])/g, (match, name) => (variables.has(name) ? `vg.$${name}` : match))
    .replace(/@include\s+([\w-]+)(?![\w-])/g, (match, name) => (mixins.has(name) ? `@include vg.${name}` : match));
  return `@use "./_vanguard-styles/design-language" as vg;\n${body}`;
};

export const writeScssPartial = (root, file, out = path.join(root, 'dist/subpaths')) => {
  const target = path.join(out, file.replace(/^src\//, ''));
  const styles = path.join(path.dirname(target), '_vanguard-styles');
  fs.mkdirSync(styles, { recursive: true });
  for (const name of VANGUARD_STYLES) fs.copyFileSync(path.join(root, 'src/styles', name), path.join(styles, name));
  fs.writeFileSync(target, scssPartialSource(root, file));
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
