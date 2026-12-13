import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { licenceFileIn, pickLicenceFile } from '../config/licence-file.mjs';

// Review 63 B2: a package can ship several licence files (LICENSE-MIT + LICENSE-APACHE, LICENSE + LICENSE.Apache).
// `readdirSync(dir).find(...)` took whichever the directory listed first; the pick is now explicit: an exact
// LICENSE/LICENCE/COPYING name first, else the first name in code-unit order. Same result in any listing order.
const root = join(__dirname, '..');
const permutations = (items: string[]): string[][] =>
  items.length <= 1 ? [items] : items.flatMap((item, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]));

describe('licence file pick', () => {
  test.each([
    [['LICENSE-MIT', 'LICENSE-APACHE'], 'LICENSE-APACHE'],
    [['LICENSE.Apache', 'LICENSE', 'README.md'], 'LICENSE'],
    [['license-mit', 'license-cc0'], 'license-cc0'],
    [['COPYING.LIB', 'LICENSE'], 'LICENSE'],
    [['LICENSE.md', 'LICENSE.txt', 'package.json'], 'LICENSE.md'],
  ])('%j -> %s in every listing order', (names, expected) => {
    for (const order of permutations(names)) expect(pickLicenceFile(order)).toBe(expected);
  });

  test('no licence file -> undefined', () => {
    expect(pickLicenceFile(['README.md', 'package.json', 'licensed.js'])).toBeUndefined();
  });

  // Review 63b F3: a directory named LICENSE is not a licence file; a symlink to a file still is.
  const pkg = mkdtempSync(join(tmpdir(), 'vg-licence-'));
  afterAll(() => rmSync(pkg, { recursive: true, force: true }));
  mkdirSync(join(pkg, 'dir', 'LICENSE'), { recursive: true });
  writeFileSync(join(pkg, 'dir', 'LICENSE.md'), 'MIT');
  mkdirSync(join(pkg, 'link'));
  writeFileSync(join(pkg, 'link', 'real-licence-text'), 'MIT');
  symlinkSync(join(pkg, 'link', 'real-licence-text'), join(pkg, 'link', 'LICENSE'));

  test('only regular files (or links to them) are candidates', () => {
    expect(licenceFileIn(join(pkg, 'dir'))).toBe('LICENSE.md');
    expect(licenceFileIn(join(pkg, 'link'))).toBe('LICENSE');
  });

  test.each(['config/third-party-notices.ts', 'scripts/vendor-mui-types.mjs'])('%s picks with licenceFileIn', (file) => {
    const text = readFileSync(join(root, file), 'utf8');
    expect(text).toContain('licenceFileIn(dir)');
    expect(text).not.toMatch(/readdirSync\([^)]*\)\.find\(/);
  });
});
