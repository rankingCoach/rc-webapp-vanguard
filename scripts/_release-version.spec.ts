import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const version: string = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');

// standard-version reads package.json and prepends `## [<next>](…)` above the newest section, so the newest section names
// the version package.json carries: the release candidate while unreleased, the release after `pnpm release` on master.
describe('release version', () => {
  test('the newest CHANGELOG section names the package.json version', () => {
    const heading = changelog.split('\n').find((line) => /^#{2,3} /.test(line));
    expect(heading).toMatch(new RegExp(`^#{2,3} \\[?${version.replaceAll('.', '\\.')}\\b`));
  });
});
