// The compiled gate samples selector paths, including an alias path that fits in a descendant gap.
// Restoration also checks narrower stylesheet rules that win the same property's cascade. The proof covers
// the sampled paths and conditions. It does not compose unrelated inferred ancestors or model host DOM and CSS.
import { expect, test } from 'vitest';
import {
  type ThemeOverride,
  compareThemeOverrides,
  findCobrandOverrides,
  hitKey,
  inspectCobrandOverrides,
} from './_cobrand-overrides';
import { prepareRestorations, substituteCssValue } from './_cobrand-restoration';
import registry from '../src/vanguard-config/knobs.registry.json';
import { renderAll } from './generate-vanguard-config.mjs';
import { compileBundleStyles } from './_spec-css-bundles';

const knob = `--${'vgk'}-field-multiline-radius`;
const theme = '--buttons-border-radius';
const field = '.vanguard-input:not(.vanguard-input-small):not(.vanguard-input-grey) .MuiOutlinedInput-root';
const multiline = `body[data-design-language] ${field}.MuiInputBase-multiline`;

test('catches the original multiline radius overriding the wider field rule in the default look', () => {
  const css = `body[data-design-language] ${field} { border-radius: var(${theme}, 4px); }
    ${multiline} { border-radius: var(${knob}, 4px); }`;

  expect(findCobrandOverrides([{ file: 'InputBase.scss', css }])).toEqual([
    expect.objectContaining({ knob: 'field.multilineRadius', selector: multiline, property: 'border-radius', theme }),
  ]);
});

test('accepts the multiline radius with the reseller radius outermost', () => {
  const css = `body[data-design-language] ${field} { border-radius: var(${theme}, 4px); }
    ${multiline} { border-radius: var(${theme}, var(${knob}, 4px)); }`;

  expect(findCobrandOverrides([{ file: 'InputBase.scss', css }])).toEqual([]);
});

test.each([
  ['border-radius', 'border-top-left-radius'],
  ['border', 'border-color'],
  ['background-color', 'background'],
])('catches %s overridden by %s on the same element across stylesheets', (classic, switched) => {
  const selector = 'body[data-design-language] .control:has(.a, .b)';
  const hits = findCobrandOverrides([
    { file: 'classic.scss', css: `.control:has(.a, .b) { ${classic}: var(${theme}, 4px); }` },
    { file: 'default.scss', css: `${selector} { ${switched}: var(${knob}, 4px); }` },
  ]);

  expect(hits).toEqual([
    expect.objectContaining({ knob: 'field.multilineRadius', selector, property: switched, theme }),
  ]);
});

test('a width knob leaves the reseller color slot of a border shorthand to the color declaration', () => {
  const width = `--${'vgk'}-check-box-border-width`;
  const css = `.check { border: 2px solid var(--fn-brd-gl); }
    body[data-design-language] .check { border-width: var(${width}, 2px); }`;

  expect(inspectCobrandOverrides([{ file: 'check.scss', css }])).toEqual([
    expect.objectContaining({ knob: 'checkBox.borderWidth', theme: '--fn-brd-gl', disposition: 'disjoint slots' }),
  ]);
});

test('a compiled design-language role with a reseller variable outermost protects the rule', () => {
  const css = `body[data-design-language] { --vgk-role-line: var(--fn-divider-gl, #eee); }
    .card { border-color: var(--fn-divider-gl); }
    body[data-design-language] .card { border-color: var(--vgk-role-line); }`;

  expect(inspectCobrandOverrides([{ file: 'card.scss', css }])).toEqual([
    expect.objectContaining({ knob: 'role.line', theme: '--fn-divider-gl', disposition: 'theme-first role' }),
  ]);
});

test('a theme role in a knob fallback does not protect the rule', () => {
  const fill = `--${'vgk'}-field-fill`;
  const css = `body[data-design-language] { --vgk-ground-control-fill: var(--fn-bg, #fff); }
    .field { background: var(--fn-bg); }
    body[data-design-language] .field { background: var(${fill}, var(--vgk-ground-control-fill)); }`;

  expect(inspectCobrandOverrides([{ file: 'field.scss', css }])).toEqual([
    expect.objectContaining({ knob: 'field.fill', theme: '--fn-bg' }),
    expect.objectContaining({ knob: 'ground.controlFill', theme: '--fn-bg', disposition: 'theme-first role' }),
  ]);
  expect(findCobrandOverrides([{ file: 'field.scss', css }])).toEqual([
    expect.objectContaining({ knob: 'field.fill', theme: '--fn-bg', disposition: 'override' }),
  ]);
});

test('stripping the switch leaves the body selector available for matching', () => {
  const css = `body .field { border-radius: var(${theme}, 4px); }
    body[data-design-language] .field { border-radius: var(${knob}, 4px); }`;

  expect(findCobrandOverrides([{ file: 'field.scss', css }])).toEqual([
    expect.objectContaining({ knob: 'field.multilineRadius', theme }),
  ]);
});

