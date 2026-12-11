import { describe, expect, test } from 'vitest';
import { compileScssFile } from './_spec-scss';

/** Knob reach on the compiled CSS: a registered knob covers every variant of the value it names (R1-10 F8). */
describe('Button focus-ring knobs reach every focus outline', () => {
  const css = compileScssFile('src/core/Button/Button.module.scss');
  const outlines = [...css.matchAll(/outline:\s*([^;}]+)/g)].map((m) => m[1].trim()).filter((v) => v !== 'none');
  const offsets = [...css.matchAll(/outline-offset:\s*([^;}]+)/g)].map((m) => m[1].trim());

  test('every outline width reads --vgk-button-focus-ring-width', () => {
    expect(outlines.length).toBeGreaterThan(2);
    expect(outlines.filter((v) => !v.startsWith('var(--vgk-button-focus-ring-width, 2px)'))).toEqual([]);
  });

  test('every outline offset reads --vgk-button-focus-ring-offset', () => {
    expect(offsets.length).toBeGreaterThan(2);
    expect(offsets.filter((v) => v !== 'var(--vgk-button-focus-ring-offset, 2px)')).toEqual([]);
  });
});
