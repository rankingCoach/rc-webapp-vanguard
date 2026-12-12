import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, type Plugin } from 'vite';
import viteTsconfigPaths from 'vite-tsconfig-paths';
import { afterAll, describe, expect, test } from 'vitest';
import { tsconfigPathsWithSideEffects } from '../config/tsconfig-paths-side-effects';

// Rollup keeps the moduleSideEffects of whichever resolution reaches a module first. A tsconfig-paths import
// (@vanguard/...) must therefore resolve with the same flag as a relative import, or the build order decides it and
// the emitted imports drift between builds (package 8, C4).
const root = realpathSync(mkdtempSync(join(tmpdir(), 'vg-tsconfig-paths-')));
const write = (file: string, content: string) => {
  mkdirSync(join(root, file, '..'), { recursive: true });
  writeFileSync(join(root, file), content);
};
write('package.json', JSON.stringify({ name: 'fixture', sideEffects: ['*.css'] }));
write('tsconfig.json', JSON.stringify({ compilerOptions: { baseUrl: '.', paths: { '@fx/*': ['src/*'] } }, include: ['src'] }));
write('src/entry.ts', 'import { value } from "@fx/lib/index";\nexport const read = () => value;\n');
write('src/lib/index.ts', 'export { value } from "./value";\n');
write('src/lib/value.ts', 'export const value = 1;\n');
afterAll(() => rmSync(root, { recursive: true, force: true }));

const sideEffectsOfAliasTarget = async (paths: Plugin | Plugin[]) => {
  let flag: unknown = 'not loaded';
  const probe: Plugin = {
    name: 'probe',
    buildEnd() {
      flag = this.getModuleInfo(join(root, 'src/lib/index.ts'))?.moduleSideEffects;
    },
  };
  await build({
    root,
    configFile: false,
    logLevel: 'silent',
    plugins: [paths, probe],
    build: { write: false, minify: false, rollupOptions: { input: join(root, 'src/entry.ts'), preserveEntrySignatures: 'strict' } },
  });
  return flag;
};

describe('tsconfig paths keep the package sideEffects flag', () => {
  test('vite-tsconfig-paths alone drops it (Rollup then assumes side effects)', async () => {
    expect(await sideEffectsOfAliasTarget(viteTsconfigPaths({ root }))).toBe(true);
  });

  test('the wrapped plugin resolves an alias with the same flag as a relative import', async () => {
    expect(await sideEffectsOfAliasTarget(tsconfigPathsWithSideEffects(viteTsconfigPaths({ root })))).toBe(false);
  });
});
