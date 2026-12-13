import type { Meta, StoryObj } from '@storybook/react-vite';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { renderToString } from 'react-dom/server';
import { expect } from 'storybook/test';
import { VanguardThemeProvider } from '../VanguardThemeProvider/VanguardThemeProvider';
import { packageTenPaint } from './_spec-status-badge-package-ten';
import { StatusBadge } from './StatusBadge';

/**
 * Review 64b: paint before hydration. Server HTML carries the badge's look (`data-look`, from the provider preset);
 * the body switch is whatever the shell emitted until the client effect writes it. The badge must paint from its own
 * marker, never from the body state, with fill and ink from one source:
 * 1. host pair, when both host tokens of the tone resolve;
 * 2. else the look's tone (`--dl-tag-*`), when the document defines it (any body switch value);
 * 3. else nothing (transparent fill, inherited ink).
 * Classic keeps its 4.0 inline fill and inherited ink. designLanguage puts 2 before 1 (D39.2, the declared change).
 *
 * Every cell is also checked against package 10's inline formula: a cell may differ from it only for a declared reason.
 * Both sizes: the default-size danger badge has the paired danger paint, compact ones the plain host-first paint.
 */
const meta = { title: 'Vanguard/StatusBadge/Pre-hydration Paint' } satisfies Meta;
export default meta;
type Story = StoryObj;

const markers = ['classic', 'designLanguage', 'default'] as const;
const bodies = [
  ['absent', null],
  ['empty', ''],
  ['default', 'default'],
  ['legacy', 'true'],
] as const;
const tones = [
  { tone: 'danger', status: 'ERROR', fill: '--e100', ink: '--e500' },
  { tone: 'success', status: 'ACTIVE', fill: '--s100', ink: '--s900' },
  { tone: 'neutral', status: 'ARCHIVED', fill: '--n100', ink: '--n700' },
] as const;
const hosts: Record<string, Record<string, string>> = {
  none: {},
  pair: {
    '--e100': '#f4d0d0',
    '--e500': '#8e2424',
    '--s100': '#d2f3dd',
    '--s900': '#174e2b',
    '--n100': '#e3e7ee',
    '--n700': '#2f3a4c',
  },
  unpaired: { '--e500': '#ffffff' },
  // Watchdog edge pairs: achromatic, mid grey, named colours, alpha below 1 (rgba(), 8-digit hex, hsl with alpha).
  edgeOpaque: {
    '--e100': '#fff',
    '--e500': '#000',
    '--s100': '#808080',
    '--s900': 'white',
    '--n100': 'teal',
    '--n700': 'black',
  },
  edgeAlpha: {
    '--e100': 'rgba(200, 30, 30, 0.4)',
    '--e500': '#11223380',
    '--s100': '#d2f3dd80',
    '--s900': 'rgba(0, 0, 0, 0.75)',
    '--n100': 'hsl(210 20% 90% / 0.5)',
    '--n700': '#2f3a4cc0',
  },
};
const HOST_INK = '#1a1a1a';

type Marker = (typeof markers)[number];
type Tone = (typeof tones)[number];
type Size = 'default' | 'compact';
type Cell = {
  marker: Marker;
  body: string | null;
  bodyName: string;
  host: string;
  ownSwitch: boolean;
  tone: Tone;
  size: Size;
};
type Formula = Record<string, string>;

const cells: Cell[] = markers.flatMap((marker) =>
  bodies.flatMap(([bodyName, body]) =>
    Object.keys(hosts).flatMap((host) =>
      [true, false].flatMap((ownSwitch) =>
        tones.flatMap((tone) =>
          (['default', 'compact'] as const).map((size) => ({ marker, body, bodyName, host, ownSwitch, tone, size })),
        ),
      ),
    ),
  ),
);

const hostPair = (cell: Cell) => cell.tone.fill in hosts[cell.host] && cell.tone.ink in hosts[cell.host];
const NOTHING: Formula = { 'background-color': 'transparent', color: 'inherit' };
const TONE: Formula = { 'background-color': 'var(--dl-tag-fill)', color: 'var(--dl-tag-fg)' };

