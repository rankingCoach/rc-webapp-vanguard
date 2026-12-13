import postcss from 'postcss';
import { expect, test } from 'vitest';
import { compileScssFile } from '../../vanguard-config/_spec-scss';

/**
 * Review 64b: the toned paint must not depend on the body state before hydration. In the compiled sheet, every rule that
 * paints a toned badge (`background-color` / `color` on `.status-badge[data-tone]`) is keyed on the badge's own look
 * marker only, and reads host colours as a pair (both resolve or neither), never one host token on its own.
 */
const css = compileScssFile('src/core/StatusBadge/StatusBadge.module.scss');
const paintRules = (() => {
  const rules: { selectors: string[]; property: string; value: string }[] = [];
  postcss.parse(css).walkDecls(/^(background-color|color)$/, (decl) => {
    const rule = decl.parent as postcss.Rule;
    const selectors = rule.selectors.filter((s) => /\.status-badge\b[^ ]*\[data-tone/.test(s));
    if (selectors.length) rules.push({ selectors: rule.selectors, property: decl.prop, value: decl.value });
  });
  return rules;
})();

test('the toned paint rules exist', () => {
  expect(paintRules.length).toBeGreaterThan(0);
});

test('every toned paint selector is keyed on the badge look marker, never on the body switch', () => {
  const offending = paintRules.flatMap(({ selectors, property }) =>
    selectors.filter((s) => !s.includes('[data-look') || /\bbody\b/.test(s)).map((s) => `${s} { ${property} }`),
  );
  expect(offending).toEqual([]);
});

test('host colours paint only as a pair', () => {
  const unpaired = paintRules
    .filter(({ value }) => /--status-badge-host-(fill|ink)\b/.test(value))
    .map(({ selectors, property, value }) => `${selectors.join(', ')} { ${property}: ${value} }`);
  expect(unpaired).toEqual([]);
});

// Review 64d: the pair gate needs nothing above the color-mix floor the sheets already rely on. Relative colour syntax
// (`color(from …)`) would invalidate the whole declaration, and the badge paint, in browsers between the two floors.
test('no relative colour syntax in the badge sheet', () => {
  expect(css.match(/\b(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\(\s*from\b[^;]*/g) ?? []).toEqual([]);
});
