import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { RC_THEMES } from '../../../.storybook/rc-host-theme';
import { HOST_THEME_SOURCES, HOST_THEMES } from './host-themes';

/**
 * The runner measures the same rc sheets the Storybook "Host theme" toolbar shows (.storybook/rc-themes/, refreshed
 * by scripts/refresh-rc-themes.mjs), not a private compile. An earlier private, git-ignored compile was silently
 * skipped when its glob keys did not match (dot-folder), so the sheets are now plain tracked imports.
 */
describe('host-theme runner sheets', () => {
  test('every rc host theme maps to a tracked toolbar sheet', () => {
    const rcThemes = HOST_THEMES.filter((theme) => theme.startsWith('directChannel'));
    expect(Object.keys(HOST_THEME_SOURCES).sort()).toEqual([...rcThemes].sort());
    for (const id of Object.values(HOST_THEME_SOURCES)) {
      expect(RC_THEMES.map((theme) => theme.id)).toContain(id);
      expect(fs.existsSync(path.resolve(__dirname, `../../../.storybook/rc-themes/${id}.css`))).toBe(true);
    }
  });

  test('no private compile is left', () => {
    expect(fs.existsSync(path.join(__dirname, 'compile-host-themes.mjs'))).toBe(false);
  });
});
