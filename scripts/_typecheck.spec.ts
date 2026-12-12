import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';

const root = resolve(__dirname, '..');
const compilerTimeout = 90_000;

test('the root TypeScript project has no diagnostics', () => {
  const temp = mkdtempSync(join(tmpdir(), 'vanguard-typecheck-'));

  try {
    const result = spawnSync(process.execPath, [
      join(root, 'node_modules/typescript/bin/tsc'),
      '--noEmit',
      '--project', 'tsconfig.json',
      '--pretty', 'false',
      '--tsBuildInfoFile', join(temp, 'tsbuildinfo'),
    ], {
      cwd: root,
      encoding: 'utf8',
      timeout: compilerTimeout,
    });

    const output = [result.error?.message, result.stdout, result.stderr].filter(Boolean).join('\n');
    expect(result.status, output).toBe(0);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}, compilerTimeout + 5_000);
