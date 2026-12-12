import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ts from 'typescript5';
import { afterAll, describe, expect, test } from 'vitest';

/**
 * G5 (5.0, breaking): the package exports are closed. Only the root, the named subpaths (`./<Dir>`, `./common/<Name>`,
 * `./helpers`, `./hooks`, `./config`, `./_internal`, CSS modules), `./style.css` and `./package.json` resolve; no
 * wildcard, so `@rankingcoach/vanguard/dist/…` (chunks and declarations) does not. Checked on a packed layout (the
 * files `pnpm pack` ships, under a consumer's node_modules) with Node's resolver (runtime) and TypeScript's
 * (declarations). Needs a prior build; skipped without dist/.
 */
const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const built = fs.existsSync(path.join(root, 'dist/index.js')) && fs.existsSync(path.join(root, 'dist/subpaths'));

const consumer = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-exports-closed-'));
afterAll(() => fs.rmSync(consumer, { recursive: true, force: true }));

const installPacked = () => {
  const output = execFileSync('pnpm', ['--config.ignore-scripts=true', 'pack', '--dry-run', '--json'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  const files = (JSON.parse(output) as { files: Array<{ path: string }> }).files.map((file) => file.path);
  const target = path.join(consumer, 'node_modules/@rankingcoach/vanguard');
  for (const file of files) {
    fs.mkdirSync(path.dirname(path.join(target, file)), { recursive: true });
    fs.linkSync(path.join(root, file), path.join(target, file));
  }
  fs.writeFileSync(path.join(consumer, 'package.json'), '{ "name": "consumer", "type": "module" }\n');
};

/** Node's ESM resolution (`import` condition) from the consumer, without evaluating anything: file path or error code. */
const resolveRuntime = (specifiers: string[]): Record<string, string> => {
  const script = `
    const out = {};
    for (const s of JSON.parse(process.argv[1])) {
      try { out[s] = import.meta.resolve(s); } catch (error) { out[s] = 'ERROR ' + error.code; }
    }
    console.log(JSON.stringify(out));`;
  return JSON.parse(
    execFileSync(process.execPath, ['--input-type=module', '-e', script, JSON.stringify(specifiers)], {
      cwd: consumer,
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    }),
  );
};

/** TypeScript's bundler resolution from a consumer file: the declaration file, or null. */
const resolveTypes = (specifier: string) =>
  ts.resolveModuleName(
    specifier,
    path.join(consumer, 'index.ts'),
    { module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, noEmit: true },
    ts.sys,
  ).resolvedModule?.resolvedFileName ?? null;

const DEEP = [
  '@rankingcoach/vanguard/dist/index.js',
  '@rankingcoach/vanguard/dist/index-Button.js',
  '@rankingcoach/vanguard/dist/index-OverlayStackingService.js',
  '@rankingcoach/vanguard/dist/types/core/Button/Button',
  '@rankingcoach/vanguard/dist/types/core/Modal/ModalSplitView/ModalSplitView',
  '@rankingcoach/vanguard/dist/vanguard.css',
];

describe('package exports are closed (G5)', () => {
  test('no wildcard export', () => {
    expect(Object.keys(pkg.exports).filter((key) => key.includes('*'))).toEqual([]);
  });

  describe.skipIf(!built)('on a packed layout', () => {
    installPacked();
    const keys = Object.keys(pkg.exports).filter((key) => key !== './package.json');
    const specifiers = keys.map((key) => (key === '.' ? '@rankingcoach/vanguard' : `@rankingcoach/vanguard/${key.slice(2)}`));
    const runtime = resolveRuntime([...specifiers, ...DEEP]);

    test('every exported subpath resolves at runtime to a shipped file', () => {
      const broken = specifiers.filter((s) => !runtime[s].startsWith('file:') || !fs.existsSync(new URL(runtime[s])));
      expect(broken).toEqual([]);
    });

    test('every exported JS subpath resolves its declarations', () => {
      const js = specifiers.filter((s) => !/\.(css|scss)$/.test(s));
      expect(js.filter((s) => !resolveTypes(s)?.endsWith('.d.ts'))).toEqual([]);
    });

    test('a deep dist path resolves neither at runtime nor for TypeScript', () => {
      expect(DEEP.filter((s) => !runtime[s].startsWith('ERROR'))).toEqual([]);
      expect(DEEP.filter((s) => resolveTypes(s) !== null)).toEqual([]);
    });
  });
});
