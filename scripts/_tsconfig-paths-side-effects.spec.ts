import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, loadConfigFromFile, type Plugin } from 'vite';
import viteTsconfigPaths from 'vite-tsconfig-paths';
import { afterAll, describe, expect, test } from 'vitest';
import { declaredModuleSideEffects } from '../config/module-side-effects';

// Rollup keeps the moduleSideEffects of whichever resolution reaches a module first. A tsconfig-paths import
// (@vanguard/...) or an absolute entry id must resolve with the same flag as a relative import, or the build order
// decides it and the emitted imports drift between builds of the same commit (package 8, C4).
const root = realpathSync(mkdtempSync(join(tmpdir(), 'vg-tsconfig-paths-')));
const write = (file: string, content: string) => {
  mkdirSync(join(root, file, '..'), { recursive: true });
  writeFileSync(join(root, file), content);
};
write('package.json', JSON.stringify({ name: 'fixture', sideEffects: ['*.css'] }));
write('tsconfig.json', JSON.stringify({ compilerOptions: { baseUrl: '.', paths: { '@fx/*': ['src/*'] } }, include: ['src'] }));
write(
  'src/entry.ts',
  `import { value } from "@fx/lib/index";\nimport { decode } from "${join(root, 'node_modules/pure-pkg/decode.js')}";\nimport "./style.css";\nexport const read = () => decode(String(value));\n`,
);
write('src/lib/index.ts', 'export { value } from "./value";\n');
write('src/lib/value.ts', 'export const value = 1;\n');
write('src/style.css', '.a { color: red; }\n');
// Dependencies: Vite flags a bare import from the package's own sideEffects, an absolute id gets no flag (entities in
// htmlparser2's Parser chunk flipped between fixed builds).
write('node_modules/pure-pkg/package.json', JSON.stringify({ name: 'pure-pkg', sideEffects: false }));
write('node_modules/pure-pkg/decode.js', 'export const decode = (s) => s;\n');
write('node_modules/plain-pkg/package.json', JSON.stringify({ name: 'plain-pkg' }));
write('node_modules/plain-pkg/index.js', 'export const plain = 1;\n');
write('node_modules/listed-pkg/package.json', JSON.stringify({ name: 'listed-pkg', sideEffects: ['*.css', './lib/polyfill.js'] }));
write('node_modules/listed-pkg/lib/polyfill.js', 'globalThis.x = 1;\n');
write('node_modules/listed-pkg/lib/pure.js', 'export const pure = 1;\n');
write('node_modules/listed-pkg/lib/style.css', '.b { color: blue; }\n');
afterAll(() => rmSync(root, { recursive: true, force: true }));

const flags = async (treeshake?: { moduleSideEffects: ReturnType<typeof declaredModuleSideEffects> }) => {
  const result: Record<string, unknown> = {};
  const probe: Plugin = {
    name: 'probe',
    buildEnd() {
      for (const file of ['src/entry.ts', 'src/lib/index.ts', 'src/lib/value.ts', 'node_modules/pure-pkg/decode.js']) {
        result[file] = this.getModuleInfo(join(root, file))?.moduleSideEffects;
      }
    },
  };
  await build({
    root,
    configFile: false,
    logLevel: 'silent',
    plugins: [viteTsconfigPaths({ root }), probe],
    build: {
      write: false,
      minify: false,
      rollupOptions: { input: join(root, 'src/entry.ts'), preserveEntrySignatures: 'strict', treeshake },
    },
  });
  return result;
};

describe('every resolution of a module gets the package sideEffects flag', () => {
  test('without the rule, alias and absolute entry ids fall back to side effects; relative ids do not', async () => {
    expect(await flags()).toEqual({
      'src/entry.ts': true,
      'src/lib/index.ts': true,
      'src/lib/value.ts': false,
      'node_modules/pure-pkg/decode.js': true,
    });
  });

  test('with the rule, own modules and dependencies follow their package.json sideEffects', async () => {
    expect(await flags({ moduleSideEffects: declaredModuleSideEffects(root) })).toEqual({
      'src/entry.ts': false,
      'src/lib/index.ts': false,
      'src/lib/value.ts': false,
      'node_modules/pure-pkg/decode.js': false,
    });
  });

  test('declared patterns, undeclared packages, virtual and external ids keep side effects', () => {
    const rule = declaredModuleSideEffects(root);
    expect(rule(join(root, 'src/style.css'), false)).toBe(true);
    expect(rule(join(root, 'node_modules/plain-pkg/index.js'), false)).toBe(true);
    expect(rule(join(root, 'node_modules/listed-pkg/lib/style.css'), false)).toBe(true);
    expect(rule(join(root, 'node_modules/listed-pkg/lib/polyfill.js'), false)).toBe(true);
    expect(rule('\0virtual', false)).toBe(true);
    expect(rule('react', true)).toBe(true);
  });

  test('a dependency follows its own package.json sideEffects', () => {
    const rule = declaredModuleSideEffects(root);
    expect(rule(join(root, 'node_modules/pure-pkg/decode.js'), false)).toBe(false);
    expect(rule(join(root, 'node_modules/listed-pkg/lib/pure.js'), false)).toBe(false);
  });
});

describe('the package builds use the rule', () => {
  test.each(['vite.config.lib.ts', 'vite.config.wordpress.ts'])('%s', async (file) => {
    const { config } = (await loadConfigFromFile(
      { command: 'build', mode: 'production' },
      join(__dirname, '..', file),
      undefined,
      'silent',
    ))!;
    const treeshake = config.build?.rollupOptions?.treeshake as { moduleSideEffects?: unknown } | undefined;
    expect(typeof treeshake?.moduleSideEffects).toBe('function');
    const rule = treeshake!.moduleSideEffects as (id: string, external: boolean) => boolean;
    const own = join(__dirname, '..', 'src/core/Collapse/index.ts');
    expect(rule(own, false)).toBe(false);
    expect(rule(join(__dirname, '..', 'src/styles/general.css'), false)).toBe(true);
    expect(rule(join(__dirname, '..', 'node_modules/entities/lib/esm/decode.js'), false)).toBe(false);
  });
});
