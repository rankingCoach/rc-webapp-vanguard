/**
 * Facts about the package as it is built, for the generated agent surface (scripts/generate-agent-docs.mjs): the
 * skill, docs/llms.txt, the component pages and the MCP data all read them from here, so none of them states an
 * import path, a dependency or a version by hand.
 *
 * Sources, all in the package: package.json (`exports`, `peerDependencies`, `scripts`, `version`), src/index.ts (which
 * module each export comes from), src/tiers.json (tier of each folder), dist/ as built (forwarders, stylesheets,
 * declarations). A fact whose source does not exist is left out (null / empty), never guessed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCss, splitSelectors } from './agent-theme.mjs';
import { hostReach } from './layer-css.mjs';
import { isLookToken, lookTokenPrefixes } from './look-tokens.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PKG = '@rankingcoach/vanguard';

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const exists = (p) => fs.existsSync(p);

// `export { A, B as C } from './x';` and `export type { … } from './x';` (single quotes, as src/index.ts writes them).
const STATEMENT = /export\s+(type\s+)?\{([^}]*)\}\s+from\s+['"]([^'"]+)['"];/g;
// Same grouping as codemods/lib/subpath-plan.mjs: the directory a statement exports from, and its subpath name.
const COMPONENT_DIR = /^\.\/((?:core|common)\/[^/]+|vanguard-config(?=\/)|helpers(?=\/)|custom-hooks(?=\/)(?!\/use-ambient-active))/;
const GROUP_NAMES = { 'vanguard-config': 'config', helpers: 'helpers', 'custom-hooks': 'hooks' };

/** Value export name → module specifier of src/index.ts (`./core/Button`). Type-only exports are skipped. */
export const entryModules = (root = ROOT) => {
  const src = fs.readFileSync(path.join(root, 'src', 'index.ts'), 'utf8');
  const out = new Map();
  for (const [, typeOnly, body, mod] of src.matchAll(STATEMENT)) {
    if (typeOnly) continue;
    for (const raw of body.split(',').map((s) => s.trim()).filter(Boolean)) {
      if (raw.startsWith('type ')) continue;
      out.set(raw.split(/\s+as\s+/).pop().trim(), mod);
    }
  }
  return out;
};

/** The subpath key (`./Button`) an export is also reachable at, only when package.json `exports` has that key. */
const subpathOf = (mod, exportKeys) => {
  const dir = COMPONENT_DIR.exec(mod)?.[1];
  if (!dir) return null;
  const key = `./${GROUP_NAMES[dir] ?? dir.split('/')[1]}`;
  return exportKeys.has(key) ? key : null;
};

