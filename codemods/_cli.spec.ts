import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';

const cli = path.join(__dirname, 'cli.mjs');
const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });

it('prints root help and lists the codemods', () => {
  const result = run('--help');
  expect(result.status, result.stderr).toBe(0);
  expect(result.stderr).toBe('');
  expect(result.stdout).toMatch(/^Usage: vanguard-codemod/);
  for (const command of ['subpath-imports', 'controlled-props', 'mui-class-selectors']) {
    expect(result.stdout).toContain(command);
  }
});

it.each(['subpath-imports', 'controlled-props', 'mui-class-selectors', 'export-map'])(
  'prints %s help successfully without a target',
  (command) => {
    const result = run(command, '--help');
    expect(result.status, result.stderr).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toContain(`Usage: vanguard-codemod ${command}`);
  },
);

it('rejects unknown flags at the root and after a valid command and target', () => {
  for (const args of [[], ['controlled-props', cli]]) {
    const result = run(...args, '--unexpected');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Unknown option: --unexpected');
    expect(result.stderr).toContain('Usage: vanguard-codemod');
  }
});

it('formats only the files written by the codemod and propagates formatter failures', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vanguard-format-'));
  try {
    const changed = path.join(root, 'changed file.css');
    const untouched = path.join(root, 'untouched.css');
    const formatter = path.join(root, 'formatter.mjs');
    const source = '.MuiSlider-thumb { color: red; }';
    const migrated = '[data-slot="slider-thumb"] { color: red; }';
    fs.writeFileSync(changed, source);
    fs.writeFileSync(untouched, '.untouched {}');
    fs.writeFileSync(formatter, `
      import fs from 'node:fs';
      const [mode, ...files] = process.argv.slice(2);
      if (mode === '--fail') process.exit(7);
      for (const file of files) fs.appendFileSync(file, mode);
    `);
    const args = ['mui-class-selectors', root, '--format', process.execPath, `--format-arg=${formatter}`];
    const dry = run(...args, '--format-arg=--formatted');
    expect(dry.status, dry.stderr).toBe(0);
    expect(fs.readFileSync(changed, 'utf8')).toBe(source);

    const write = run(...args, '--write', '--format-arg=--formatted');
    expect(write.status, write.stderr).toBe(0);
    expect(fs.readFileSync(changed, 'utf8')).toBe(`${migrated}--formatted`);
    expect(fs.readFileSync(untouched, 'utf8')).toBe('.untouched {}');
    expect(run(...args, '--write', '--format-arg=--fail').status).toBe(0);

    fs.writeFileSync(changed, source);
    const failure = run(...args, '--write', '--format-arg=--fail');
    expect(failure.status).toBe(1);
    expect(failure.stderr).toContain('Formatter exited with status 7');
    expect(fs.readFileSync(changed, 'utf8')).toBe(migrated);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

it('writes the guide anchor of each listed site into the --json report', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vanguard-anchor-'));
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'vanguard-anchor-json-'));
  fs.writeFileSync(path.join(root, 'a.ts'), `import { Button } from 'vanguard/dist/index-Button.js';\n`);
  const json = path.join(out, 'r.json');
  const result = run('subpath-imports', root, '--json', json, '--quiet');
  expect(result.status, result.stderr).toBe(0);
  const report = JSON.parse(fs.readFileSync(json, 'utf8'));
  expect(report.skipped).toEqual([
    expect.objectContaining({ line: 1, reason: 'deep-dist-import', anchor: 'migration-guide-4-to-5.md#package-entry-points-and-removed-types' }),
  ]);
  fs.rmSync(root, { recursive: true });
  fs.rmSync(out, { recursive: true });
});

it('subpath-imports reads the tsconfig files next to the nearest config above the target and below it', () => {
  const app = fs.mkdtempSync(path.join(os.tmpdir(), 'vanguard-tsconfig-'));
  fs.mkdirSync(path.join(app, 'src/nested'), { recursive: true });
  const alias = (key: string) => `{ "compilerOptions": { "paths": { "${key}": ["./node_modules/@rankingcoach/vanguard/*"] } } }\n`;
  fs.writeFileSync(path.join(app, 'tsconfig.json'), `{ "extends": "./tsconfig.default.json" }\n`);
  fs.writeFileSync(path.join(app, 'tsconfig.default.json'), alias('vanguard/*'));
  fs.writeFileSync(path.join(app, 'src/nested/tsconfig.spec.json'), alias('@rankingcoach/vanguard/*'));
  fs.writeFileSync(path.join(app, 'src/a.ts'), `export const a = 1;\n`);
  const result = run('subpath-imports', path.join(app, 'src'));
  expect(result.status, result.stderr).toBe(0);
  expect(result.stdout).toContain('ts-paths-alias: 2');
  expect(result.stdout).toContain(`${path.join('..', 'tsconfig.default.json')}:1 ts-paths-alias (vanguard/* →`);
  expect(result.stdout).toContain(`${path.join('nested', 'tsconfig.spec.json')}:1 ts-paths-alias (@rankingcoach/vanguard/* →`);
  fs.rmSync(app, { recursive: true });
});

it('writes the root mocks left as written into the --json report as inertMocks', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vanguard-inert-'));
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'vanguard-inert-json-'));
  fs.writeFileSync(path.join(root, 'a.spec.ts'), "import { vi } from 'vitest';\nvi.mock('vanguard', () => ({ ...makeMock() }));\n");
  const json = path.join(out, 'r.json');
  const result = run('subpath-imports', root, '--json', json, '--quiet');
  expect(result.status, result.stderr).toBe(0);
  expect(result.stdout).toContain('mocks that no longer intercept anything: 1\n  a.spec.ts:2 opaque-vitest-mock-factory');
  expect(JSON.parse(fs.readFileSync(json, 'utf8')).inertMocks).toEqual([
    expect.objectContaining({ line: 2, reason: 'opaque-vitest-mock-factory', anchor: 'migration-guide-4-to-5.md#shared-helpers-lazy-imports-and-mocks' }),
  ]);
  fs.rmSync(root, { recursive: true });
  fs.rmSync(out, { recursive: true });
});
