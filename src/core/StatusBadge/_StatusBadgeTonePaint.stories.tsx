import type { Meta, StoryObj } from '@storybook/react-vite';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { renderToString } from 'react-dom/server';
import { expect } from 'storybook/test';
import { VanguardThemeProvider } from '../VanguardThemeProvider/VanguardThemeProvider';
import { StatusBadge, type StatusBadgeProps } from './StatusBadge';
import { getColorsBasedOnStatus } from './status-badge-get-colors-based-on-status';

/**
 * D39.2: toned badges paint from the module sheet (`data-tone` + `data-status`), never inline. Each badge is compared with a reference element that carries the
 * same classes and data attributes plus an explicit inline formula:
 * - default look (D18, host brand colours first): the host pair when both of its tokens are supplied, else the tone;
 * - classic and the designLanguage look: the look's tone (`--status-badge-fill/-fg`) only, so host theme tints no longer beat it.
 */
const meta = { title: 'Vanguard/StatusBadge/Tone Paint' } satisfies Meta;
export default meta;
type Story = StoryObj;

// Every status the colour map knows, plus no status (info) and an unknown one.
const statuses = [
  'live',
  'pending_verification',
  'NOT_APPROVED',
  'SCHEDULED',
  'ARCHIVED',
  'DRAFT',
  'DELETED',
  'ERROR',
  'deleted',
  'danger',
  'info',
  'PAUSED',
  'warning',
  'limitExcedeed',
  'ACTIVE',
  'success',
  'sent',
  'PUBLISHED',
  'connected',
  'published',
  'PUBLISHING',
  'publishing',
  'queued',
  'publishingStatic',
  'neutral',
  'not_sent',
  'published_variant',
  'ai',
  'ado',
  undefined,
  'unknown-status',
] as (StatusBadgeProps['status'] | undefined)[];
const shapes = [
  { size: 'default', hideIcon: false },
  { size: 'default', hideIcon: true },
  { size: 'compact', hideIcon: false },
  { size: 'compact', hideIcon: true },
] as const;
const cases = statuses.flatMap((status) => shapes.map((shape) => ({ status, ...shape })));
const toneOf: Record<string, string> = {
  '--s100': 'success',
  '--w100': 'warning',
  '--e100': 'danger',
  '--n100': 'neutral',
  '--fn-bg': 'neutral',
  '--i100': 'accent',
};

const palettes: Record<string, Record<string, string>> = {
  hostless: {},
  hosted: {
    '--s100': '#d2f3dd',
    '--s900': '#174e2b',
    '--w100': '#fbecc8',
    '--w900': '#5c3d00',
    '--e100': '#f4d0d0',
    '--e500': '#8e2424',
    '--e900': '#4a0d0d',
    '--n100': '#e3e7ee',
    '--n400': '#7a8699',
    '--n700': '#2f3a4c',
    '--i100': '#d7ecf7',
    '--i900': '#0b3a52',
    '--fn-bg': '#fafbfc',
    '--fn-fg-light': '#465670',
    '--fn-divider-gl': '#6a6a6a',
    '--a1100': '#efe1fb',
    '--a1500': '#6d2a9e',
    '--a1900': '#3a1157',
    '--a3100': '#e1f7f4',
    '--a3900': '#0f4d45',
  },
  partialDanger: { '--e500': '#8e2424' },
  knobs: {
    '--vgk-status-badge-danger-fill': '#ffe0e0',
    '--vgk-status-badge-danger-ink': '#700000',
    '--vgk-status-badge-danger-border-color': '#ff00ff',
    '--vgk-status-badge-outline-fill-opacity': '40%',
  },
};

type Case = (typeof cases)[number];
type Formula = (item: Case, palette: Record<string, string>) => Record<string, string>;

const facts = (item: Case) => {
  const { bgColor, textColor, borderColor } = getColorsBasedOnStatus(item.status as StatusBadgeProps['status']);
  const spinning = !item.hideIcon && (item.status === 'publishing' || item.status === 'queued');
  const tone = spinning ? 'accent' : toneOf[bgColor];
  return {
    bgColor,
    textColor,
    borderColor,
    tone,
    fill: spinning ? '--i100' : bgColor,
    ink: spinning ? '--i900' : textColor,
  };
};

/** Statuses without a tone (ai, ado, …): `backgroundColor: var(bg)`, `border: 1px solid var(border)` when set, inline. */
const untoned = (item: Case) => {
  const { bgColor, borderColor } = facts(item);
  return { 'background-color': `var(${bgColor})`, ...(borderColor && { border: `1px solid var(${borderColor})` }) };
};

/**
 * Default look (D18): the host pair first, then the tone. Review 64b: fill and ink come from one source, so the host
 * pair paints only when both of its tokens are supplied (pre-D39.2 inline paint mixed a lone host token with the tone).
 * The default-size danger tone is the paired danger paint, which the sheet resolves into `--status-badge-fill/-fg`.
 */
