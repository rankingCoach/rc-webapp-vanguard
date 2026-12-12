import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { availableHostThemes } from './host-themes';

/**
 * The runner must see every sheet compile-host-themes.mjs writes. With a dot-folder (.generated/) Vite's
 * import.meta.glob keyed the files '.generated/…', not './.generated/…', so the runner's lookup missed, the Direct
 * Channel themes counted as unavailable and their self-tests were silently skipped.
 */
describe('compiled host-theme sheets', () => {
  const script = fs.readFileSync(path.join(__dirname, 'compile-host-themes.mjs'), 'utf8');
  const [, folder] = /const out = path\.join\(here, '([^']+)'\);/.exec(script) ?? [];

  test('the compile script names its output folder', () => {
    expect(folder).toBeTruthy();
  });

  test('every compiled sheet on disk is available to the runner', () => {
    const directory = path.join(__dirname, folder);
    const compiled = fs.existsSync(directory)
      ? fs
          .readdirSync(directory)
          .filter((file) => file.endsWith('.css'))
          .sort()
      : [];
    const expected = compiled.map((file) =>
      file.replace(/\.css$/, '').replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase()),
    );
    expect(
      availableHostThemes()
        .filter((theme) => theme.startsWith('directChannel'))
        .sort(),
    ).toEqual(expected.sort());
  });
});
