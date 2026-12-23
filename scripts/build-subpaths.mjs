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
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sass from 'sass';
import { parseAst } from 'vite';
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
  const count = plan.length + writeCommonSubpaths(root);
  // Plan 06 §5: the forwarders that export a component or a hook become client boundaries (below).
  markClientBoundaries(root);
  return count;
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

const VANGUARD_STYLES = ['_spacings.scss', '_surfaces.scss', '_shared-mixins.scss', '_design-language.scss'];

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

/**
 * Plan 06 §5 items 1 and 2 (fast track F1a): client boundaries for React Server Components hosts (Next.js App Router).
 *
 * A dist/subpaths forwarder that exports a component or a hook starts with `'use client';`, so a server component can
 * import it (Dineful finding F8: without it the server graph evaluates Vanguard against the server React). Only the
 * file a server component imports needs the directive; the chunks it re-exports stay as they are. A boundary names its
 * exports: its `export * from` lines (the `./common/*` forwarders) become `export { … } from` lines with exactly the
 * names the emitted file exports (Next.js rejects `export *` in a client boundary). `./helpers`, `./config` and
 * every forwarder without a component or a hook get nothing; the root barrel is not a forwarder and gets nothing.
 *
 * "Component or hook" is read from the forwarder's shipped declaration (dist/subpaths/<name>.d.ts), per value export:
 *   hook       a function whose name starts with `use` and a capital or digit;
 *   component  a React component type (ExoticComponent, FC, ComponentType, ComponentClass, a React.Component class), a
 *              function named like a component (its own name, or its declared name for `default`) that returns a
 *              React element or node, or a plain object of such components (compound parts such as `Tooltip.Root`).
 * Everything else (constants, enums, services, helpers, contexts) is "other".
 */
export const USE_CLIENT = "'use client';";

const REACT_COMPONENT_TYPE = /ExoticComponent|FunctionComponent|\bFC<|ComponentType<|ComponentClass</;
const REACT_RENDER_RESULT = /\b(Element|ReactElement|ReactNode|ReactPortal)\b/;

/** The names an emitted ES module exports (rollup's parser, as re-exported by vite). */
export const chunkExportNames = (file) => {
  const names = [];
  for (const node of parseAst(fs.readFileSync(file, 'utf8')).body) {
    if (node.type === 'ExportAllDeclaration') throw new Error(`${file}: \`export *\` in an emitted chunk is not supported`);
    if (node.type === 'ExportDefaultDeclaration') names.push('default');
    if (node.type !== 'ExportNamedDeclaration') continue;
    for (const spec of node.specifiers) names.push(spec.exported.name ?? spec.exported.value);
    const decl = node.declaration;
    if (decl?.id) names.push(decl.id.name);
    for (const d of decl?.declarations ?? []) {
      if (d.id.type !== 'Identifier') throw new Error(`${file}: destructured export declaration is not supported`);
      names.push(d.id.name);
    }
  }
  return names;
};

/** Every runtime forwarder under `subpaths`: `<rel>` (posix, no extension) for each `<rel>.js`. */
export const forwarderNames = (subpaths) => {
  const found = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (entry.name.endsWith('.js')) found.push(path.relative(subpaths, file).slice(0, -3).split(path.sep).join('/'));
    }
  };
  walk(subpaths);
  return found.sort();
};

/**
 * Kind of every value export of every forwarder: Map<name, Map<exportName, 'component' | 'hook' | 'other'>>, from
 * `<subpaths>/<name>.d.ts`. `root` is the package root whose node_modules resolve `react` and `typescript5`.
 */