/** Tier of a module (src/tiers.json `folders`), and for shared files outside the folders its `shared` class. */
const tierOf = (mod, tiers) => {
  const rel = mod.replace(/^\.\//, '');
  const folder = /^(core|common)\/[^/]+/.exec(rel)?.[0] ?? (rel.startsWith('primitives/') ? rel.split('/').slice(0, 2).join('/') : null);
  if (folder && tiers?.folders?.[folder]) return { tier: tiers.folders[folder].tier };
  if (tiers?.shared) {
    const hit = Object.keys(tiers.shared).find((k) => k.replace(/\.(tsx?|jsx?)$/, '') === rel.replace(/\.(tsx?|jsx?)$/, '') || k.replace(/\/index\.(tsx?)$/, '') === rel);
    if (hit) return { shared: tiers.shared[hit] };
  }
  return {};
};

/** `dist/types/<module>.d.ts` (or its index.d.ts) when the build shipped it: the declaration an agent can open. */
const declarationOf = (mod, distDir) => {
  if (!distDir) return null;
  const base = path.join(distDir, 'types', mod.replace(/^\.\//, '').replace(/\.(tsx?|jsx?)$/, ''));
  for (const candidate of [`${base}.d.ts`, path.join(base, 'index.d.ts')]) {
    if (exists(candidate)) return `dist/${path.relative(distDir, candidate).split(path.sep).join('/')}`;
  }
  return null;
};

/** Import lines of one export: the root line always, the subpath line when `exports` has the key. */
export const importLines = (name, facts) => {
  const mod = facts.modules.get(name);
  const subpath = mod ? subpathOf(mod, facts.exportKeys) : null;
  return {
    root: `import { ${name} } from '${PKG}';`,
    ...(subpath ? { subpath: `${PKG}${subpath.slice(1)}`, subpathLine: `import { ${name} } from '${PKG}${subpath.slice(1)}';` } : {}),
  };
};

/** Everything the package says about one export: module, tier, import lines, declaration file. */
export const exportFacts = (name, facts) => {
  const mod = facts.modules.get(name);
  return {
    ...(mod ? tierOf(mod, facts.tiers) : {}),
    import: importLines(name, facts),
    ...(mod && declarationOf(mod, facts.distDir) ? { declaration: declarationOf(mod, facts.distDir) } : {}),
  };
};

/**
 * Selectors of a sheet's rules that reach the host's own markup, by lane P1's rule (scripts/layer-css.mjs `hostReach`,
 * which also decides what style.layered.css leaves out, so the skill and the sheet agree): a subject `html`, `body` or
 * `:root` that sets anything but custom properties, or a selector with no class, id or attribute (`h3`). Keyframe
 * steps are not rules of elements.
 */
export const hostReachingRules = (css) => {
  if (!css) return [];
  const found = new Set();
  const visit = (node) => {
    for (const child of node.nodes ?? []) {
      if (child.type === 'atrule' && /keyframes$/i.test(child.name)) continue;
      if (child.type === 'rule' && child.decls.length) {
        const props = child.decls.map((d) => d.prop);
        for (const s of splitSelectors(child.selector)) if (hostReach(s, props)) found.add(s);
      }
      visit(child);
    }
  };
  visit(parseCss(css));
  return [...found].sort();
};

const readText = (p) => (exists(p) ? fs.readFileSync(p, 'utf8') : null);

/** Stylesheet facts: the export key, the file, its layer statement and the rules that reach host markup. */
const sheetFacts = (key, pkg, resolve) => {
  const target = pkg.exports?.[key];
  if (typeof target !== 'string') return null;
  const file = resolve(target);
  const css = readText(file);
  if (css === null) return null;
  const layers = css.match(/@layer\s+([a-z0-9_.-]+(?:\s*,\s*[a-z0-9_.-]+)+)\s*;/i)?.[1]?.split(/\s*,\s*/) ?? null;
  return { key, specifier: `${PKG}${key.slice(1)}`, file: target.replace(/^\.\//, ''), path: file, layers, hostRules: hostReachingRules(css), lightDark: (css.match(/light-dark\(/g) ?? []).length };
};

/** Forwarders of dist/subpaths that start with a `'use client'` directive (Next.js client boundary). */
const useClientFacts = (pkg, resolve) => {
  const withDirective = [];
  let total = 0;
  for (const [key, target] of Object.entries(pkg.exports ?? {})) {
    const file = typeof target === 'object' ? target?.import : null;
    if (!file || !file.includes('/subpaths/')) continue;
    const code = readText(resolve(file));
    if (code === null) continue;
    total++;
    if (/^\s*(['"])use client\1;?/.test(code)) withDirective.push(key);
  }
  return { total, withDirective: withDirective.sort(), rootHasDirective: /^\s*(['"])use client\1/.test(readText(resolve('./dist/index.js')) ?? '') };
};

/** The host theme template (lane P1 of the fast track): an `exports` key naming it, else the file in the package. */
const hostThemeFacts = (pkg, root) => {
  const NAME = 'host-theme.template.css';
  for (const [key, target] of Object.entries(pkg.exports ?? {})) {
    if (typeof target === 'string' && path.basename(target) === NAME && exists(path.join(root, target)))
      return { specifier: `${PKG}${key.slice(1)}`, file: target.replace(/^\.\//, '') };
  }
  const shipped = (pkg.files ?? []).filter((f) => !f.startsWith('!'));
  for (const dir of ['', ...shipped]) {
    const candidate = path.join(root, dir, NAME);
    if (exists(candidate) && fs.statSync(candidate).isFile()) return { file: path.relative(root, candidate).split(path.sep).join('/') };
  }
  return null;
};

/**
 * All package facts. `distDir` defaults to <root>/dist; a missing dist gives no dist facts (no forwarders, sheets or
 * declarations), never invented ones.
 */
export const packageFacts = ({ root = ROOT, distDir } = {}) => {
  const pkg = readJson(path.join(root, 'package.json'));
  const dist = distDir ?? path.join(root, 'dist');
  const hasDist = exists(path.join(dist, 'index.js'));
  const tiersPath = path.join(root, 'src', 'tiers.json');
  // `./dist/…` targets of package.json resolve into distDir (a copy of a build can stand in for <root>/dist).
  const resolve = (target) => (target.startsWith('./dist/') ? path.join(dist, target.slice(7)) : path.join(root, target));
  return {
    name: pkg.name,
    version: pkg.version,
    pkg,
    exportKeys: new Set(Object.keys(pkg.exports ?? {})),
    peerDependencies: pkg.peerDependencies ?? {},
    dependencies: pkg.dependencies ?? {},
    installScripts: ['preinstall', 'install', 'postinstall'].filter((s) => pkg.scripts?.[s]),
    bin: pkg.bin ?? {},
    modules: entryModules(root),
    tiers: exists(tiersPath) ? readJson(tiersPath) : null,
    distDir: hasDist ? dist : null,
    sheets: {
      flat: sheetFacts('./style.css', pkg, resolve),
      layered: sheetFacts('./style.layered.css', pkg, resolve),
    },
    useClient: hasDist ? useClientFacts(pkg, resolve) : null,
    hostTheme: hostThemeFacts(pkg, root),
    configEntry: pkg.exports?.['./config'] ? `${PKG}/config` : null,
    wordpress: exists(path.join(root, 'dist-wordpress')) || (pkg.files ?? []).includes('dist-wordpress'),
  };
};

/**
 * The looks and the theme tokens, from the knobs registry and its generated TS (src/vanguard-config): the presets, the
 * DOM switch that selects a look, the host's colour-scheme switch, and the design-language role tokens (`--vgk-role-*`) with
 * their light and dark values of the default look. Null when the registry is not there.
 */
const plainCss = (v) => (typeof v === 'string' && !/#\{|\$[a-z]/i.test(v) ? v : null);

export const themeFacts = (root = ROOT) => {
  const dir = path.join(root, 'src', 'vanguard-config');
  const registryPath = path.join(dir, 'knobs.registry.json');
  if (!exists(registryPath)) return null;
  const registry = readJson(registryPath);
  const generated = readText(path.join(dir, 'knobs.generated.ts')) ?? '';
  const block = generated.split(/export const VANGUARD_PRESETS = \{/)[1]?.split(/\n\}\s*as const;/)[0] ?? '';
  const presets = [...block.matchAll(/^ {2}([A-Za-z]+): \{/gm)].map((m) => m[1]);
  const knobs = Array.isArray(registry.knobs) ? registry.knobs : Object.values(registry.knobs ?? {});
  const overlay = Object.values(registry.overlays ?? {}).find((o) => o && typeof o === 'object' && o.preset === 'default');
  const roles = knobs
    .filter((k) => k.kind === 'token' && isLookToken(k.var, lookTokenPrefixes(registry)))
    .map((k) => ({
      id: k.id,
      var: k.var,
      // The default look: its overlay column where the knob has one, else the design-language column it keeps. Dark:
      // with an overlay value, only its own dark pair (`defaultDarkFixed` or none: the same in both schemes); without
      // one, the design-language dark value unless the knob is `darkFixed`.
      light: plainCss(k.default ?? k.designLanguage),
      dark: plainCss(k.default !== undefined ? k.defaultDark : k.darkFixed !== undefined ? undefined : k.dark),
    }))
    .sort((a, b) => a.var.localeCompare(b.var, 'en'));
  const { $comment: _s, ...sw } = registry.switch ?? {};
  const { $comment: _c, ...scheme } = registry.scheme ?? {};
  // Co-brand variables (`cobrandVar`): a host theme variable some knobs read before their own value.
  const cobrand = new Map();
  for (const k of knobs) if (k.cobrandVar) cobrand.set(k.cobrandVar, [...(cobrand.get(k.cobrandVar) ?? []), k.var]);
  return {
    presets,
    switch: sw,
    defaultValue: overlay?.value ?? null,
    scheme,
    roles,
    cobrand: [...cobrand].sort((a, b) => a[0].localeCompare(b[0], 'en')).map(([v, readers]) => ({ var: v, readers })),
    knobCount: knobs.length,
  };
};