/** The contract above. */
const expected = (cell: Cell): Formula => {
  const { fill, ink } = cell.tone;
  const host = { 'background-color': `var(${fill})`, color: `var(${ink})` };
  const toned = cell.body !== null;
  if (cell.marker === 'classic') return { 'background-color': `var(${fill})`, color: 'inherit' };
  if (cell.marker === 'designLanguage') return toned ? TONE : hostPair(cell) ? host : NOTHING;
  return hostPair(cell) ? host : toned ? TONE : NOTHING;
};

const packageTenBody = (body: string | null) => (body === 'default' ? 'shadcn' : body);

/** Package 10 `StatusBadge.tsx` inline paint for the marker's look. */
const packageTen = (cell: Cell, body = cell.body): Formula =>
  packageTenPaint(
    { marker: cell.marker, fill: cell.tone.fill, ink: cell.tone.ink, size: cell.size, tone: cell.tone.tone },
    packageTenBody(body),
  );

const DL_TONE = 'D39.2 designLanguage tone wins';
const LONE = 'one host token alone never paints';
const MARKER_PAIR = 'default danger pair from the marker, not the body';
/** Why a cell may paint differently from package 10. Classic has no reason: it must never differ. */
const declared = (cell: Cell) => {
  const partial = !hostPair(cell) && (cell.tone.fill in hosts[cell.host] || cell.tone.ink in hosts[cell.host]);
  if (cell.marker === 'classic') return null;
  if (cell.marker === 'designLanguage' && cell.body !== null) return DL_TONE;
  if (partial) return LONE;
  const paired = cell.size === 'default' && cell.tone.tone === 'danger';
  if (cell.marker === 'default' && paired && hostPair(cell) && cell.body !== 'default') return MARKER_PAIR;
  return null;
};

/** A colour as the canvas paints it (RGBA bytes). */
const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
const rgba = (color: string) => {
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = 'transparent';
  probe.fillStyle = color;
  probe.fillRect(0, 0, 1, 1);
  return Array.from(probe.getImageData(0, 0, 1, 1).data).join(',');
};
/**
 * Paint comparison: classic must match byte for byte. The opted-in looks may write a host pair as color(srgb …) (the
 * 0 % srgb pairing gate, review 64b), so there the same pixel counts, and is tallied as a serialisation-only match.
 */
const SERIALISATION = 'same pixels, computed value written differently';
const samePaint = (cell: Cell, actual: string, expected: string, tallied: (name: string) => void) => {
  if (actual === expected) return true;
  if (cell.marker === 'classic') return false;
  const [a, e] = [JSON.parse(actual) as string[], JSON.parse(expected) as string[]];
  if (a.some((value, index) => rgba(value) !== rgba(e[index]))) return false;
  tallied(SERIALISATION);
  return true;
};

const paint = (element: Element) => {
  const style = getComputedStyle(element);
  return [style.backgroundColor, style.color];
};

const serverMarkup = (cell: Cell) =>
  renderToString(
    <VanguardThemeProvider config={{ preset: cell.marker, ownSwitch: cell.ownSwitch }}>
      <StatusBadge status={cell.tone.status} text="Label" translate={false} size={cell.size} />
    </VanguardThemeProvider>,
  );

