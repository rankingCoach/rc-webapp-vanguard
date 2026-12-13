import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { pickLicenceFile } from '../config/licence-file.mjs';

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

  test.each(['config/third-party-notices.ts', 'scripts/vendor-mui-types.mjs'])('%s picks with pickLicenceFile', (file) => {
    const text = readFileSync(join(root, file), 'utf8');
    expect(text).toContain('pickLicenceFile(readdirSync(');
    expect(text).not.toMatch(/readdirSync\([^)]*\)\.find\(/);
  });
});
