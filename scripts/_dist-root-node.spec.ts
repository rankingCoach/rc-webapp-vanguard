import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { installPackedDeclarationConsumers, packedDistProblem } from '../.github/scripts/verify-packed-declarations.mjs';

const required = process.env.VG_PACKED_DECLARATIONS_REQUIRED === '1';
const installedConsumer = process.env.VG_PACKED_DEFAULT_CONSUMER;

test.skipIf(!required && !installedConsumer && Boolean(packedDistProblem()))(
  'the installed package root imports in plain Node',
  () => {
    let scratch: string | undefined;
    try {
      let consumer = installedConsumer;
      if (!consumer) {
        scratch = mkdtempSync(join(tmpdir(), 'vg-packed-root-'));
        consumer = installPackedDeclarationConsumers(scratch).default;
      }
      const env = { ...process.env };
      delete env.NODE_ENV;
      delete env.NODE_OPTIONS;
      const result = spawnSync(process.execPath, [
        '--input-type=module',
        '--eval',
        `import assert from 'node:assert/strict';
         import { realpathSync } from 'node:fs';
         import { resolve, sep } from 'node:path';
         import { fileURLToPath } from 'node:url';
         const name = '@rankingcoach/vanguard';
         const installed = realpathSync(resolve('node_modules', name));
         const entry = realpathSync(fileURLToPath(import.meta.resolve(name)));
         assert.ok(entry.startsWith(installed + sep), 'Root resolved outside the installed package: ' + entry);
         assert.equal(typeof window, 'undefined');
         assert.equal(typeof document, 'undefined');
         const vanguard = await import(name);
         assert.ok(Object.keys(vanguard).length > 0);
         assert.ok(vanguard.Button);
         assert.equal(typeof window, 'undefined');
         assert.equal(typeof document, 'undefined');`,
      ], { cwd: consumer, env, encoding: 'utf8', timeout: 15_000 });
      const output = [result.error?.message, result.stdout, result.stderr].filter(Boolean).join('\n');
      expect(result.status, output).toBe(0);
    } finally {
      if (scratch) rmSync(scratch, { recursive: true, force: true });
    }
  },
  120_000,
);
