#!/usr/bin/env node
/**
 * Redux removal gate (owner priority 2026-11-29, Option A): no Redux package is imported by the shipped code or
 * installed with it. A "Redux package" is any package whose name matches /(^|[-/@])redux/ (react-redux,
 * @reduxjs/toolkit, redux, redux-persist, redux-logger, ...; watchdog 2026-12-03: redux-logger was still a dependency).
 * 1. No .js/.mjs/.cjs file of dist/ or dist-wordpress/ imports one (static `from`, side-effect `import`, dynamic
 *    `import()` or `require()`).
 * 2. No .d.ts file imports one either (public types are local structural types the real ones are assignable to).
 * 3. package.json lists none in dependencies or peerDependencies (devDependencies are fine: tests and the app shell).
 *
 * Usage: node scripts/check-no-redux-runtime.mjs [packageRoot]   (default: cwd; packageRoot holds package.json, dist/,
 * dist-wordpress/). Exit 1 on any hit.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] ?? process.cwd());
const isRedux = (name) => /(^|[-/@])redux/.test(name);
// A bare package specifier (scoped or not) whose package name mentions redux; relative chunks start with '.'.
const spec = String.raw`["'\`]((?:@[^/"'\`.][^/"'\`]*\/)?[^/"'\`.][^/"'\`]*)(\/[^"'\`]*)?["'\`]`;
const IMPORT = new RegExp(String.raw`(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)` + spec, 'g');

const walk = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const full = path.join(dir, e.name);
        return e.isDirectory() ? walk(full) : [full];
      })
    : [];

let runtimeHits = 0;
let typeHits = 0;
for (const bundle of ['dist', 'dist-wordpress']) {
  const files = walk(path.join(root, bundle));
  if (files.length === 0) {
    console.error(`missing ${bundle}/ under ${root}`);
    process.exit(2);
  }
  for (const file of files) {
    const isTypes = file.endsWith('.d.ts');
    if (!isTypes && !/\.(m|c)?js$/.test(file)) continue;
    const found = [...fs.readFileSync(file, 'utf8').matchAll(IMPORT)]
      .filter((m) => isRedux(m[1]))
      .map((m) => m[1] + (m[2] ?? ''));
    if (found.length === 0) continue;
    if (isTypes) typeHits += 1;
    else runtimeHits += 1;
    if (runtimeHits + typeHits <= 40) console.log(`${path.relative(root, file)}: ${[...new Set(found)].join(', ')}`);
  }
}
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const declared = ['dependencies', 'peerDependencies'].flatMap((key) =>
  Object.keys(pkg[key] ?? {})
    .filter((name) => isRedux(name))
    .map((name) => `${key}.${name}`),
);
console.log(`runtime files importing Redux packages: ${runtimeHits}`);
console.log(`.d.ts files importing Redux packages: ${typeHits}`);
console.log(`package.json Redux entries in dependencies/peerDependencies: ${declared.length ? declared.join(', ') : 0}`);
process.exit(runtimeHits === 0 && typeHits === 0 && declared.length === 0 ? 0 : 1);
