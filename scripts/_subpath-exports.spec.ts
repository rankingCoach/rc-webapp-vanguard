import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { barrelMap, subpathPlan } from './build-subpaths.mjs';
import { commonExports, commonSubpathPlan, scssSubpaths } from './common-subpaths.mjs';
import counts from './entry-counts.json' with { type: 'json' };

/**
 * Entry points (arch stream step 2, review row 18), additive: one explicit subpath per exported component directory
 * of src/index.ts (`@rankingcoach/vanguard/<Dir>`), next to the unchanged root barrel and `./style.css`. No `./dist/*`
 * wildcard (G5, 5.0: exports closed; scripts/_exports-closed.spec.ts).
 * No wildcard subpath is added (D12 keeps those removed). The built forwarders are checked against the built barrel.
 */
// VG_SUBPATHS_ROOT: check another built root (e.g. an unpacked tarball with this package.json), as _package-exports does.
const root = process.env.VG_SUBPATHS_ROOT ?? path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const plan: { dir: string; name: string }[] = subpathPlan(root);

describe('subpath exports', () => {
  test('one explicit subpath per exported component directory, pointing at its forwarders', () => {
    // root component directories + `./config` (.vanguard config engine, 5.0); the count lives in entry-counts.json
    expect(plan.length).toBe(counts.rootSubpaths);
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
    // the layered variant for hosts with layered CSS (plan 05 §3 step 4, scripts/layer-css.mjs)
    expect(pkg.exports['./style.layered.css']).toBe('./dist/vanguard.layered.css');
    expect(pkg.exports['./dist/*']).toBeUndefined();
    const wildcards = Object.keys(pkg.exports).filter((k) => k.includes('*'));
    expect(wildcards).toEqual([]);
    const subpaths = Object.keys(pkg.exports).filter((k) => !['.', './style.css', './style.layered.css', './package.json'].includes(k));
    expect(subpaths.sort()).toEqual([...plan.map((p) => `./${p.name}`), ...Object.keys(commonExports(root))].sort());
    for (const [key, value] of Object.entries(commonExports(root))) expect(pkg.exports[key], key).toEqual(value);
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

  // 5.0 `./common/<Name>`: every forwarder line points at an emitted file and at its declaration.
  test.skipIf(!built)('each built common forwarder re-exports existing files and declarations', () => {
    for (const { name, scss } of commonSubpathPlan(root) as { name: string; scss: string | null }[]) {
      if (scss) continue;
      for (const ext of ['js', 'd.ts']) {
        const file = path.join(root, `dist/subpaths/common/${name}.${ext}`);
        const targets = [...fs.readFileSync(file, 'utf8').matchAll(/from '([^']+)'/g)].map(([, from]) => from);
        expect(targets.length, `${name}.${ext}`).toBeGreaterThan(0);
        for (const from of targets) {
          const target = path.resolve(path.dirname(file), ext === 'js' ? from : `${from}.d.ts`);
          expect(fs.existsSync(target), `${name}.${ext} -> ${from}`).toBe(true);
        }
      }
    }
  });

  test.skipIf(!built)('each shipped CSS module is compiled (no Vanguard `@styles` import left)', () => {
    for (const { file } of scssSubpaths(root) as { file: string }[]) {
      const shipped = path.join(root, 'dist/subpaths', file.replace(/^src\//, ''));
      expect(fs.existsSync(shipped), file).toBe(true);
      expect(fs.readFileSync(shipped, 'utf8'), file).not.toMatch(/@(import|use)\b/);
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