const hostFirstFormula: Formula = (item, palette) => {
  const { tone, fill, ink } = facts(item);
  if (!tone) return untoned(item);
  if (fill in palette && ink in palette) return { 'background-color': `var(${fill})`, color: `var(${ink})` };
  return { 'background-color': 'var(--status-badge-fill)', color: 'var(--status-badge-fg)' };
};
/** D39.2 in classic and the designLanguage look: the look's tone wins. */
const toneFirstFormula: Formula = (item) =>
  facts(item).tone
    ? { 'background-color': 'var(--status-badge-fill)', color: 'var(--status-badge-fg)' }
    : untoned(item);

/** A colour as the canvas paints it (RGBA bytes): the host pair may compute to color(srgb …), same pixels (review 64b). */
const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
const rgba = (color: string) => {
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = 'transparent';
  probe.fillStyle = color;
  probe.fillRect(0, 0, 1, 1);
  return Array.from(probe.getImageData(0, 0, 1, 1).data).join(',');
};
/** Same paint: identical values, or colours (fill, ink, border colour) that paint the same pixel. */
const samePaint = (actual: string[], expected: string[]) =>
  actual.every(
    (value, index) => value === expected[index] || ([0, 1, 4].includes(index) && rgba(value) === rgba(expected[index])),
  );

const paint = (element: Element) => {
  const style = getComputedStyle(element);
  return [style.backgroundColor, style.color, style.borderTopStyle, style.borderTopWidth, style.borderTopColor];
};

