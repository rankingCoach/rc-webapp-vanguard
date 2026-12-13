import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The licence file of a package directory, independent of the order the file system lists it in (review 63 B2).
 * A package can ship several (LICENSE-MIT + LICENSE-APACHE, LICENSE + LICENSE.Apache): an exact LICENSE / LICENCE /
 * COPYING name wins, otherwise the first match in code-unit order. Shared by config/third-party-notices.ts
 * (THIRD_PARTY_NOTICES.txt) and scripts/vendor-mui-types.mjs (vendored declaration header).
 * @param {readonly string[]} names file names in the package directory
 * @returns {string | undefined}
 */
export const pickLicenceFile = (names) => {
  const matches = names.filter((f) => /^(licen[cs]e|copying)([.-][\w.-]+)?$/i.test(f)).sort();
  return matches.find((f) => /^(licen[cs]e|copying)$/i.test(f)) ?? matches[0];
};

/**
 * The licence file of the package at `dir`: `pickLicenceFile` over regular files only (a symlink counts when it
 * points to a file), so a directory named LICENSE is never read as text (review 63b F3).
 * @param {string} dir
 * @returns {string | undefined}
 */
export const licenceFileIn = (dir) =>
  pickLicenceFile(readdirSync(dir).filter((name) => statSync(join(dir, name), { throwIfNoEntry: false })?.isFile()));