test('an unconditional default rule can override a classic rule inside a media query', () => {
  const css = `@media (min-width: 700px) { .field { border-radius: var(${theme}, 4px); } }
    body[data-design-language] .field { border-radius: var(${knob}, 4px); }`;

  expect(findCobrandOverrides([{ file: 'field.scss', css }])).toEqual([
    expect.objectContaining({ knob: 'field.multilineRadius', theme }),
  ]);
});

test('one declared override cannot cover another selector and an unused declaration fails the gate', () => {
  const declared = {
    file: 'input.scss',
    sourceSelector: '.a',
    property: 'background',
    knob: 'field.fill',
    theme: '--fn-bg',
  };
  const moved = { ...declared, sourceSelector: '.b' };
  expect(compareThemeOverrides([declared], [moved])).toEqual({
    undeclared: [hitKey(moved)],
    stale: [hitKey(declared)],
  });
});

test('substitution expands a fallback role, preserving the reseller value through a color mix', () => {
  const fill = `--${'vgk'}-field-fill`;
  const values = new Map([
    [fill, 'initial'],
    ['--vgk-ground-control-fill', 'color-mix(in srgb, var(--fn-bg, white) 8%, transparent)'],
  ]);
  expect(substituteCssValue(`var(${fill}, var(--vgk-ground-control-fill))`, values)).toBe(
    'color-mix(in srgb, var(--fn-bg) 8%, transparent)',
  );
});

test('a same-rule alias can preserve the classic theme color alongside a separate mix input', () => {
  const css = `.skeleton { --shimmer: color-mix(in srgb, var(--fn-bg-hov-n-gl), white 24%); }
    body[data-design-language] .skeleton {
      --base: var(--fn-bg-hov-n-gl);
      --shimmer: color-mix(in srgb, var(--base), var(--vgk-role-skeleton-highlight) 24%);
    }`;
  expect(inspectCobrandOverrides([{ file: 'Skeleton.scss', css }])).toEqual([
    expect.objectContaining({ knob: 'role.skeletonHighlight', theme: '--fn-bg-hov-n-gl', disposition: 'theme retained' }),
  ]);
});

test.each(['.panel .axis', '.axis'])('finds the knob inherited from .panel on %s', (axis) => {
  const ink = `--${'vgk'}-charts-axis-label-ink`;
  const sheets = [
    { file: 'aliases.scss', css: `body[data-design-language] .panel { --local-ink: var(${ink}, red); }` },
    {
      file: 'paint.scss',
      css: `${axis} { color: var(--fn-fg-light); }
      body[data-design-language] ${axis} { --axis-ink: var(--local-ink); color: var(--axis-ink); }`,
    },
  ];
  const hits = findCobrandOverrides(sheets);
  expect(hits).toEqual([
    expect.objectContaining({
      file: 'paint.scss',
      property: 'color',
      knob: 'charts.axisLabelInk',
      theme: '--fn-fg-light',
    }),
  ]);
  expect(prepareRestorations(sheets)(hits[0], ink).paint('var(--fn-fg-light)')).toBe('var(--fn-fg-light)');
});

test('an inherited alias needs room for its ancestor and cannot replace a local alias', () => {
  const ink = `--${'vgk'}-charts-axis-label-ink`;
  const css = `body[data-design-language] .panel { --local-ink: var(${ink}, red); }
    .axis { color: var(--fn-fg-light); }
    body[data-design-language] > .axis { color: var(--local-ink, var(--fn-fg-light)); }
    body[data-design-language] .axis.local { --local-ink: var(--fn-fg-light); color: var(--local-ink); }`;
  expect(findCobrandOverrides([{ file: 'paint.scss', css }])).toEqual([]);
});

test.each([' !important', ''])('restoration checks a narrower state with priority %j', (priority) => {
  const ink = `--${'vgk'}-charts-axis-label-ink`;
  const selector = 'body[data-design-language] .axis';
  const active = `${selector}[data-state=active]`;
  const sheets = [
    {
      file: 'paint.scss',
      css: `.axis { color: var(--fn-fg-light); }
    ${selector} { color: var(${ink}, red); }
    ${active} { color: green${priority}; }`,
    },
  ];
  const [hit] = findCobrandOverrides(sheets);
  const { paint, blockedStates } = prepareRestorations(sheets)(hit, ink);
  expect(paint('var(--fn-fg-light)')).toBe('var(--fn-fg-light)');
  expect(paint('var(--fn-fg-light)', active)).toBe('green');
  expect(blockedStates('var(--fn-fg-light)')).toEqual([`paint.scss :: ${active} :: color`]);
});

test.each([
  ['the same colour', 'color-mix(in srgb, var(--fn-fg-light) 10%, transparent)', true],
  ['a fixed colour', 'red', false],
])('a rule shared by classic and the attribute overrides nothing only while the preset paints %s', (_, preset, same) => {
  const ink = `--${'vgk'}-charts-axis-label-ink`;
  const rule = `color: var(${ink}, color-mix(in srgb, var(--fn-fg-light, gray) 10%, transparent));`;
  const sheets = [
    {
      file: 'shared.scss',
      css: `body[data-design-language] { ${ink}: ${preset}; }
      body:not([data-design-language]) .axis { ${rule} }
      body[data-design-language] .axis { ${rule} }`,
    },
  ];
  const [hit] = findCobrandOverrides(sheets);
  expect(prepareRestorations(sheets)(hit, ink).repeatsClassic()).toBe(same);
});

