import { describe, expect, test } from 'vitest';
// @ts-expect-error plain ESM script, no declarations
import { orderCss } from './order-css.mjs';

// Watchdog (D7): the shipped stylesheet starts with the root entry's stylesheet byte for byte; common CSS follows.
describe('order-css', () => {
  const rootCss = '@layer a,b;.x{color:red}.y{color:blue}@media (min-width:1px){.x{top:0}}';

  test('keeps the root sheet as a byte prefix and appends only what the full build adds, in its order', () => {
    const full = '@layer a,b;.c{a:1}.x{color:red}.d{b:2}@media (min-width:1px){.x{top:0}}.y{color:blue}@layer c;';
    expect(orderCss(rootCss, full)).toEqual({ css: `${rootCss}.c{a:1}.d{b:2}@layer c;`, added: 3 });
  });

  test('a rule both sheets carry twice is appended once', () => {
    expect(orderCss('.x{a:1}', '.x{a:1}.x{a:1}').css).toBe('.x{a:1}.x{a:1}');
  });

  // D15: the MUI compat block stays the last block; the common CSS goes between the root part and it.
  test('keeps the MUI compat block last, after the appended common CSS', () => {
    const marker = '/*! vanguard:mui-compat (D15) must stay last */';
    const root = `.x{a:1}\n${marker}\n.compat{b:2}`;
    const full = `.c{a:1}.x{a:1}\n${marker}\n.compat{b:2}`;
    expect(orderCss(root, full)).toEqual({ css: `.x{a:1}\n.c{a:1}${marker}\n.compat{b:2}`, added: 1 });
  });

  test('fails when the full build lost a root rule', () => {
    expect(() => orderCss(rootCss, '.x{color:red}')).toThrow(/missing from the full build/);
  });
});
