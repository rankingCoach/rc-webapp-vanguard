import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor } from 'storybook/test';
import { Tag } from '../TagList/Tag/Tag';
import { TagType } from '../TagList/Tag/TagType.enum';
import { StatusBadge } from './StatusBadge';
import badgeStyles from './StatusBadge.module.scss';

const meta = { title: 'Vanguard/Badges/Hostless border' } satisfies Meta;
export default meta;
type Story = StoryObj;

export const PillBorders: Story = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'shadcn');
    return () => {
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
      restoreTheme();
    };
  },
  render: () => (
    <>
      <Tag text="New" />
      <Tag text="Primary" type={TagType.primary} />
      <StatusBadge status="connected" text="Connected" />
    </>
  ),
  play: ({ canvasElement }) => {
    const pills = Array.from(canvasElement.querySelectorAll('[data-slot="tag"], [data-slot="status-badge"]'));
    expect(pills).toHaveLength(3);
    const styles = readPresetStyles(() => pills.map((pill) => {
      const css = getComputedStyle(pill);
      return {
        height: css.height,
        width: css.borderTopWidth,
        ink: css.borderTopColor,
        fill: css.backgroundColor,
        font: getComputedStyle(pill.querySelector('[data-slot="text"]')!).fontFamily,
      };
    }));
    expect(styles.designLanguageLight.map(({ width }) => width)).toEqual(['0px', '0px', '0px']);
    expect(styles.designLanguageDark.map(({ width }) => width)).toEqual(['0px', '0px', '0px']);
    for (const [scheme, ink] of [
      ['shadcnLight', 'oklch(0.922 0 0)'],
      ['shadcnDark', 'oklch(1 0 0 / 0.1)'],
    ] as const) {
      expect(styles[scheme].map(({ height, width, ink }) => [height, width, ink]))
        .toEqual(Array.from({ length: 3 }, () => ['22px', '1px', ink]));
      expect(styles[scheme][0].fill).not.toBe(styles[scheme][1].fill);
      expect(styles[scheme][2].fill).not.toBe('rgba(0, 0, 0, 0)');
      expect(styles[scheme].map(({ font }) => font)).toEqual(['system-ui', 'system-ui', 'system-ui']);
    }
  },
};

export const GlassAndLargeBadgeSurfaces: Story = {
  beforeEach: PillBorders.beforeEach,
  render: () => (
    <>
      <StatusBadge status="connected" text="Glass" variant="glass" />
      <StatusBadge status="connected" text="Large" variant="big" />
    </>
  ),
  play: ({ canvasElement }) => {
    const glass = canvasElement.querySelector<HTMLElement>('[data-variant="glass"]')!;
    const large = canvasElement.querySelector('[data-variant="big"]')!;
    canvasElement.style.color = 'rgb(135, 62, 92)';
    const layers = [badgeStyles.gradient, badgeStyles.mask, badgeStyles.mask2].map((name) =>
      large.querySelector(`.${name}`)!,
    );
    const paint = readPresetStyles(() => ({
      glass: getComputedStyle(glass).backgroundColor,
      glassInk: getComputedStyle(glass.querySelector('[data-slot="text"]')!).color,
      layers: layers.map((layer) => getComputedStyle(layer).backgroundColor),
    }));
    for (const [result, surface, ink] of [
      [paint.shadcnLight, 'oklch(1 0 0)', 'oklch(1 0 0)'],
      [paint.shadcnDark, 'oklch(0.205 0 0)', 'oklch(0.985 0 0)'],
    ] as const) {
      expect.soft(result.glass).not.toBe('rgba(0, 0, 0, 0)');
      expect.soft(result.glassInk).toBe(ink);
      expect.soft(result.layers).toEqual([surface, surface, surface]);
    }
  },
};

const tones = [
  ['connected', 'success'],
  ['warning', 'warning'],
  ['danger', 'danger'],
  ['ARCHIVED', 'neutral'],
  ['publishing', 'accent'],
] as const;

export const ToneVariablesReachBadgePaint: Story = {
  beforeEach: PillBorders.beforeEach,
  render: () => (
    <>
      {tones.map(([status, tone]) => <StatusBadge key={status} status={status} text={tone} />)}
      {tones.map(([status, tone]) => (
        <StatusBadge key={`compact-${status}`} status={status} text={tone} size="compact" hideIcon={status !== 'publishing'} />
      ))}
    </>
  ),
  play: ({ canvasElement }) => {
    const badges = [...canvasElement.querySelectorAll<HTMLElement>('[data-slot="status-badge"]')];
    const expectedTones = tones.map(([, tone]) => tone);
    expect(badges.map((badge) => badge.dataset.tone)).toEqual([...expectedTones, ...expectedTones]);
    const paint = readPresetStyles(() => badges.map((badge) => {
      const style = getComputedStyle(badge);
      return {
        fillToken: style.getPropertyValue('--dl-tag-fill').trim(),
        inkToken: style.getPropertyValue('--dl-tag-fg').trim(),
        fill: style.backgroundColor,
        ink: style.color,
        labelInk: getComputedStyle(badge.querySelector('[data-slot="text"]')!).color,
      };
    }));
    for (const scheme of [paint.shadcnLight, paint.shadcnDark]) {
      for (const badge of scheme) {
        expect.soft(badge.fillToken).not.toBe('');
        expect.soft(badge.inkToken).not.toBe('');
        expect.soft(badge.fill).not.toBe('rgba(0, 0, 0, 0)');
        expect.soft(badge.labelInk).toBe(badge.ink);
      }
    }
  },
};

