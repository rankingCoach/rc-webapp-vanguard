import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createFilter, normalizePath } from 'vite';

type Rule = (id: string) => boolean;

/** A package.json `sideEffects` value as Vite's resolver reads it; absent means Rollup's default (side effects). */
const packageRule = (dir: string, sideEffects: unknown): Rule => {
  if (typeof sideEffects === 'boolean') return () => sideEffects;
  if (!Array.isArray(sideEffects)) return () => true;
  if (sideEffects.length === 0) return () => false;
  const declared = createFilter(
    sideEffects.map((pattern: string) => (pattern.includes('/') ? pattern : `**/${pattern}`)),
    null,
    { resolve: dir },
  );
  return (id) => declared(id);
};

const readSideEffects = (dir: string): unknown => {
  try {
    return (JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { sideEffects?: unknown }).sideEffects;
  } catch {
    return undefined;
  }
};

/** `/x/node_modules/@scope/name/lib/a.js` → `/x/node_modules/@scope/name`. */
const dependencyDir = (id: string): string | undefined => {
  const at = id.lastIndexOf('/node_modules/');
  if (at < 0) return undefined;
  const start = at + '/node_modules/'.length;
  const segments = id.slice(start).split('/');
  const depth = segments[0].startsWith('@') ? 2 : 1;
  if (segments.length <= depth) return undefined;
  return id.slice(0, start) + segments.slice(0, depth).join('/');
};

/**
 * Rollup's `treeshake.moduleSideEffects`: every module gets the `sideEffects` rule of the package it belongs to, the
 * way Vite applies it to a bare import. Vite attaches a flag only to some resolutions: `@vanguard/...`
 * (vite-tsconfig-paths) and absolute ids, which include every lib entry, get none, and a relative import inside a
 * dependency reads the nearest package.json (entities/lib/esm/package.json has no `sideEffects`). Rollup keeps the flag
 * of whichever resolution reaches a module first, so the emitted imports (order, side-effect-only imports) changed
 * between builds of the same commit. With this rule an unflagged resolution agrees with the flagged one. The package's
 * own modules follow the root package.json; dependencies their package root's package.json; virtual and external ids
 * keep Rollup's default.
 */
export const declaredModuleSideEffects = (root: string) => {
  const { sideEffects } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { sideEffects?: unknown };
  if (!Array.isArray(sideEffects)) throw new Error('package.json sideEffects: expected an array of patterns');
  const own = `${normalizePath(root)}/`;
  const ownRule = packageRule(normalizePath(root), sideEffects);
  const dependencyRules = new Map<string, Rule>();
  return (id: string, external: boolean) => {
    if (external || !id.startsWith('/')) return true;
    const file = id.split('?')[0];
    const dir = dependencyDir(file);
    if (dir === undefined) return file.startsWith(own) ? ownRule(file) : true;
    let rule = dependencyRules.get(dir);
    if (!rule) {
      rule = packageRule(dir, readSideEffects(dir));
      dependencyRules.set(dir, rule);
    }
    return rule(file);
  };
};
