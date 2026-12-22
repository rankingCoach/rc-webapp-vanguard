import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createReport, parse, ts } from './lib/common.mjs';
import { createTransform, rewriteSelectors } from './mui-class-selectors/index.mjs';
import { SLOT_MAP, STATE_MAP, slotOf } from './mui-class-selectors/map.mjs';

const root = path.resolve(__dirname, '..');
type Site = { reason: string; detail: string };
type SlotEvidence = { evidence: string; slots?: string[]; slotEvidence?: string };
const run = (file: string, input: string) => {
  const report = createReport('mui-class-selectors');
  const output = createTransform()(file, input, report);
  return { output, report };
};

const slotPattern = (slot: string) => new RegExp(`data-slot(?:=|['"]?\\s*:)\\s*['"\`{]*${slot}['"\`]`);

describe('mui-class-selectors: map matches the Vanguard source', () => {
  it.each(Object.entries<SlotEvidence>(SLOT_MAP))('%s sits on the element with the mapped slot', (cls, entry) => {
    const src = fs.readFileSync(path.join(root, entry.evidence), 'utf8').split('\n');
    const slots: string[] = entry.slots ?? [slotOf(cls)];
    const classLines = src.flatMap((l, i) => (l.includes(cls) ? [i] : []));
    expect(classLines.length, `${cls} not emitted in ${entry.evidence}`).toBeGreaterThan(0);
    if (entry.slotEvidence) {
      // the class is handed to a component that sets the slot on the element receiving it
      const target = fs.readFileSync(path.join(root, entry.slotEvidence), 'utf8');
      expect(slotPattern(slots[0]).test(target), `${slots[0]} not set in ${entry.slotEvidence}`).toBe(true);
      return;
    }
    // the slot of the first mapped element is within the same JSX element (60 lines around the class; class
    // lists built in a helper above the JSX, like Pagination's, sit up to ~45 lines away)
    const near = classLines.some((i) =>
      src.slice(Math.max(0, i - 60), i + 60).some((l) => slotPattern(slots[0]).test(l)),
    );
    expect(near, `${slots[0]} not next to ${cls} in ${entry.evidence}`).toBe(true);
  });

  it.each(
    Object.entries(STATE_MAP).flatMap(([cls, bySlot]) =>
      Object.entries(bySlot).map(([slot, attr]) => [cls, slot, attr]),
    ),
  )('%s on %s → %s: that slot emits the attribute somewhere in src', (_cls, slot, attr) => {
    const name = /\[(data-[a-z-]+)\]/.exec(attr)?.[1] as string;
    const file = Object.values<SlotEvidence>(SLOT_MAP).find(
      (e) => slotOf(Object.keys(SLOT_MAP).find((k) => SLOT_MAP[k] === e) as string) === slot,
    )?.evidence as string;
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    expect(text.includes(name), `${name} not in ${file}`).toBe(true);
  });
});

