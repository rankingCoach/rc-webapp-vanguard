import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { packedDistProblem } from '../.github/scripts/verify-packed-declarations.mjs';

// Review 71: the 5.0 look is `default` (24fb787f renamed it). Comments that ship (declarations, copied SCSS) use that
// name, not the retired `shadcn` one. Sources: the files whose comments reach the package.
const root = resolve(__dirname, '..');
const SHIPPED_COMMENT_SOURCES = [
  'src/vanguard-config/vanguard-config.ts',
  'src/styles/_design-language.scss',
  'src/styles/_shared-mixins.scss',
];

describe('shipped comments name the look `default`', () => {
  it.each(SHIPPED_COMMENT_SOURCES)('%s has no shadcn', (rel) => {
    const lines = readFileSync(join(root, rel), 'utf8')
      .split('\n')
      .map((line, i) => `${i + 1}: ${line.trim()}`)
      .filter((line) => /shadcn/i.test(line));
    expect(lines).toEqual([]);
  });
});

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

// Skipped when dist is missing or stale, unless the release runner requires it.
const required = process.env.VG_PACKED_DECLARATIONS_REQUIRED === '1';
describe.skipIf(!required && Boolean(packedDistProblem()))('built package', () => {
  it.each(['dist', 'dist-wordpress'])('%s has no shadcn string', (rel) => {
    const dir = join(root, rel);
    expect(existsSync(dir)).toBe(true);
    const found = walk(dir)
      .filter((file) => /\.(?:d\.ts|js|css|scss|json|md)$/.test(file) && /shadcn/i.test(readFileSync(file, 'utf8')))
      .map((file) => relative(root, file));
    expect(found).toEqual([]);
  });
});
