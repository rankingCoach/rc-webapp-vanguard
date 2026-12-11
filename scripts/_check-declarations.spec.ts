import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM gate script, no declarations
import { check } from './check-declarations.mjs';

/**
 * Declaration completeness gate (watchdog 2026-12-06): a dropped .d.ts, a TypeScript error in the build log or a
 * dangling import in a shipped .d.ts fails; each with a red control on a small fake source root + package.
 */
let dir: string;
let root: string;
let pkg: string;
const write = (file: string, text: string) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-declarations-'));
  root = path.join(dir, 'root');
  pkg = path.join(dir, 'package');
  write(
    path.join(root, 'tsconfig.dts.json'),
    JSON.stringify({ compilerOptions: { strict: true, module: 'esnext', moduleResolution: 'bundler' }, include: ['src'], exclude: ['**/*.spec.ts'] }),
  );
  write(path.join(root, 'src/index.ts'), "export * from './a';\n");
  write(path.join(root, 'src/a.ts'), 'export const a = 1;\n');
  write(path.join(root, 'src/b.ts'), 'export const b = 2;\n');
  write(path.join(root, 'src/a.spec.ts'), 'export {};\n');
  write(path.join(root, 'src/index-wordpress.ts'), "export * from './b';\n");
  for (const f of ['index', 'a', 'b']) write(path.join(pkg, 'dist/types', `${f}.d.ts`), 'export {};\n');
  write(path.join(pkg, 'dist/types/index.d.ts'), "export * from './a';\n// see import('./not-shipped') in a comment\n");
  write(path.join(pkg, 'dist-wordpress/types/index.d.ts'), "export * from './b';\n");
  write(path.join(pkg, 'dist-wordpress/types/b.d.ts'), 'export {};\n');
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('check-declarations', () => {
  it('green: every root has its .d.ts (spec excluded, index-wordpress in its own build), comments ignored', () => {
    const { findings, counts } = check({ pkg, root });
    expect(findings).toEqual([]);
    expect(counts).toEqual({ default: 3, wordpress: 2 });
  });

  it('red: a dropped default declaration', () => {
    fs.rmSync(path.join(pkg, 'dist/types/a.d.ts'));
    expect(check({ pkg, root }).findings).toEqual([
      'missing declaration dist/types/a.d.ts',
      'dangling import in dist/types/index.d.ts -> ./a',
    ]);
  });

  it('red: a dropped WordPress declaration', () => {
    fs.rmSync(path.join(pkg, 'dist-wordpress/types/b.d.ts'));
    expect(check({ pkg, root }).findings).toEqual([
      'missing declaration dist-wordpress/types/b.d.ts',
      'dangling import in dist-wordpress/types/index.d.ts -> ./b',
    ]);
  });

  it('red: a TypeScript error in a build log (vite-plugin-dts keeps going and exits 0)', () => {
    const log = path.join(dir, 'pack.json');
    write(log, '. prepare: [vite:dts] Start generate declaration files...\nsrc/core/Modal/Modal.tsx(248,7): error TS4023: Exported variable has or is using name\n');
    expect(check({ pkg, root, logs: [log] }).findings).toEqual([
      `TypeScript error in ${log}: src/core/Modal/Modal.tsx(248,7): error TS4023: Exported variable has or is using name`,
    ]);
  });

  it('red: a shipped .d.ts imports a file that is not shipped', () => {
    write(path.join(pkg, 'dist/types/a.d.ts'), "export type { X } from './gone';\n");
    expect(check({ pkg, root }).findings).toEqual(['dangling import in dist/types/a.d.ts -> ./gone']);
  });
});
