import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { browserVendorGuards } from '../config/browser-vendor-guards';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const vendors = [
  ['lottie-web/build/player/lottie_light.js', /typeof document/],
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
});
