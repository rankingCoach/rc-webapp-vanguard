#!/usr/bin/env node
/**
 * moment removal gate (owner 2026-12-04: "we have both moment and date-fns, should go with date-fns only"): no moment
 * package is imported, bundled, declared or installed with the package. A "moment package" is any package whose name
 * matches /(^|[-/@])moment/ (moment, moment-timezone, react-moment, @scope/moment-*), as the Redux gate does.
 * 1. No .js/.mjs/.cjs file of dist/ or dist-wordpress/ imports one (static `from`, side-effect `import`, dynamic
 *    `import()` or `require()`).
 * 2. No .d.ts file imports one, in a type position (`import("…")`) included, nor references it with
 *    `/// <reference types="…" />` (public types use `MomentLike`, a local structural type a Moment is
 *    assignable to).
 * 3. No bundled copy, by content: no runtime file carries either of two independent moment source strings (the
 *    createFromInputFallback deprecation and the defineLocale deprecation). Extra: no `index-moment.js` /
 *    `index-moment-<hash>.js` chunk (`index-moment.config.js` is the MOMENT_DAY_OF_WEEK_START constant, not moment).
 * 4. package.json lists none in dependencies, peerDependencies, optionalDependencies, bundledDependencies or
 *    bundleDependencies (devDependencies are fine: the differential specs compare against moment).
 * 5. With --installed <dir>...: no moment package is installed (at any depth) in <dir>/node_modules, e.g. the
 *    package-fixture consumer installs, so a remaining runtime dependency cannot pull moment in transitively.
 *
 * Usage: node scripts/check-no-moment-runtime.mjs [packageRoot]   (default: cwd; packageRoot holds package.json, dist/,
 *        dist-wordpress/). Exit 1 on any hit, 2 on a missing bundle.
 *        node scripts/check-no-moment-runtime.mjs --installed <consumerDir>...   Exit 1 on any hit, 2 on a missing
 *        node_modules.
 */
import fs from 'node:fs';
import path from 'node:path';

const isMoment = (name) => /(^|[-/@])moment/.test(name);
// A bare package specifier (scoped or not); relative chunks start with '.'.
const spec = String.raw`["'\`]((?:@[^/"'\`.][^/"'\`]*\/)?[^/"'\`.][^/"'\`]*)(\/[^"'\`]*)?["'\`]`;
const IMPORT = new RegExp(String.raw`(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)` + spec, 'g');
const REFERENCE = /\/\/\/\s*<reference\s+types\s*=\s*["']([^"']+)["']/g;
/** Two independent moment 2.x source strings: the parse fallback and the locale-definition path. */
const SIGNATURES = [
  'moment construction falls back to js Date()',
  'use moment.updateLocale(localeName, config) to change',
];

const walk = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const full = path.join(dir, e.name);
        return e.isDirectory() ? walk(full) : [full];
      })
    : [];

if (process.argv[2] === '--installed') {
  const dirs = process.argv.slice(3);
  if (dirs.length === 0) {
    console.error('--installed needs at least one consumer directory');
    process.exit(2);
  }
  // Package directories only (node_modules/<name>, node_modules/@scope/<name>, nested node_modules), not their files.
  const installed = (nm, base) =>
    fs.readdirSync(nm, { withFileTypes: true }).flatMap((e) => {
      if (!e.isDirectory() || e.name.startsWith('.')) return [];
      const full = path.join(nm, e.name);
      const pkgs = e.name.startsWith('@')
        ? fs
            .readdirSync(full, { withFileTypes: true })
            .filter((s) => s.isDirectory())
            .map((s) => [`${e.name}/${s.name}`, path.join(full, s.name)])
        : [[e.name, full]];
      return pkgs.flatMap(([name, dir]) => {
        const nested = path.join(dir, 'node_modules');
        const here = isMoment(name) ? [path.relative(base, dir)] : [];
        return [...here, ...(fs.existsSync(nested) ? installed(nested, base) : [])];
      });
    });
  let total = 0;
  for (const dir of dirs) {
    const nm = path.join(dir, 'node_modules');
    if (!fs.existsSync(nm)) {
      console.error(`missing node_modules/ under ${dir}`);
      process.exit(2);
    }
    const found = installed(nm, dir);
    total += found.length;
    for (const f of found.slice(0, 40)) console.log(`installed  ${f}`);
    console.log(`${dir}: installed moment packages: ${found.length}`);
  }
  process.exit(total === 0 ? 0 : 1);
}

const root = path.resolve(process.argv[2] ?? process.cwd());
const hits = { runtime: [], types: [], bundled: [] };
for (const bundle of ['dist', 'dist-wordpress']) {
  const files = walk(path.join(root, bundle));
  if (files.length === 0) {
    console.error(`missing ${bundle}/ under ${root}`);
    process.exit(2);
  }
  for (const file of files) {
    const rel = path.relative(root, file);
    const isTypes = file.endsWith('.d.ts');
    if (/(^|\/)index-moment(-[A-Za-z0-9_]+)?\.js$/.test(rel)) hits.bundled.push(`${rel} (moment chunk)`);
    if (!isTypes && !/\.(m|c)?js$/.test(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    const found = [...text.matchAll(IMPORT)].filter((m) => isMoment(m[1])).map((m) => m[1] + (m[2] ?? ''));
    if (isTypes) {
      for (const m of text.matchAll(REFERENCE)) if (isMoment(m[1])) found.push(`reference ${m[1]}`);
    }
    if (found.length) (isTypes ? hits.types : hits.runtime).push(`${rel}: ${[...new Set(found)].join(', ')}`);
    if (!isTypes) {
      for (const [i, s] of SIGNATURES.entries()) {
        if (text.includes(s)) hits.bundled.push(`${rel} (moment source ${i + 1})`);
      }
    }
  }
}
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const KEYS = ['dependencies', 'peerDependencies', 'optionalDependencies', 'bundledDependencies', 'bundleDependencies'];
const declared = KEYS.flatMap((key) => {
  const value = pkg[key];
  const names = Array.isArray(value) ? value : Object.keys(value && typeof value === 'object' ? value : {});
  return names.filter((name) => isMoment(name)).map((name) => `${key}.${name}`);
});
for (const [kind, list] of Object.entries(hits)) for (const line of list.slice(0, 40)) console.log(`${kind}  ${line}`);
console.log(`runtime files importing moment packages: ${hits.runtime.length}`);
console.log(`.d.ts files importing or referencing moment packages: ${hits.types.length}`);
console.log(`bundled moment copies: ${new Set(hits.bundled.map((h) => h.split(' (')[0])).size}`);
console.log(`package.json moment entries in ${KEYS.join('/')}: ${declared.length ? declared.join(', ') : 0}`);
const total = hits.runtime.length + hits.types.length + hits.bundled.length + declared.length;
process.exit(total === 0 ? 0 : 1);
