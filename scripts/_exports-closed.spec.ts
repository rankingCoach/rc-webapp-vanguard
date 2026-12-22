import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ts from 'typescript5';
import { afterAll, describe, expect, test } from 'vitest';

/**
 * G5 (5.0, breaking): the package exports are closed. Only the root, the named subpaths (`./<Dir>`, `./common/<Name>`,
 * `./helpers`, `./hooks`, `./config`, `./_internal`, CSS modules), `./style.css`, `./style.layered.css` and
 * `./package.json` resolve; no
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

type Target = string | Record<string, string>;
/** Keys and targets that do not have one of the allowed shapes (structural, independent of the probe list). */
const FIXED: Record<string, Target> = {
  '.': { types: './dist/types/index.d.ts', import: './dist/index.js', require: './dist/index.js' },
  './style.css': './dist/vanguard.css',
  './style.layered.css': './dist/vanguard.layered.css',
  './package.json': './package.json',
};
/** No key may name a dist folder, a declaration folder, a chunk or a built file. */
const DEEP_KEY = /(^|\/)(dist|types)(\/|$)|(^|\/)index-|\.(js|mjs|cjs|d\.ts)$/;
const expectedTarget = (key: string): Target | null => {
  if (key in FIXED) return FIXED[key];
  if (DEEP_KEY.test(key)) return null;
  const name = key.slice(2);
  // a named JS subpath: `./<Dir>`, `./config|helpers|hooks|_internal`, `./common/<Name>[/…]` → its own forwarder
  if (/^([A-Z]\w*|config|helpers|hooks|_internal)$|^common\/[\w-]+(\/[\w-]+)*$/.test(name)) {
    return { types: `./dist/subpaths/${name}.d.ts`, import: `./dist/subpaths/${name}.js` };
  }
  // a shipped stylesheet: `./common/…/<X>.module.scss` (compiled) or `./common/…/<x>.scss` (its `_<x>.scss` partial)
  const sheet = name.match(/^(common\/(?:[\w-]+\/)+)([\w-]+)(\.module)?\.scss$/);
  if (sheet) return `./dist/subpaths/${sheet[1]}${sheet[3] ? '' : '_'}${sheet[2]}${sheet[3] ?? ''}.scss`;
  return null;
};
const exportShapeViolations = (exports: Record<string, Target>): string[] =>
  Object.entries(exports)
    .filter(([key, target]) => {
      const expected = expectedTarget(key);
      return expected === null || JSON.stringify(target) !== JSON.stringify(expected);
    })
    .map(([key]) => key);

describe('package exports are closed (G5)', () => {
  test('no wildcard export', () => {
    expect(Object.keys(pkg.exports).filter((key) => key.includes('*'))).toEqual([]);
  });

  test('every export key and target has an allowed shape', () => {
    expect(exportShapeViolations(pkg.exports)).toEqual([]);
  });

  // r1-review-23 #6: an explicitly reopened deep key, or a valid key wired to another bundle
  test.each([
    ['./dist/reopened', { types: './dist/types/index.d.ts', import: './dist/index.js' }],
    ['./dist/index-Button.js', './dist/index-Button.js'],
    ['./types/core/Button', { types: './dist/types/core/Button/Button.d.ts', import: './dist/index-Button.js' }],
    ['./Button', { types: './dist/types/index.d.ts', import: './dist/index.js' }],
    ['./common/Banner', { types: './dist/subpaths/common/Banner.d.ts', import: './dist/subpaths/Button.js' }],
    ['./common/X/X.module.scss', './dist/vanguard.css'],
    ['./style.css', './dist/index.js'],
  ])('%s → %j is refused', (key, target) => {
    expect(exportShapeViolations({ ...pkg.exports, [key]: target })).toEqual([key]);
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
