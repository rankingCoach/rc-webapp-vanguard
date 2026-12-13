import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { expect, test } from 'vitest';
import exclusions from './type-gate-exclusions.json';

const root = resolve(__dirname, '..');
const compilerTimeout = 90_000;

const legacySpecs = exclusions.legacySpecs.files;
const expectedExclusions = Object.values(exclusions).flatMap(({ files }) => files).sort();

const invokeCli = (entry: string, args: string[]) =>
  spawnSync(process.execPath, [join(root, 'node_modules', entry), ...args], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
    timeout: compilerTimeout,
  });

const runCli = (entry: string, args: string[]) => {
  const result = invokeCli(entry, args);
  const lines = (result.stdout ?? '').split(/\r?\n/).filter(Boolean);
  const diagnostics = [result.error?.message, result.stderr, ...lines.filter((line) => !isAbsolute(line))]
    .filter(Boolean)
    .join('\n');
  expect(result.status, diagnostics).toBe(0);
  return lines;
};

test('the release type gate accounts for every tracked TypeScript file', () => {
  const config = JSON.parse(readFileSync(join(root, 'tsconfig.gate.json'), 'utf8')) as { exclude: string[] };
  expect(legacySpecs.length).toBeLessThanOrEqual(3);
  expect(config.exclude).toEqual(legacySpecs);

  const tracked = execFileSync('git', ['ls-files', '-z'], {
    cwd: root,
    encoding: 'utf8',
  })
    .split('\0')
    .filter((file) => /\.(?:[cm]?ts|tsx)$/.test(file));

  for (const [group, { reason }] of Object.entries(exclusions)) {
    expect(reason.trim(), `Type-gate exclusion reason for ${group}`).not.toBe('');
  }
  const stale = expectedExclusions.filter((file) => !tracked.includes(file) || !existsSync(join(root, file)));
  expect(stale, 'Type-gate exceptions that need to be removed').toEqual([]);

  const checked = new Set(
    runCli('typescript/bin/tsc', ['--project', 'tsconfig.gate.json', '--noEmit', '--listFiles', '--pretty', 'false'])
      .filter(isAbsolute)
      .map((file) => relative(root, file).split(sep).join('/')),
  );
  const missing = tracked.filter((file) => !checked.has(file));
  expect(missing, 'TypeScript files absent from tsconfig.gate.json').toEqual(expectedExclusions);
}, compilerTimeout + 5_000);

test('the release type gate reports declaration nameability errors', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'vanguard-type-gate-'));
  try {
    const config = join(scratch, 'tsconfig.json');
    writeFileSync(join(scratch, 'nameability.ts'), `
      export const value = (() => {
        class Private { private secret = 1 }
        return new Private();
      })();
    `);
    writeFileSync(config, JSON.stringify({
      extends: join(root, 'tsconfig.gate.json'),
      compilerOptions: { types: [] },
      include: [],
      files: ['nameability.ts'],
    }));

    const result = invokeCli('typescript/bin/tsc', ['--project', config, '--noEmit', '--pretty', 'false']);
    const diagnostics = result.stdout + result.stderr;
    expect(result.error).toBeUndefined();
    expect(diagnostics).toMatch(/nameability\.ts\(\d+,\d+\): error TS4094:/);
    expect(result.status).not.toBe(0);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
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