export const BadgeFitsItsContent: Story = {
  beforeEach: PillBorders.beforeEach,
  render: () => (
    <div data-testid="block" style={{ width: 388 }}>
      <StatusBadge status="connected" text="Connected" />
      <StatusBadge status="connected" text="Compact" size="compact" />
    </div>
  ),
  play: ({ canvasElement }) => {
    const block = canvasElement.querySelector('[data-testid=block]')!;
    const badges = [...block.querySelectorAll('[data-slot=status-badge]')];
    expect(badges).toHaveLength(2);
    const readWidths = () => badges.map((badge) => {
      const label = badge.querySelector('[data-slot=text]')!;
      return {
        width: badge.getBoundingClientRect().width,
        labelWidth: label.getBoundingClientRect().width,
      };
    });
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.removeAttribute('data-design-language');
    try {
      expect(readWidths().map(({ width }) => width)).toEqual([388, 388]);
    } finally {
      if (previousLook !== null) document.body.setAttribute('data-design-language', previousLook);
    }

    const paint = readPresetStyles(readWidths);
    expect(paint.designLanguageLight.map(({ width }) => width)).toEqual([388, 388]);
    expect(paint.designLanguageDark.map(({ width }) => width)).toEqual([388, 388]);
    for (const scheme of [paint.shadcnLight, paint.shadcnDark]) {
      for (const { width, labelWidth } of scheme) {
        expect.soft(width).toBeLessThan(150);
        expect.soft(width).toBeGreaterThan(labelWidth);
      }
    }
  },
};

export const LargeBadgesKeepSemanticInk: Story = {
  beforeEach: PillBorders.beforeEach,
  render: () => (
    <>
      {(['success', 'warning', 'danger'] as const).map((status) => (
        <StatusBadge key={status} status={status} variant="big" text={status} />
      ))}
    </>
  ),
  play: async ({ canvasElement }) => {
    const badges = [...canvasElement.querySelectorAll('[data-variant=big]')];
    await waitFor(() => expect(badges.map((badge) => Boolean(badge.querySelector('[data-slot=icon] svg path'))))
      .toEqual([true, true, true]));
    const read = () => badges.map((badge) => ({
      glyph: getComputedStyle(badge.querySelector('[data-slot=icon] svg path')!).fill,
      text: getComputedStyle(badge.querySelector('[data-slot=text]')!).color,
    }));
    const paint = readPresetStyles(read);
    const both = (colors: string[]) => colors.map((ink) => ({ glyph: ink, text: ink }));
    expect([paint.shadcnLight, paint.shadcnDark]).toEqual([
      both(['rgb(19, 122, 42)', 'rgb(154, 88, 6)', 'oklch(0.577 0.245 27.325)']),
      both(['rgb(54, 195, 79)', 'rgb(239, 135, 0)', 'oklch(0.704 0.191 22.216)']),
    ]);
    for (const [name, value] of [['--s500', '#237254'], ['--w500', '#a65308'], ['--e500', '#9d294b']]) {
      canvasElement.style.setProperty(name, value);
    }
    expect(readPresetStyles(read).shadcnLight).toEqual(both(['rgb(35, 114, 84)', 'rgb(166, 83, 8)', 'rgb(157, 41, 75)']));
  },
};

export const LargeReverseBadgesKeepHostDiscPaint: Story = {
  beforeEach: PillBorders.beforeEach,
  render: () => (
    <>
      <StatusBadge status="ado" variant="big" iconVariant="reverse" text="New" />
      <StatusBadge status="live" variant="big" iconVariant="reverse" text="Live" />
      <span data-testid="ado-disc-reference" />
      <span data-testid="live-disc-reference" />
    </>
  ),
  play: async ({ canvasElement }) => {
    const disc = (status: string) => canvasElement.querySelector<HTMLElement>(`[data-status="${status}"] [data-slot="icon"]`);
    await waitFor(() => {
      expect(disc('ado')).toBeInTheDocument();
      expect(disc('live')).toBeInTheDocument();
    });
    const ado = disc('ado')!;
    const live = disc('live')!;
    const adoReference = canvasElement.querySelector<HTMLElement>('[data-testid="ado-disc-reference"]')!;
    const liveReference = canvasElement.querySelector<HTMLElement>('[data-testid="live-disc-reference"]')!;
    const measure = () => ({
      ado: getComputedStyle(ado).backgroundColor,
      live: getComputedStyle(live).backgroundColor,
      adoReference: getComputedStyle(adoReference).backgroundColor,
      liveReference: getComputedStyle(liveReference).backgroundColor,
    });
    const expectDiscs = () => {
      const { shadcnLight, shadcnDark } = readPresetStyles(measure);
      for (const paint of [shadcnLight, shadcnDark]) {
        expect.soft(paint.ado).toBe(paint.adoReference);
        expect.soft(paint.live).toBe(paint.liveReference);
      }
    };

    canvasElement.style.setProperty('--ado-base', '#005b75');
    canvasElement.style.setProperty('--s100', '#ccebdc');
    adoReference.style.backgroundColor = 'color-mix(in srgb, #005b75 12%, transparent)';
    liveReference.style.backgroundColor = '#ccebdc';
    expectDiscs();

    ado.style.setProperty('--status-badge-ado-background-color', '#cce0ed');
    adoReference.style.backgroundColor = '#cce0ed';
    expectDiscs();

    ado.style.removeProperty('--status-badge-ado-background-color');
    canvasElement.style.removeProperty('--ado-base');
    canvasElement.style.removeProperty('--s100');
    adoReference.style.backgroundColor = 'var(--dl-tint)';
    liveReference.style.backgroundColor = 'var(--dl-ok-soft)';
    expectDiscs();
  },
};
