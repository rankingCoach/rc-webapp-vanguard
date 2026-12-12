import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { compareBuilds, hashBuild } from '../.github/scripts/verify-deterministic-build.mjs';

const dirs: string[] = [];
const build = (files: Record<string, string>) => {
  const dir = mkdtempSync(join(tmpdir(), 'vg-deterministic-'));
  dirs.push(dir);
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(join(dir, file, '..'), { recursive: true });
    writeFileSync(join(dir, file), content);
  }
  return dir;
};
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('verify:deterministic-build drift check', () => {
  test('identical builds have no drift', () => {
    const files = { 'dist/index.js': 'import "./a.js";', 'dist-wordpress/index.js': 'x' };
    const drift = compareBuilds(hashBuild(build(files)), hashBuild(build(files)));
    expect(drift).toEqual({ differing: [], missing: [], added: [] });
  });

  test('import order or renamed locals count as drift, per file', () => {
    const first = hashBuild(build({ 'dist/index.js': 'import { a as b } from "./a.js";\nimport "./c.js";', 'dist/x.js': 'same' }));
    const second = hashBuild(build({ 'dist/index.js': 'import "./c.js";\nimport { a as d } from "./a.js";', 'dist/x.js': 'same' }));
    expect(compareBuilds(first, second).differing).toEqual(['dist/index.js']);
  });

  test('a file present in only one build counts as drift', () => {
    const first = hashBuild(build({ 'dist/index.js': 'a', 'dist/only-first.js': 'b' }));
    const second = hashBuild(build({ 'dist/index.js': 'a', 'dist-wordpress/only-second.js': 'c' }));
    expect(compareBuilds(first, second)).toEqual({
      differing: [],
      missing: ['dist/only-first.js'],
      added: ['dist-wordpress/only-second.js'],
    });
  });

  test('hashes both bundles and nothing else', () => {
    const hashes = hashBuild(build({ 'dist/a.js': 'a', 'dist-wordpress/b.js': 'b', 'src/c.ts': 'c' }));
    expect([...hashes.keys()]).toEqual(['dist-wordpress/b.js', 'dist/a.js']);
  });
});