export const classifyForwarders = (root, subpaths, names) => {
  const ts = createRequire(path.join(root, 'package.json'))('typescript5');
  const files = names.map((name) => path.join(subpaths, `${name}.d.ts`));
  const program = ts.createProgram(files, {
    noEmit: true,
    skipLibCheck: true,
    strict: true,
    jsx: ts.JsxEmit.ReactJSX,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ES2022,
    types: [],
  });
  const checker = program.getTypeChecker();
  const rendersReact = (type) =>
    type.getCallSignatures().some((s) => REACT_RENDER_RESULT.test(checker.typeToString(s.getReturnType())));
  const isComponentType = (name, type) =>
    REACT_COMPONENT_TYPE.test(checker.typeToString(type)) || (/^[A-Z]/.test(name) && rendersReact(type));
  const kindOf = (exportName, exported) => {
    const symbol = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
    if (!(symbol.flags & ts.SymbolFlags.Value)) return null;
    const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0];
    if (!declaration) return 'other';
    // `export default function Portal` / `export default StatusPill`: the declared name, not `default`
    const name = exportName === 'default' ? (ts.getNameOfDeclaration(declaration)?.getText() ?? symbol.name) : exportName;
    const type = checker.getTypeOfSymbolAtLocation(symbol, declaration);
    if (/^use[A-Z0-9]/.test(name) && type.getCallSignatures().length) return 'hook';
    if (symbol.flags & ts.SymbolFlags.Class) {
      const bases = (checker.getBaseTypes(checker.getDeclaredTypeOfSymbol(symbol)) ?? []).map((t) => checker.typeToString(t));
      return bases.some((b) => /\b(Pure)?Component</.test(b)) ? 'component' : 'other';
    }
    if (isComponentType(name, type)) return 'component';
    // compound parts: a plain object (no call signature) whose capitalised members are components
    if (!type.getCallSignatures().length && /^[A-Z]/.test(name)) {
      const parts = type.getProperties().filter((p) => /^[A-Z]/.test(p.name));
      const components = parts.filter((p) => isComponentType(p.name, checker.getTypeOfSymbolAtLocation(p, declaration)));
      if (parts.length && components.length === parts.length) return 'component';
    }
    return 'other';
  };
  const result = new Map();
  names.forEach((name, i) => {
    const source = program.getSourceFile(files[i]);
    const module = source && checker.getSymbolAtLocation(source);
    const kinds = new Map();
    for (const exported of module ? checker.getExportsOfModule(module) : []) {
      const kind = kindOf(exported.name, exported);
      if (kind) kinds.set(exported.name, kind);
    }
    result.set(name, kinds);
  });
  return result;
};

export const isClientKinds = (kinds) => [...(kinds?.values() ?? [])].some((k) => k === 'component' || k === 'hook');

/** Rewrites a forwarder's `export * from '<file>'` lines to the names the emitted file exports (never `default`). */
export const nameStarExports = (forwarder, source) => {
  const seen = new Map();
  const lines = source.trimEnd().split('\n').map((line) => {
    const star = /^export \* from '([^']+)';$/.exec(line);
    const named = /^export \{ ([^}]*) \} from '([^']+)';$/.exec(line);
    const from = star?.[1] ?? named?.[2];
    if (!star && !named) throw new Error(`${forwarder}: unexpected forwarder line ${line}`);
    const names = star
      ? chunkExportNames(path.resolve(path.dirname(forwarder), from)).filter((n) => n !== 'default')
      : named[1].split(', ').map((spec) => spec.split(' as ').pop());
    for (const n of names) {
      if (seen.has(n)) throw new Error(`${forwarder}: ${n} is exported from both ${seen.get(n)} and ${from}`);
      seen.set(n, from);
    }
    return star ? `export ${names.length ? `{ ${names.join(', ')} }` : '{}'} from '${from}';` : line;
  });
  return `${lines.join('\n')}\n`;
};

/** Prepends the directive to every forwarder of `<root>/dist/subpaths` that exports a component or a hook. */
export const markClientBoundaries = (root) => {
  const subpaths = path.join(root, 'dist/subpaths');
  const names = forwarderNames(subpaths);
  const kinds = classifyForwarders(root, subpaths, names);
  let marked = 0;
  for (const name of names) {
    if (!kinds.get(name)?.size) throw new Error(`dist/subpaths/${name}: no value export found in its declaration`);
    if (!isClientKinds(kinds.get(name))) continue;
    const file = path.join(subpaths, `${name}.js`);
    fs.writeFileSync(file, `${USE_CLIENT}\n${nameStarExports(file, fs.readFileSync(file, 'utf8'))}`);
    marked += 1;
  }
  return { forwarders: names.length, marked };
};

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