test('the generator exposes an override and keeps selector quotes intact', () => {
  const override = {
    var: theme,
    file: 'InputBase.scss',
    selector: `.field[data-size="wide"]`,
    property: 'border-radius',
  };
  const withOverride = {
    ...registry,
    knobs: registry.knobs.map((entry) =>
      entry.id === 'field.multilineRadius' ? { ...entry, overridesTheme: [override] } : entry,
    ),
  };
  const generated = renderAll(withOverride);
  expect(generated['src/vanguard-config/knobs.generated.ts']).toContain(JSON.stringify(override));
  expect(generated['src/vanguard-config/vanguard-tokens.generated.css']).toBe(
    renderAll(registry)['src/vanguard-config/vanguard-tokens.generated.css'],
  );
});

type RegistryKnob = { id: string; var?: string; overridesTheme?: ThemeOverride[] };
const declared = (registry.knobs as RegistryKnob[]).flatMap((knob) =>
  (knob.overridesTheme ?? []).map(({ var: theme, selector, file, property, conditions, restore }) => ({
    knob: knob.id,
    knobVar: knob.var,
    theme,
    sourceSelector: selector,
    file,
    property,
    conditions,
    restore,
  })),
);

const prepareAudit = async () => {
  const bundles = await compileBundleStyles();
  const declarations = new Map(declared.map((entry) => [hitKey(entry), entry]));
  return Object.entries(bundles).map(([bundle, sheets]) => {
    const restoration = prepareRestorations(sheets);
    const knobVars = new Map((registry.knobs as RegistryKnob[]).map(({ id, var: name }) => [id, name]));
    const hits = findCobrandOverrides(sheets).filter(
      (hit) => !restoration(hit, knobVars.get(hit.knob)!).repeatsClassic(),
    );
    const stateSettings = hits.flatMap((hit) => {
      const entry = declarations.get(hitKey(hit));
      if (!entry?.knobVar || entry.restore === null) return [];
      return [{ hit, knob: entry.knobVar, value: entry.restore ?? `var(${entry.theme})` }];
    });
    return { bundle, sheets, hits, restore: prepareRestorations(sheets, stateSettings) };
  });
};
let audit: ReturnType<typeof prepareAudit> | undefined;
const compiled = () => (audit ??= prepareAudit());

test('compiled co-brand overrides match the registry in both directions', async () => {
  const bundles = await compiled();
  const [library, wordpress] = bundles;
  expect(library.sheets.length).toBeGreaterThan(wordpress.sheets.length);
  for (const { bundle, sheets } of bundles) {
    expect(
      sheets.some(({ file }) => file.endsWith('/InputBase.scss')),
      bundle,
    ).toBe(true);
    expect(
      sheets.some(({ file }) => file.endsWith('/mui-compat.scss')),
      bundle,
    ).toBe(true);
    const tokens = bundle === 'wordpress' ? 'vanguard-tokens.wordpress.generated.css' : 'vanguard-tokens.generated.css';
    expect(
      sheets.some(({ file }) => file.endsWith(`/${tokens}`)),
      bundle,
    ).toBe(true);
  }
  expect(new Set(declared.map(hitKey)).size, 'duplicate overridesTheme entries').toBe(declared.length);
  const hits = bundles.flatMap((entry) => entry.hits);
  expect(compareThemeOverrides(declared, hits)).toEqual({ undeclared: [], stale: [] });
}, 120_000);

test.each(declared.map((entry) => [hitKey(entry), entry] as const))(
  'classic paint can be restored or has a compiled blocker %s',
  async (key, entry) => {
    const bundles = await compiled();
    const matches = bundles.flatMap((bundle) =>
      bundle.hits.filter((hit) => hitKey(hit) === key).map((hit) => ({ hit, restore: bundle.restore })),
    );
    expect(matches.length).toBeGreaterThan(0);
    if (!entry.knobVar) throw new Error(`${entry.knob} is not a CSS token knob`);

    for (const { hit, restore } of matches) {
      const { paint, classic, blockedStates } = restore(hit, entry.knobVar);
      const direct = paint(`var(${entry.theme})`);
      const defaultPaint = paint();
      expect(defaultPaint).toBeDefined();
      expect(defaultPaint).not.toBe(classic);
      if (entry.restore === undefined) {
        expect(direct).toBe(classic);
        expect(blockedStates(`var(${entry.theme})`)).toEqual([]);
      } else {
        expect(direct).not.toBe(classic);
        if (entry.restore === null) {
          expect(direct).toBe(defaultPaint);
          expect(paint('magenta')).toBe(direct);
        } else {
          expect(paint(entry.restore)).toBe(classic);
          expect(blockedStates(entry.restore)).toEqual([]);
        }
      }
    }
  },
  120_000,
);
