import { spawnSync } from 'node:child_process';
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
