import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { expect, test } from 'vitest';

const root = resolve(__dirname, '..');
const compilerTimeout = 90_000;

// The D39 uncollected-tests audit lists these legacy specs. Vitest does not collect them,
// and they depend on unresolved Jest APIs or old test-utils imports.
const legacySpecs: readonly string[] = [
  'src/core/Charts/ChartTabs/ChartTabs.spec.tsx',
  'src/core/GoogleMaps/GoogleMapsMarker/GoogleMapsMarker.spec.tsx',
  'src/core/Modal/ModalStepper/ModalStepper.spec.tsx',
];

const runCli = (entry: string, args: string[]) => {
  const result = spawnSync(process.execPath, [join(root, 'node_modules', entry), ...args], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
    timeout: compilerTimeout,
  });

  const lines = (result.stdout ?? '').split(/\r?\n/).filter(Boolean);
  const diagnostics = [result.error?.message, result.stderr, ...lines.filter((line) => !isAbsolute(line))]
    .filter(Boolean)
    .join('\n');
  expect(result.status, diagnostics).toBe(0);
  return lines;
};

test('the release type gate checks every tracked TypeScript file outside the legacy specs', () => {
  const config = JSON.parse(readFileSync(join(root, 'tsconfig.gate.json'), 'utf8')) as { exclude: string[] };
  expect(legacySpecs.length).toBeLessThanOrEqual(3);
  expect(config.exclude).toEqual(legacySpecs);

  const tracked = execFileSync('git', ['ls-files', '-z', '--', 'src', 'scripts', 'codemods', 'config'], {
    cwd: root,
    encoding: 'utf8',
  })
    .split('\0')
    .filter((file) => /\.(?:[cm]?ts|tsx)$/.test(file));

  const stale = legacySpecs.filter((file) => !tracked.includes(file) || !existsSync(join(root, file)));
  expect(stale, 'Legacy type-gate exceptions that need to be removed').toEqual([]);

  const checked = new Set(
    runCli('typescript/bin/tsc', ['--project', 'tsconfig.gate.json', '--noEmit', '--listFiles', '--pretty', 'false'])
      .filter(isAbsolute)
      .map((file) => relative(root, file).split(sep).join('/')),
  );
  const missing = tracked.filter((file) => !checked.has(file));
  expect(missing, 'TypeScript files absent from tsconfig.gate.json').toEqual(legacySpecs);
}, compilerTimeout + 5_000);

test('the legacy type-gate exceptions are outside Vitest collection', () => {
  const collected = runCli('vitest/vitest.mjs', [
    'list',
    '--filesOnly',
    '--passWithNoTests',
    '--no-file-parallelism',
    '--no-color',
    ...legacySpecs,
  ]).map((line) => line.replace(/^\[[^\]]+\] /, '').split(sep).join('/'));

  expect(legacySpecs.filter((file) => collected.includes(file))).toEqual([]);
}, compilerTimeout + 5_000);
