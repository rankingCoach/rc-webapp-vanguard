import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { readRegistry } from '../../scripts/generate-vanguard-config.mjs';

/**
 * The design-language tokens are gone (5.0.0-rc.1): no custom property, SCSS variable, mixin or knob id of that family
 * may come back. The patterns are built at run time so this file holds none of them.
 */
const root = path.resolve(__dirname, '..', '..');
const DL = 'dl';
const FORBIDDEN = [
  new RegExp(`--${DL}-`),
  new RegExp(`\\$${DL}-`),
  new RegExp(`@(?:mixin|include) ${DL}-`),
  new RegExp(`['"\`]${DL}\\.[a-z]`),
];

// History files: they name the old tokens on purpose (baseline ids, the migration table and its codemod).
const HISTORY = [
  'codemods/dl-token-migration.md',
  'codemods/_mui-class-selectors.spec.ts',
  'src/vanguard-config/knobs.baseline.json',
];
const isHistory = (file: string) => HISTORY.includes(file) || file.startsWith('codemods/mui-class-selectors/');

const trackedFiles = (): string[] =>
  execFileSync('git', ['ls-files', '-z', 'src', 'scripts', 'codemods'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
    .split('\0')
    .filter((file) => file && fs.existsSync(path.join(root, file)) && !isHistory(file));

const offenders = (files: Record<string, string>): string[] =>
  Object.entries(files).flatMap(([file, text]) =>
    text.split('\n').flatMap((line, i) => (FORBIDDEN.some((re) => re.test(line)) ? [`${file}:${i + 1}`] : [])),
  );

describe('no design-language tokens', () => {
  test('no tracked source, script or codemod names a removed token', () => {
    const files = Object.fromEntries(
      trackedFiles()
        .filter((file) => !/\.(png|jpe?g|webp|gif|woff2?|ttf|ico|zip|gz)$/.test(file))
        .map((file) => [file, fs.readFileSync(path.join(root, file), 'utf8')]),
    );
    expect(Object.keys(files).length).toBeGreaterThan(500);
    expect(offenders(files)).toEqual([]);
  });

  test('the baseline names the old tokens only in ids and removed', () => {
    const baseline = JSON.parse(fs.readFileSync(path.join(root, 'src/vanguard-config/knobs.baseline.json'), 'utf8'));
    for (const [key, value] of Object.entries(baseline)) {
      if (key === 'ids' || key === 'removed') continue;
      expect(JSON.stringify(value), key).not.toMatch(new RegExp(`${DL}\\.|--${DL}-`));
    }
  });

  test('the generated token CSS declares exactly the look-token names of the registry', () => {
    const { knobs } = readRegistry(root) as { knobs: { var?: string }[] };
    const expected = new Set(
      knobs.map((k) => k.var).filter((v): v is string => !!v && /^--vgk-(?:role|ground)-/.test(v)),
    );
    expect(expected.size).toBe(116);
    for (const rel of [
      'src/vanguard-config/vanguard-tokens.generated.css',
      'src/vanguard-config/vanguard-tokens.wordpress.generated.css',
    ]) {
      const css = fs.readFileSync(path.join(root, rel), 'utf8');
      const declared = (css.match(/^ {4}--vgk-(?:role|ground)-[\w-]+/gm) ?? []).map((l) => l.trim());
      expect(new Set(declared), rel).toEqual(expected);
    }
  });

  test('self-test: the patterns trip on a leftover and not on the new names', () => {
    const trips = [
      `.a { --${DL}-x: red; }`,
      `startsWith('--${DL}-')`,
      `$${DL}-a: 1px;`,
      `@include ${DL}-a;`,
      `'${DL}.accent'`,
    ];
    for (const line of trips) expect(offenders({ f: line }), line).toEqual(['f:1']);
    for (const line of [`--${DL}x: 1`, 'dl-token-migration', `--${'vgk'}-role-x: red`]) {
      expect(offenders({ f: line }), line).toEqual([]);
    }
  });
});
