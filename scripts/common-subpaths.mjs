#!/usr/bin/env node
/**
 * 5.0 export wiring for `common` (G1 plan, applied after G3's config-engine merge; this file touches no G3 file):
 * 1. every src/common/<Name> component directory gets the subpath `@rankingcoach/vanguard/common/<Name>`;
 * 2. a name that is both src/common/<Name> and src/core/<Name> (e.g. PageSection) is subpath-only: src/index.ts never
 *    re-exports that common directory;
 * 3. src/index-wordpress.ts keeps exactly its 4.0 export statements (scripts/wordpress-4.0-exports.json, from tag
 *    v4.0.0-release-ui-sdk.840);
 * 4. the entry-point counts the package specs pin live in one place: scripts/entry-counts.json.
 *
 * Usage: node scripts/common-subpaths.mjs --print-exports [root]   package.json `exports` entries for ./common/<Name>
 *        node scripts/common-subpaths.mjs --print-entries [root]   vite lib `entry` additions for the same
 *        node scripts/common-subpaths.mjs --pin-wordpress <file>    print a WordPress entry's export statements
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ENTRY_FILES = ['index.ts', 'index.tsx'];

const dirsOf = (dir) =>
  fs.existsSync(dir)
    ? fs
        .readdirSync(dir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
    : [];

/** The component file of src/common/<Name>: <Name>.tsx/.ts or an index, else null (not a component directory). */
const entryOf = (root, name) => {
  for (const file of [`${name}.tsx`, `${name}.ts`, ...ENTRY_FILES]) {
    if (fs.existsSync(path.join(root, 'src/common', name, file))) return `src/common/${name}/${file}`;
  }
  return null;
};

/** One `./common/<Name>` subpath per src/common component directory, sorted by name. */
export const commonSubpathPlan = (root) => {
  const core = new Set(dirsOf(path.join(root, 'src/core')));
  return dirsOf(path.join(root, 'src/common'))
    .map((name) => ({ name, subpath: `./common/${name}`, entry: entryOf(root, name), clashesWithCore: core.has(name) }))
    .filter((item) => item.entry)
    .sort((a, b) => a.name.localeCompare(b.name));
};

/** Clashing common directories that src/index.ts still re-exports (must be none). */
export const rootIndexClashes = (root) => {
  const index = fs.readFileSync(path.join(root, 'src/index.ts'), 'utf8');
  return commonSubpathPlan(root)
    .filter(({ name, clashesWithCore }) => clashesWithCore && index.includes(`'./common/${name}/`))
    .map(({ name }) => name);
};

/** A WordPress entry's export statements, comments dropped and whitespace collapsed, in source order. */
export const exportStatements = (source) =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1')
    .split(';')
    .map((statement) => statement.replace(/\s+/g, ' ').trim())
    .filter((statement) => statement.startsWith('export '));

export const wordpressDrift = (root) => {
  const pinned = JSON.parse(fs.readFileSync(path.join(root, 'scripts/wordpress-4.0-exports.json'), 'utf8'));
  const current = exportStatements(fs.readFileSync(path.join(root, 'src/index-wordpress.ts'), 'utf8'));
  return { added: current.filter((s) => !pinned.includes(s)), removed: pinned.filter((s) => !current.includes(s)) };
};

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [flag, arg] = process.argv.slice(2);
  const root = path.resolve(arg ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
  if (flag === '--pin-wordpress') {
    console.log(JSON.stringify(exportStatements(fs.readFileSync(arg, 'utf8')), null, 2));
  } else if (flag === '--print-exports') {
    const entries = Object.fromEntries(
      commonSubpathPlan(root).map(({ name, subpath }) => [
        subpath,
        { types: `./dist/subpaths/common/${name}.d.ts`, import: `./dist/subpaths/common/${name}.js` },
      ]),
    );
    console.log(JSON.stringify(entries, null, 2));
  } else if (flag === '--print-entries') {
    console.log(JSON.stringify(Object.fromEntries(commonSubpathPlan(root).map(({ name, entry }) => [`common/${name}`, entry])), null, 2));
  } else {
    console.error('usage: common-subpaths.mjs --print-exports|--print-entries [root] | --pin-wordpress <file>');
    process.exit(2);
  }
}
