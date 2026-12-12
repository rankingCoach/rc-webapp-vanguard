import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createFilter, normalizePath } from 'vite';

/**
 * Rollup's `treeshake.moduleSideEffects` for this package: the package.json `sideEffects` rule, applied the way Vite's
 * resolver applies it. Vite attaches that flag only to relative imports; `@vanguard/...` (vite-tsconfig-paths) and
 * absolute ids, which include every lib entry, resolve without it, and Rollup then assumed side effects. Rollup keeps
 * the flag of whichever resolution reaches a module first, so the emitted imports (order, side-effect-only imports)
 * changed between builds of the same commit. With this rule every resolution agrees. Ids outside the package, in
 * node_modules or virtual keep Rollup's default; Vite and its plugins set those explicitly.
 */
export const declaredModuleSideEffects = (root: string) => {
  const { sideEffects } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { sideEffects?: unknown };
  if (!Array.isArray(sideEffects)) throw new Error('package.json sideEffects: expected an array of patterns');
  const declared = createFilter(
    sideEffects.map((pattern: string) => (pattern.includes('/') ? pattern : `**/${pattern}`)),
    null,
    { resolve: root },
  );
  const own = `${normalizePath(root)}/`;
  return (id: string, external: boolean) =>
    external || !id.startsWith(own) || id.includes('/node_modules/') ? true : declared(id);
};
