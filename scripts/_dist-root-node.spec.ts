import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { packedDistProblem } from '../.github/scripts/verify-packed-declarations.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const required = process.env.VG_PACKED_DECLARATIONS_REQUIRED === '1';

test.skipIf(!required && Boolean(packedDistProblem()))('the built package root imports in plain Node', () => {
  const env = { ...process.env };
  delete env.NODE_ENV;
  delete env.NODE_OPTIONS;
  const result = spawnSync(process.execPath, [
    '--input-type=module',
    '--eval',
    `import assert from 'node:assert/strict';
     assert.equal(typeof window, 'undefined');
     assert.equal(typeof document, 'undefined');
     const vanguard = await import('@rankingcoach/vanguard');
     assert.ok(vanguard.Button);`,
  ], { cwd: root, env, encoding: 'utf8', timeout: 15_000 });
  const output = [result.error?.message, result.stdout, result.stderr].filter(Boolean).join('\n');
  expect(result.status, output).toBe(0);
  expect(packedDistProblem()).toBeUndefined();
}, 20_000);