describe('mui-class-selectors: input → output', () => {
  const cases: [string, string, string][] = [
    ['part class', '.root .MuiInputBase-root { color: red; }', '.root [data-slot="text-field-input"] { color: red; }'],
    [
      'inside :global()',
      ':global(.MuiDrawer-paper) { width: 1px; }',
      ':global([data-slot="drawer-paper"]) { width: 1px; }',
    ],
    [
      'state class compounded with a mapped part',
      '.MuiToggleButton-root.Mui-selected { x: 1 }',
      '[data-slot="toggle-button"][data-pressed] { x: 1 }',
    ],
    [
      'two slots behind one class become :is()',
      '.a .MuiOutlinedInput-input { x: 1 }',
      '.a :is([data-slot="text-field-control"], [data-slot="select-trigger"]) { x: 1 }',
    ],
    [
      'selector lists',
      '.MuiSlider-thumb, .MuiSlider-track { x: 1 }',
      '[data-slot="slider-thumb"], [data-slot="slider-track"] { x: 1 }',
    ],
  ];
  it.each(cases)('%s', (_, input, expected) => {
    expect(run('/x/a.scss', input).output).toBe(expected);
    expect(run('/x/a.scss', expected).output).toBe(expected);
  });

  it('lists what it cannot map and leaves it', () => {
    const input = '.MuiPaper-root { a: 1 }\n.x { &.Mui-selected { b: 1 } }\n.MuiChip-root.Mui-selected { c: 1 }\n';
    const { output, report } = run('/x/a.scss', input);
    expect(output).toBe(input.replace('.MuiChip-root.Mui-selected', '[data-slot="chip"].Mui-selected'));
    expect(report.skipped.map((s: Site) => [s.reason, s.detail])).toEqual([
      ['unmapped-class', '.MuiPaper-root'],
      ['state-class-without-part-in-compound', '.Mui-selected'],
      ['state-class-on-a-part-without-that-attribute', '.Mui-selected'],
    ]);
  });

  it('rewrites selectors in TS strings, lists bare class names', () => {
    const input = `el.querySelector('.MuiInputBase-root');\nconst c = <div className="Mui-selected" />;`;
    const { output, report } = run('/x/a.tsx', input);
    expect(output).toBe(
      `el.querySelector('[data-slot="text-field-input"]');\nconst c = <div className="Mui-selected" />;`,
    );
    expect(report.skipped.map((s: Site) => s.reason)).toEqual(['bare-class-name-in-code']);
  });

  it('output keeps the string valid: double-quoted, single-quoted and template literals', () => {
    const input = [
      'styleOf(el, "slider", ".MuiSlider-thumb");',
      "styleOf(el, 'slider', '.MuiSlider-thumb');",
      'styleOf(el, `slider`, `.MuiSlider-thumb`);',
      'styleOf(el, `${a}`, `${a} .MuiSlider-thumb ${b}`);',
    ].join('\n');
    const { output } = run('/x/a.tsx', input);
    expect(output).toBe(
      [
        `styleOf(el, "slider", "[data-slot='slider-thumb']");`,
        `styleOf(el, 'slider', '[data-slot="slider-thumb"]');`,
        'styleOf(el, `slider`, `[data-slot="slider-thumb"]`);',
        'styleOf(el, `${a}`, `${a} [data-slot="slider-thumb"] ${b}`);',
      ].join('\n'),
    );
    expect(parse('/x/a.tsx', output).parseDiagnostics).toEqual([]);
  });

  it("keeps the caller's escaped quotes; every emitted selector works in a real querySelector (R1-5 F2)", () => {
    const input = [
      'document.querySelector(".MuiSlider-thumb [aria-label=\\"John\'s task\\"]");',
      'document.querySelector(".MuiSlider-thumb");',
      'document.querySelector(\'.MuiSlider-thumb [aria-label="x"]\');',
      'document.querySelector(`.MuiSlider-thumb [aria-label="x"]`);',
    ].join('\n');
    const { output } = run('/x/a.tsx', input);
    expect(output.split('\n')[0]).toBe(
      'document.querySelector("[data-slot=\'slider-thumb\'] [aria-label=\\"John\'s task\\"]");',
    );
    const sf = parse('/x/a.tsx', output);
    expect(sf.parseDiagnostics).toEqual([]);
    const selectors: string[] = [];
    const visit = (node: Parameters<typeof ts.forEachChild>[0]) => {
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) selectors.push(node.text);
      ts.forEachChild(node, visit);
    };
    visit(sf);
    expect(selectors).toHaveLength(4);
    for (const selector of selectors) expect(() => document.querySelector(selector), selector).not.toThrow();
  });

  it('preserves a class-like string inside a quoted attribute value used by querySelector (R1-9 F6)', () => {
    const input = [
      String.raw`document.querySelector(".MuiSlider-thumb [aria-label=\"hint .MuiSlider-thumb\"]");`,
      `document.querySelector('.MuiSlider-thumb [aria-label="hint .MuiSlider-thumb"]');`,
    ];
    const parent = document.createElement('span');
    const child = document.createElement('span');
    parent.setAttribute('data-slot', 'slider-thumb');
    child.setAttribute('aria-label', 'hint .MuiSlider-thumb');
    parent.append(child);
    const fixture = document.createElement('div');
    fixture.append(parent);

    for (const selector of input) {
      const { output, report } = run('/x/a.tsx', selector);
      expect(new Function('document', `return ${output}`)(fixture)).toBe(child);
      expect(report.counts).toEqual({ '.MuiSlider-thumb': 1 });
    }
  });

  it('preserves a quoted attribute value split by a template interpolation', () => {
    const input = 'document.querySelector(`.MuiSlider-thumb [aria-label="hint ${prefix} ] .MuiSlider-thumb"]`);';
    const fixture = document.createElement('div');
    fixture.innerHTML = '<span data-slot="slider-thumb"><span aria-label="hint blue ] .MuiSlider-thumb"></span></span>';
    const { output, report } = run('/x/a.tsx', input);
    expect(new Function('document', 'prefix', `return ${output}`)(fixture, 'blue')).toBe(fixture.querySelector('[aria-label]'));
    expect(report.counts).toEqual({ '.MuiSlider-thumb': 1 });
  });

  it('rewriteSelectors keeps specificity: one attribute per class', () => {
    expect(rewriteSelectors('.MuiMenu-paper').text).toBe('[data-slot="menu-paper"]');
  });
});

