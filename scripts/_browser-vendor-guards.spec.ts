import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { browserVendorGuards } from '../config/browser-vendor-guards';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const vendors = [
  ['lottie-web/build/player/lottie_light.js', /typeof document !== "undefined" && typeof navigator !== "undefined"/],
  ['apexcharts/dist/apexcharts.common.js', /typeof window==="undefined"\)return/],
  ['react-apexcharts/dist/react-apexcharts.min.js', /typeof window!=="undefined"\)window.ApexCharts/],
] as const;

const startBuild = () => {
  const hooks = browserVendorGuards(root) as unknown as {
    buildStart(): void;
    transform(code: string, id: string): { code: string } | null;
    buildEnd(error?: Error): void;
  };
  hooks.buildStart();
  return hooks;
};

describe('browser vendor guards', () => {
  test('keeps exactly one guard per vendor when Rollup reuses a build cache', async () => {
    const { rollup } = createRequire(require.resolve('vite'))('rollup') as typeof import('rollup');
    const entry = '\0vendor-guard-fixture';
    const files = vendors.map(([file]) => require.resolve(file));
    let imports = files;
    let entryTransforms = 0;
    const plugins = [
      browserVendorGuards(root),
      {
        name: 'vendor-guard-fixture',
        resolveId: (id: string) => id === entry ? id : null,
        load: (id: string) => id === entry ? imports.map((file) => `import ${JSON.stringify(file)};`).join('\n') : null,
        transform(code: string, id: string) {
          if (id === entry) entryTransforms += 1;
          // The real build wraps the guarded vendor files in a CommonJS factory.
          return files.includes(id) ? `(function () {\n${code}\n})();` : null;
        },
      },
    ];
    const first = await rollup({ input: entry, plugins, treeshake: false });
    try {
      const { output: [fresh] } = await first.generate({ format: 'es' });
      const second = await rollup({ input: entry, plugins, treeshake: false, cache: first.cache });
      try {
        const { output: [chunk] } = await second.generate({ format: 'es' });
        expect(entryTransforms).toBe(1);
        expect(chunk.code).toBe(fresh.code);
        for (const [, guard] of vendors) expect(chunk.code.match(new RegExp(guard, 'g'))).toHaveLength(1);
        imports = files.slice(1);
        await expect(rollup({ input: entry, plugins, treeshake: false, cache: second.cache })).rejects.toThrow(
          'lottie-web@5.9.6: expected 1 patch, applied 0',
        );
      } finally {
        await second.close();
      }
    } finally {
      await first.close();
    }
  });

  test.each(['?v=fixture', '?commonjs-entry'])('patches each vendor with a %s module ID', (query) => {
    const hooks = startBuild();
    for (const [file, guard] of vendors) {
      const id = require.resolve(file);
      expect(hooks.transform(readFileSync(id, 'utf8'), `${id}${query}`)?.code).toMatch(guard);
    }
    expect(() => hooks.buildEnd()).not.toThrow();
  });

  test.each([0, 2])('rejects a build with %s applied ApexCharts patches', (count) => {
    const hooks = startBuild();
    for (const [file] of vendors) {
      const id = require.resolve(file);
      const copies = file.startsWith('apexcharts/') ? count : 1;
      for (let copy = 0; copy < copies; copy++) hooks.transform(readFileSync(id, 'utf8'), id);
    }
    expect(() => hooks.buildEnd()).toThrow(`apexcharts@3.35.3: expected 1 patch, applied ${count}`);
  });

  test('rejects an unreviewed vendor upgrade', () => {
    const fixture = mkdtempSync(join(tmpdir(), 'vg-vendor-version-'));
    try {
      const vendor = join(fixture, 'node_modules/lottie-web');
      mkdirSync(vendor, { recursive: true });
      writeFileSync(join(vendor, 'package.json'), '{"version":"6.0.0"}');
      const plugin = browserVendorGuards(fixture) as unknown as ReturnType<typeof startBuild>;
      expect(() => plugin.buildStart()).toThrow('Expected lottie-web@5.9.6, found 6.0.0');
    } finally {
      rmSync(fixture, { recursive: true, force: true });
    }
  });
});