export const MarkerPaintsWhateverTheBodySays: Story = {
  render: () => <div data-testid="shell" style={{ color: HOST_INK }} />,
  play: ({ canvasElement }) => {
    const restoreTheme = withoutStorybookTheme();
    const { body, documentElement: root } = document;
    const priorBody = body.getAttribute('data-design-language');
    const priorScheme = root.getAttribute('data-color-scheme');
    const shell = canvasElement.querySelector<HTMLElement>('[data-testid=shell]')!;
    const failures: string[] = [];
    // Per look: checks, checks equal to package 10, and the differing ones by declared reason.
    const tally: Record<string, Record<string, number>> = {};
    const count = (key: string, name: string) => {
      tally[key] ??= {};
      tally[key][name] = (tally[key][name] ?? 0) + 1;
    };
    // Review 64c F2: each check's identity as the DOM showed it (body attribute, look marker, tone, size, scheme).
    const visited: string[] = [];
    try {
      for (const cell of cells) {
        if (cell.body === null) body.removeAttribute('data-design-language');
        else body.setAttribute('data-design-language', cell.body);
        for (const [token, value] of Object.entries(hosts[cell.host])) shell.style.setProperty(token, value);
        shell.innerHTML = serverMarkup(cell);
        const badge = shell.querySelector<HTMLElement>('[data-slot=status-badge]')!;
        for (const scheme of ['light', 'dark']) {
          root.setAttribute('data-color-scheme', scheme);
          root.style.colorScheme = scheme;
          const label = `${cell.marker}/body:${cell.bodyName}/host:${cell.host}/own:${cell.ownSwitch}/${cell.tone.tone}/${cell.size}/${scheme}`;
          visited.push(
            JSON.stringify([
              badge.dataset.look ?? 'classic',
              body.getAttribute('data-design-language'),
              cell.host,
              cell.ownSwitch,
              badge.dataset.tone,
              badge.dataset.size,
              root.getAttribute('data-color-scheme'),
            ]),
          );
          const references = [expected(cell), packageTen(cell)].map((formula) => {
            const reference = document.createElement('div');
            for (const { name, value } of Array.from(badge.attributes)) {
              if (name !== 'style') reference.setAttribute(name, value);
            }
            for (const [property, value] of Object.entries(formula)) reference.style.setProperty(property, value);
            shell.append(reference);
            const result = JSON.stringify(paint(reference));
            reference.remove();
            return result;
          });
          const actual = JSON.stringify(paint(badge));
          const groups = [cell.marker, ...(cell.marker === 'default' && hostPair(cell) ? ['default host pair'] : [])];
          if (!samePaint(cell, actual, references[0], (name) => count(cell.marker, name)))
            failures.push(`${label}: ${actual} ≠ ${references[0]}`);
          for (const group of groups) count(group, 'checks');
          // Package 10 itself wrote its paired danger paint as color(srgb …): compare with it by pixel too.
          const tallyAll = (name: string) => {
            for (const group of groups) count(group, `package 10: ${name}`);
          };
          if (samePaint(cell, references[0], references[1], tallyAll)) {
            for (const group of groups) count(group, 'equal to package 10');
          } else {
            const reason = declared(cell);
            if (!reason)
              failures.push(`${label}: undeclared change from package 10 ${references[1]} → ${references[0]}`);
            else for (const group of groups) count(group, reason);
          }
          // Package 10's settled paint (after the provider wrote body[data-design-language=shadcn]): a default-look host
          // pair painted before hydration must equal it, so MARKER_PAIR removes a flash and changes no settled result.
          if (cell.marker === 'default' && hostPair(cell)) {
            body.setAttribute('data-design-language', 'default');
            const reference = document.createElement('div');
            for (const { name, value } of Array.from(badge.attributes)) {
              if (name !== 'style') reference.setAttribute(name, value);
            }
            for (const [property, value] of Object.entries(packageTen(cell, 'default')))
              reference.style.setProperty(property, value);
            shell.append(reference);
            const settled = JSON.stringify(paint(reference));
            reference.remove();
            if (cell.body === null) body.removeAttribute('data-design-language');
            else body.setAttribute('data-design-language', cell.body);
            if (samePaint(cell, actual, settled, (name) => count('default host pair', `settled: ${name}`)))
              count('default host pair', 'settled equal to package 10');
            else failures.push(`${label}: pre-hydration ${actual} ≠ package 10 settled ${settled}`);
          }
        }
        for (const token of Object.keys(hosts[cell.host])) shell.style.removeProperty(token);
      }
    } finally {
      shell.innerHTML = '';
      if (priorBody === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', priorBody);
      if (priorScheme === null) root.removeAttribute('data-color-scheme');
      else root.setAttribute('data-color-scheme', priorScheme);
      root.style.colorScheme = '';
      restoreTheme();
    }
    // Every combination exactly once, from rosters written out here, independent of the loops above.
    const roster = [
      ['classic', 'designLanguage', 'default'],
      [null, '', 'default', 'true'],
      ['none', 'pair', 'unpaired', 'edgeOpaque', 'edgeAlpha'],
      [true, false],
      ['danger', 'success', 'neutral'],
      ['default', 'compact'],
      ['light', 'dark'],
    ] as const;
    const expectedKeys = roster
      .reduce<unknown[][]>((keys, values) => keys.flatMap((key) => values.map((value) => [...key, value])), [[]])
      .map((key) => JSON.stringify(key));
    expect(visited.length).toBe(new Set(visited).size);
    expect([...visited].sort()).toEqual([...expectedKeys].sort());
    console.log(`PRE-HYDRATION MATRIX ${cells.length} cells x 2 schemes ${JSON.stringify(tally)}`);
    expect(failures).toEqual([]);
    // The counts, pinned (the browser runner forwards no console output from a play function). Derived by hand from the
    // dimensions; checks = cells × 2 schemes. Serialisation-only: the badge's host pair against the contract's raw token
    // (srgb pairing gate), package 10's paired danger (srgb) against the contract, the settled host pair against package 10.
    const S = SERIALISATION;
    expect(tally).toEqual({
      classic: { checks: 480, 'equal to package 10': 480 },
      default: {
        checks: 480,
        'equal to package 10': 428,
        [LONE]: 16,
        [MARKER_PAIR]: 36,
        [`package 10: ${S}`]: 12,
        [S]: 288,
      },
      'default host pair': {
        checks: 288,
        'equal to package 10': 252,
        [MARKER_PAIR]: 36,
        [`package 10: ${S}`]: 12,
        'settled equal to package 10': 288,
        [`settled: ${S}`]: 240,
      },
      designLanguage: { checks: 480, 'equal to package 10': 232, [DL_TONE]: 240, [LONE]: 8, [S]: 72 },
    });
    // The watchdog's acceptance terms: classic never differs; default-look host pairs differ only where the pair now
    // comes from the marker; the default look otherwise differs only for a lone host token.
    // Serialisation-only matches (same pixels) are tallied apart and are not a reason of their own.
    const reasons = (group: string) =>
      Object.keys(tally[group])
        .filter((key) => !key.includes(SERIALISATION))
        .sort();
    expect(tally.classic['equal to package 10']).toBe(tally.classic.checks);
    expect(Object.keys(tally.classic).sort()).toEqual(['checks', 'equal to package 10']);
    expect(reasons('default host pair')).toEqual(
      ['checks', 'equal to package 10', 'settled equal to package 10', MARKER_PAIR].sort(),
    );
    expect(tally['default host pair']['settled equal to package 10']).toBe(tally['default host pair'].checks);
    expect(reasons('default')).toEqual(['checks', 'equal to package 10', LONE, MARKER_PAIR].sort());
    expect(reasons('designLanguage')).toEqual(['checks', 'equal to package 10', DL_TONE, LONE].sort());
  },
};

/**
 * Review 64c F1: a host colour may leave channels missing (`none`), which paint as 0. Package 10 painted the host token
 * itself, so the pairing gate must not fill a missing channel from the partner token. Each palette leaves channels
 * missing in the fill or in the ink of every tone; the partner has non-zero channels and full alpha, so any borrowing
 * shows. Expected: package 10's paint (packageTenPaint; the default-size danger its settled paired paint, MARKER_PAIR).
 */
const missing: [string, string][] = [
  ['srgb r', 'color(srgb none 0.4 0.6)'],
  ['srgb g', 'color(srgb 0.2 none 0.6)'],
  ['srgb b', 'color(srgb 0.2 0.4 none)'],
  ['srgb rgb', 'color(srgb none none none)'],
  ['srgb alpha', 'color(srgb 0.2 0.4 0.6 / none)'],
  ['p3 r', 'color(display-p3 none 0.4 0.6)'],
  ['p3 g', 'color(display-p3 0.2 none 0.6)'],
  ['p3 b', 'color(display-p3 0.2 0.4 none)'],
  ['p3 rgb', 'color(display-p3 none none none)'],
  ['p3 alpha', 'color(display-p3 0.2 0.4 0.6 / none)'],
  ['hsl h', 'hsl(none 50% 40%)'],
  ['hsl s', 'hsl(210 none 40%)'],
  ['hsl l', 'hsl(210 50% none)'],
  ['hsl all', 'hsl(none none none)'],
  ['hsl alpha', 'hsl(210 50% 40% / none)'],
];
const missingPalettes = (['fill', 'ink'] as const).flatMap((role) =>
  missing.map(([name, value]) => {
    const [fill, ink] = role === 'fill' ? [value, '#336699'] : ['#ffffff', value];
    const palette: Record<string, string> = {};
    for (const tone of tones) Object.assign(palette, { [tone.fill]: fill, [tone.ink]: ink });
    return { name: `${role} ${name}`, palette };
  }),
);
/**
 * Unsupported input (decided by the watchdog, review 64d): an hsl host colour with `none` hue or saturation. Chromium
 * carries those into srgb by position (hue → red, saturation → green) and color-mix fills them from the other operand,
 * which no zero-weight term can match; package 10 itself painted such a token differently in the default-size danger
 * badge (its own color-mix) than in every other size and tone. The current paint is pinned so a change is noticed.
 */
const UNSUPPORTED = 'unsupported: hsl-none-hue/sat';
const unsupportedPaint: Record<string, string[]> = {
  'fill hsl h': ['color(srgb 0 0.2 0.2)', 'color(srgb 0.2 0.4 0.6)'],
  'fill hsl s': ['color(srgb 0.4 0 0.4)', 'color(srgb 0.2 0.4 0.6)'],
  'ink hsl h': ['color(srgb 1 1 1)', 'color(srgb 0 0.2 0.2)'],
  'ink hsl s': ['color(srgb 1 1 1)', 'color(srgb 0.4 0 0.4)'],
};
const missingLooks = [
  ['default', null],
  ['default', 'default'],
  ['designLanguage', null],
] as const;

export const MissingHostChannelsPaintAsPackageTen: Story = {
  render: () => <div data-testid="shell" style={{ color: HOST_INK }} />,
  play: ({ canvasElement }) => {
    const restoreTheme = withoutStorybookTheme();
    const { body } = document;
    const priorBody = body.getAttribute('data-design-language');
    const shell = canvasElement.querySelector<HTMLElement>('[data-testid=shell]')!;
    const failures: string[] = [];
    const visited = new Set<string>();
    const tally: Record<string, number> = {};
    const count = (name: string) => {
      tally[name] = (tally[name] ?? 0) + 1;
    };
    try {
      for (const { name, palette } of missingPalettes) {
        for (const [token, value] of Object.entries(palette)) shell.style.setProperty(token, value);
        for (const [marker, look] of missingLooks) {
          if (look === null) body.removeAttribute('data-design-language');
          else body.setAttribute('data-design-language', look);
          for (const tone of tones) {
            for (const size of ['default', 'compact'] as const) {
              shell.innerHTML = renderToString(
                <VanguardThemeProvider config={{ preset: marker }}>
                  <StatusBadge status={tone.status} text="Label" translate={false} size={size} />
                </VanguardThemeProvider>,
              );
              const badge = shell.querySelector<HTMLElement>('[data-slot=status-badge]')!;
              const cell = { marker, fill: tone.fill, ink: tone.ink, size, tone: tone.tone };
              const paired = marker === 'default' && size === 'default' && tone.tone === 'danger';
              const reference = document.createElement('div');
              for (const { name: attribute, value } of Array.from(badge.attributes)) {
                if (attribute !== 'style') reference.setAttribute(attribute, value);
              }
              const formula = packageTenPaint(cell, packageTenBody(paired ? 'default' : look));
              for (const [property, value] of Object.entries(formula)) reference.style.setProperty(property, value);
              shell.append(reference);
              const [actual, expected] = [paint(badge), paint(reference)];
              reference.remove();
              const label = `${name}/${marker}/body:${look}/${tone.tone}/${size}`;
              visited.add(label);
              if (!actual.some((value, index) => rgba(value) !== rgba(expected[index]))) count('equal to package 10');
              else if (name in unsupportedPaint && JSON.stringify(actual) === JSON.stringify(unsupportedPaint[name]))
                count(UNSUPPORTED);
              else failures.push(`${label}: ${JSON.stringify(actual)} ≠ package 10 ${JSON.stringify(expected)}`);
            }
          }
        }
        for (const token of Object.keys(palette)) shell.style.removeProperty(token);
      }
    } finally {
      shell.innerHTML = '';
      if (priorBody === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', priorBody);
      restoreTheme();
    }
    expect(failures).toEqual([]);
    // 30 palettes × 3 look/body states × 3 tones × 2 sizes, each once.
    expect(visited.size).toBe(540);
    // 4 unsupported palettes × 18 cells, less the 8 default-size danger cells that equal package 10's own color-mix.
    expect(tally).toEqual({ 'equal to package 10': 476, [UNSUPPORTED]: 64 });
  },
};