const withLook = (look: string | null) => () => {
  const restoreTheme = withoutStorybookTheme();
  const { body } = document;
  const prior = body.getAttribute('data-design-language');
  if (look === null) body.removeAttribute('data-design-language');
  else body.setAttribute('data-design-language', look);
  return () => {
    restoreTheme();
    if (prior === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', prior);
  };
};

const render = () => (
  <div data-testid="badges" style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
    {cases.map((item, index) => (
      <StatusBadge
        key={index}
        status={item.status as StatusBadgeProps['status']}
        text="Label"
        translate={false}
        size={item.size}
        hideIcon={item.hideIcon}
      />
    ))}
  </div>
);

/** Compare every badge, palette and scheme with a reference element painted by `formula`. */
const compare = (canvasElement: HTMLElement, formula: Formula) => {
  const wrapper = canvasElement.querySelector<HTMLElement>('[data-testid=badges]')!;
  const badges = Array.from(wrapper.querySelectorAll<HTMLElement>(':scope > [data-slot=status-badge]'));
  expect(badges).toHaveLength(cases.length);
  const root = document.documentElement;
  const previousScheme = root.getAttribute('data-color-scheme');
  const mismatches: string[] = [];
  try {
    for (const [name, palette] of Object.entries(palettes)) {
      for (const [token, value] of Object.entries(palette)) wrapper.style.setProperty(token, value);
      for (const scheme of ['light', 'dark']) {
        root.setAttribute('data-color-scheme', scheme);
        root.style.colorScheme = scheme;
        badges.forEach((badge, index) => {
          const item = cases[index];
          const { tone } = facts(item);
          const label = `${name}/${scheme}/${String(item.status)}/${item.size}${item.hideIcon ? '/no-icon' : ''}`;
          if (badge.dataset.tone !== tone) mismatches.push(`${label}: data-tone ${badge.dataset.tone} ≠ ${tone}`);
          if (tone && !badge.matches(`[data-slot="status-badge"][data-tone="${tone}"]`))
            mismatches.push(`${label}: rc tone selector`);
          if (tone) {
            const inline = ['background-color', 'color', '--status-badge-host-ink'].filter((property) =>
              badge.style.getPropertyValue(property),
            );
            if (inline.length) mismatches.push(`${label}: inline ${inline.join(', ')}`);
          }
          const reference = document.createElement('div');
          for (const { name: attribute, value } of Array.from(badge.attributes)) {
            if (attribute !== 'style') reference.setAttribute(attribute, value);
          }
          for (const [property, value] of Object.entries(formula(item, palette)))
            reference.style.setProperty(property, value);
          wrapper.append(reference);
          const [actual, expected] = [paint(badge), paint(reference)];
          reference.remove();
          if (!samePaint(actual, expected)) {
            mismatches.push(`${label}: ${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);
          }
        });
      }
      for (const token of Object.keys(palette)) wrapper.style.removeProperty(token);
    }
  } finally {
    if (previousScheme === null) root.removeAttribute('data-color-scheme');
    else root.setAttribute('data-color-scheme', previousScheme);
    root.style.colorScheme = '';
  }
  expect(mismatches).toEqual([]);
};

export const Classic: Story = {
  beforeEach: withLook(null),
  render,
  play: ({ canvasElement }) => {
    compare(canvasElement, toneFirstFormula);
    // Classic has no `--dl-*` tokens: its fallbacks must paint what the tokens paint, in both schemes.
    const wrapper = canvasElement.querySelector<HTMLElement>('[data-testid=badges]')!;
    const badges = Array.from(wrapper.querySelectorAll<HTMLElement>(':scope > [data-tone]'));
    const brand = { '--s500': '#227722', '--w500': '#aa6600', '--e500': '#aa2222', '--n500': '#556677' };
    const root = document.documentElement;
    const previousScheme = root.getAttribute('data-color-scheme');
    try {
      for (const palette of [{}, { ...brand, '--p500': '#7722aa', '--p700': '#441166', '--fn-fg-light': '#445566' }]) {
        for (const [token, value] of Object.entries(palette) as [string, string][])
          document.body.style.setProperty(token, value);
        for (const scheme of ['light', 'dark']) {
          root.setAttribute('data-color-scheme', scheme);
          root.style.colorScheme = scheme;
          const classic = badges.map(paint);
          document.body.setAttribute('data-design-language', '');
          const designLanguage = badges.map(paint);
          document.body.removeAttribute('data-design-language');
          expect(classic).toEqual(designLanguage);
          expect(classic.filter(([fill]) => rgba(fill).endsWith(',0'))).toEqual([]);
        }
        for (const token of Object.keys(palette)) document.body.style.removeProperty(token);
      }
    } finally {
      if (previousScheme === null) root.removeAttribute('data-color-scheme');
      else root.setAttribute('data-color-scheme', previousScheme);
      root.style.colorScheme = '';
    }
  },
};

export const DefaultLookKeepsHostFirst: Story = {
  beforeEach: withLook('default'),
  render,
  play: ({ canvasElement }) => compare(canvasElement, hostFirstFormula),
};

export const DesignLanguageToneWins: Story = {
  beforeEach: withLook(''),
  render,
  play: ({ canvasElement }) => {
    compare(canvasElement, toneFirstFormula);
    // The rework's point: with host theme tints present, the designLanguage paint is the tone, not the tint.
    const success = canvasElement.querySelector<HTMLElement>('[data-testid=badges] > [data-status=success]')!;
    const wrapper = canvasElement.querySelector<HTMLElement>('[data-testid=badges]')!;
    wrapper.style.setProperty('--s100', '#d2f3dd');
    wrapper.style.setProperty('--s900', '#174e2b');
    try {
      expect(rgba(getComputedStyle(success).backgroundColor)).not.toBe(rgba('#d2f3dd'));
      expect(rgba(getComputedStyle(success).color)).not.toBe(rgba('#174e2b'));
    } finally {
      wrapper.style.removeProperty('--s100');
      wrapper.style.removeProperty('--s900');
    }

    // Named exception (review 64 F1, unchanged from package 10): neutral ink follows a host --fn-fg-light when supplied.
    wrapper.style.setProperty('--fn-fg-light', '#eeeeee');
    try {
      for (const status of ['not_sent', 'neutral', 'ARCHIVED', 'DRAFT']) {
        const neutral = canvasElement.querySelector<HTMLElement>(`[data-testid=badges] > [data-status=${status}]`)!;
        expect(neutral.dataset.tone, status).toBe('neutral');
        expect(getComputedStyle(neutral).color, status).toBe('rgb(238, 238, 238)');
      }
    } finally {
      wrapper.style.removeProperty('--fn-fg-light');
    }
  },
};

/**
 * Review 64 F2: server HTML from a provider preset has no body switch until the client effect writes it. The badge's
 * own look marker lets the sheet paint before hydration: the host pair in the default look, the tone in the others.
 */
export const ServerMarkupPaintsWithoutBodySwitch: Story = {
  beforeEach: withLook(null),
  render: () => <div data-testid="server" style={{ '--s100': '#d2f3dd', '--s900': '#174e2b' } as CSSProperties} />,
  play: ({ canvasElement }) => {
    const host = canvasElement.querySelector<HTMLElement>('[data-testid=server]')!;
    for (const preset of ['default', 'designLanguage', 'classic'] as const) {
      host.innerHTML = renderToString(
        <VanguardThemeProvider config={{ preset }}>
          <StatusBadge status="success" text="Published" translate={false} />
        </VanguardThemeProvider>,
      );
      const badge = host.querySelector<HTMLElement>('[data-slot=status-badge]')!;
      expect(document.body.hasAttribute('data-design-language')).toBe(false);
      const { backgroundColor, color } = getComputedStyle(badge);
      if (preset === 'default') {
        expect(rgba(backgroundColor), preset).toBe(rgba('#d2f3dd'));
        expect(rgba(color), preset).toBe(rgba('#174e2b'));
      } else {
        const tone = document.createElement('span');
        tone.style.color = 'light-dark(#137a2a, #36c34f)';
        host.append(tone);
        expect(rgba(backgroundColor), preset).not.toBe(rgba('#d2f3dd'));
        expect(color, preset).toBe(getComputedStyle(tone).color);
      }
    }
    host.innerHTML = '';
  },
};