// Every design-language token 5.0 removed: each read is listed with its successor from codemods/dl-token-migration.md.
describe('mui-class-selectors: removed design-language tokens', () => {
  it.each([
    ['/x/a.scss', `.a {\n  color: var(--dl-data-alt-strong);\n}\n.b { background: var(--dl-tint-press, #eee); }\n.c { color: var(--dl-data-alt-strong-x); }\n`, [2, 4]],
    ['/x/a.tsx', `const style = {\n  color: 'var(--dl-tint-press)',\n};\n`, [2]],
  ])('lists each read in %s and changes nothing', (file, input, lines) => {
    const { output, report } = run(file, input);
    expect(output).toBe(input);
    expect(report.skipped.map((s: Site & { line: number }) => [s.line, s.reason])).toEqual(
      lines.map((line) => [line, 'removed-token']),
    );
  });

  it('still rewrites the MUI selectors in the same file', () => {
    const { output, report } = run('/x/b.scss', `.MuiInputBase-root { color: var(--dl-tint-press); }\n`);
    expect(output).not.toContain('.MuiInputBase-root');
    expect(report.skipped.map((s: Site) => [s.reason, s.detail])).toEqual([
      ['removed-token', '--dl-tint-press -> removed, no successor'],
    ]);
  });

  it.each([
    ['a role', '--dl-accent', '--dl-accent -> --vgk-role-accent (role.accent)'],
    ['a ground', '--dl-control-fill', '--dl-control-fill -> --vgk-ground-control-fill (ground.controlFill)'],
    ['a helper', '--dl-tag-fill', '--dl-tag-fill -> --status-badge-fill (no id)'],
    [
      'a theme read',
      '--dl-hi',
      '--dl-hi -> --agent-accent (read the theme variable, fallback --vgk-role-hi-fallback)',
    ],
    ['a deleted name', '--dl-shell-fg', '--dl-shell-fg -> removed, no successor'],
  ])('names the successor of %s', (_kind, token, detail) => {
    const input = `.a { color: var(${token}); }\n`;
    const { output, report } = run('/x/c.scss', input);
    expect(output).toBe(input);
    expect(report.skipped.map((s: Site) => [s.reason, s.detail])).toEqual([['removed-token', detail]]);
  });

  it('matches the longest name: --dl-accent-on is not read as --dl-accent', () => {
    const { report } = run('/x/d.scss', '.a { color: var(--dl-accent-on); }\n');
    expect(report.skipped.map((s: Site) => s.detail)).toEqual(['--dl-accent-on -> --vgk-role-accent-on (role.accentOn)']);
  });
});
