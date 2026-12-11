/**
 * One command after adding, moving or removing a src/common folder (or a root export directory):
 *   pnpm subpaths:sync
 * Rewrites package.json `exports` (root `./<Dir>` subpaths, `./common/<Name>` subpaths, shipped CSS modules) and the
 * subpath counts in scripts/entry-counts.json from the source tree. Commit both with the folder.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { subpathPlan } from './build-subpaths.mjs';
import { commonExports, commonSubpathPlan } from './common-subpaths.mjs';

const GENERATED = /^\.\/(common\/|[A-Z]|config$|helpers$|hooks$)/;

export const syncSubpaths = (root) => {
  const pkgFile = path.join(root, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
  const keep = Object.entries(pkg.exports).filter(([key]) => !GENERATED.test(key));
  const head = keep.filter(([key]) => key === '.' || key === './style.css');
  const tail = keep.filter(([key]) => key !== '.' && key !== './style.css');
  const root_ = Object.fromEntries(
    subpathPlan(root).map(({ name }) => [`./${name}`, { types: `./dist/subpaths/${name}.d.ts`, import: `./dist/subpaths/${name}.js` }]),
  );
  pkg.exports = { ...Object.fromEntries(head), ...root_, ...commonExports(root), ...Object.fromEntries(tail) };
  fs.writeFileSync(pkgFile, `${JSON.stringify(pkg, null, 2)}\n`);

  const countsFile = path.join(root, 'scripts/entry-counts.json');
  const counts = JSON.parse(fs.readFileSync(countsFile, 'utf8'));
  counts.commonSubpaths = commonSubpathPlan(root).length;
  counts.rootSubpaths = subpathPlan(root).length;
  fs.writeFileSync(countsFile, `${JSON.stringify(counts, null, 2)}\n`);
  return counts;
};

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
  console.log(syncSubpaths(root));
}
