import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { expect, test } from 'vitest';

test('keeps the published 4.0 WordPress prop types', () => {
  const result = spawnSync(
    process.execPath,
    [path.join(__dirname, 'check-exported-prop-types.mjs'), path.join(__dirname, '../src/index-wordpress.ts')],
    {
      encoding: 'utf8',
      env: { ...process.env, PROP_TYPES_CONFIG: path.join(__dirname, 'wordpress-4.0-prop-types.json') },
    },
  );
  expect(result.status, result.error?.message ?? result.stdout + result.stderr).toBe(0);
}, 60_000);
