import { readdirSync } from 'node:fs';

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

// Stub for the red step: today's callers pass every directory entry.
export const licenceFileIn = (dir) => pickLicenceFile(readdirSync(dir));
