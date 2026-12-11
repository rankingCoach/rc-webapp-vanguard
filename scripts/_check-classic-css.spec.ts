import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain .mjs script without types
import { classicView, stripDefaultOnlyRules } from './check-classic-css.mjs';

describe('check-classic-css: the classic view of a built stylesheet', () => {
  it('unwraps knob reads and drops the token layers', () => {
    const css = '@layer vanguard.defaults,vanguard.preset,vanguard.config;@layer vanguard.defaults{body{--vgk-a:1px}}.a{margin:var(--vgk-a,0)}';
    expect(classicView(css)).toBe('.a{margin:0}');
  });

  it('drops rules that only match under the switch (body[data-design-language]), and the @media they empty', () => {
    const css =
      '.a{color:red}body[data-design-language] .a{color:blue}' +
      '@media (max-width:767px){body[data-design-language] .a:has(>.b),body[data-design-language] .c{width:1px}}' +
      '@media (min-width:1px){.d{top:0}body[data-design-language] .d{top:1px}}';
    expect(stripDefaultOnlyRules(css)).toBe('.a{color:red}@media (min-width:1px){.d{top:0}}');
  });

  it('keeps a rule when one of its selectors also matches without the switch', () => {
    const css = 'body[data-design-language] .a,.b{color:blue}.c:is(body[data-design-language] *){top:0}';
    expect(stripDefaultOnlyRules(css)).toBe(css);
  });
});
