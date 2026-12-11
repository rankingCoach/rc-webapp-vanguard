import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
// @ts-expect-error plain ESM build script, no declarations
import { barrelMap, subpathPlan } from './build-subpaths.mjs';

/**
 * Entry points (arch stream step 2, review row 18), additive: one explicit subpath per exported component directory
 * of src/index.ts (`@rankingcoach/vanguard/<Dir>`), next to the unchanged root barrel, `./style.css` and `./dist/*`.
 * No wildcard subpath is added (D12 keeps those removed). The built forwarders are checked against the built barrel.
 */
// VG_SUBPATHS_ROOT: check another built root (e.g. an unpacked tarball with this package.json), as _package-exports does.
const root = process.env.VG_SUBPATHS_ROOT ?? path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const plan: { dir: string; name: string }[] = subpathPlan(root);

describe('subpath exports', () => {
  test('one explicit subpath per exported component directory, pointing at its forwarders', () => {
    // 138 component directories + `./config` (.vanguard config engine, 5.0)
    expect(plan.length).toBe(139);
    for (const { name } of plan) {
      expect(pkg.exports[`./${name}`], name).toEqual({
        types: `./dist/subpaths/${name}.d.ts`,
        import: `./dist/subpaths/${name}.js`,
      });
    }
  });

  test('root entries are unchanged and no new wildcard appears', () => {
    expect(pkg.exports['.']).toEqual({
      types: './dist/types/index.d.ts',
      import: './dist/index.js',
      require: './dist/index.js',
    });
    expect(pkg.exports['./style.css']).toBe('./dist/vanguard.css');
    expect(pkg.exports['./dist/*']).toBe('./dist/*');
    const wildcards = Object.keys(pkg.exports).filter((k) => k.includes('*'));
    expect(wildcards).toEqual(['./dist/*']);
    const subpaths = Object.keys(pkg.exports).filter((k) => !['.', './style.css', './dist/*', './package.json'].includes(k));
    expect(subpaths.sort()).toEqual(plan.map((p) => `./${p.name}`).sort());
  });

  const built = fs.existsSync(path.join(root, 'dist/index.js')) && fs.existsSync(path.join(root, 'dist/subpaths'));
  // Static (Node has no DOM to evaluate the runtime): the forwarder's names and source chunks equal the root barrel's.
  // Evaluating them is the package-fixture consumer smoke's job (jsdom).
  test.skipIf(!built)('each built forwarder re-exports, from the same chunk, exactly what the root barrel exports for it', () => {
    const map: Map<string, { chunk: string; imported: string }> = barrelMap(root);
    for (const { name, values } of subpathPlan(root) as { name: string; values: string[] }[]) {
      const js = fs.readFileSync(path.join(root, `dist/subpaths/${name}.js`), 'utf8');
      const found = new Map<string, string>();
      for (const [, specs, from] of js.matchAll(/export \{ ([^}]*) \} from '([^']+)';/g)) {
        for (const spec of specs.split(', ')) {
          const [imported, as = imported] = spec.split(' as ');
          found.set(as, `${from}#${imported}`);
        }
      }
      expect([...found.keys()].sort(), name).toEqual([...values].sort());
      for (const value of values) {
        const hit = map.get(value);
        expect(found.get(value), `${name}.${value}`).toBe(hit ? `.${hit.chunk}#${hit.imported}` : `../index.js#${value}`);
      }
      expect(fs.existsSync(path.join(root, `dist/subpaths/${name}.d.ts`)), `${name}.d.ts`).toBe(true);
    }
  });

  // Watchdog ruling (d): the frozen `_*.monolith.reference.tsx` copies are test-only; no built file may carry one.
  test.skipIf(!built)('no dist file contains a monolith reference', () => {
    const files = fs.readdirSync(path.join(root, 'dist'), { recursive: true, encoding: 'utf8' });
    const hits = files.filter((file) => {
      const full = path.join(root, 'dist', file);
      return file.includes('monolith.reference') || (fs.statSync(full).isFile() && fs.readFileSync(full, 'utf8').includes('monolith.reference'));
    });
    expect(hits).toEqual([]);
  });
});
