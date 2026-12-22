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
    document.body.setAttribute('data-design-language', 'default');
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
      ['defaultLookLight', 'oklch(0.922 0 0)'],
      ['defaultLookDark', 'oklch(1 0 0 / 0.1)'],
    ] as const) {
      expect(styles[scheme].map(({ height, width, ink }) => [height, width, ink]))
        .toEqual(Array.from({ length: 3 }, () => ['22px', '1px', ink]));
      expect(styles[scheme][0].fill).not.toBe(styles[scheme][1].fill);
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
      [paint.defaultLookLight, 'oklch(1 0 0)', 'oklch(1 0 0)'],
      [paint.defaultLookDark, 'oklch(0.205 0 0)', 'oklch(0.985 0 0)'],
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

function pixel(context: CanvasRenderingContext2D, ...colors: string[]) {
  context.clearRect(0, 0, 1, 1);
  for (const color of colors) {
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
  }
  return context.getImageData(0, 0, 1, 1).data;
}

function luminance(color: Uint8ClampedArray) {
  const [red, green, blue] = Array.from(color, (byte) => {
    const channel = byte / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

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
    const probe = document.createElement('canvas').getContext('2d')!;
    const paint = readPresetStyles(() => badges.map((badge) => {
      const sample = document.createElement('span');
      sample.style.backgroundColor = 'var(--status-badge-fill)';
      badge.append(sample);
      const expectedFill = getComputedStyle(sample).backgroundColor;
      sample.remove();
      const style = getComputedStyle(badge);
      return {
        fillToken: style.getPropertyValue('--status-badge-fill').trim(),
        inkToken: style.getPropertyValue('--status-badge-fg').trim(),
        fill: style.backgroundColor,
        ink: style.color,
        labelInk: getComputedStyle(badge.querySelector('[data-slot="text"]')!).color,
        expectedFill,
        fillAlpha: pixel(probe, style.backgroundColor)[3],
      };
    }));
    for (const scheme of [paint.defaultLookLight, paint.defaultLookDark]) {
      for (const [index, badge] of scheme.entries()) {
        expect.soft(badge.fillToken).not.toBe('');
        expect.soft(badge.inkToken).not.toBe('');
        expect.soft(badge.fill).toBe(badge.expectedFill);
        const isOutline = index < tones.length && ['success', 'warning'].includes(expectedTones[index]);
        if (isOutline) expect.soft(badge.fillAlpha).toBe(0);
        else expect.soft(badge.fillAlpha).toBeGreaterThan(0);
        expect.soft(badge.labelInk).toBe(badge.ink);
      }
    }
  },
};

function dangerPalette(fill?: string, ink?: string): Story {
  return {
    beforeEach: PillBorders.beforeEach,
    render: () => (
      <div data-testid="danger-surface" style={{
        backgroundColor: 'var(--vgk-role-background)',
        ...(fill ? { '--e100': fill } : {}),
        ...(ink ? { '--e500': ink } : {}),
      }}>
        <StatusBadge status="danger" text="Failed" translate={false} />
        <span data-testid="preset-danger-pair" style={{
          backgroundColor: 'var(--vgk-status-badge-danger-fill)', color: 'var(--vgk-status-badge-danger-ink)',
        }} />
      </div>
    ),
    play: ({ canvasElement }) => {
      const wrapper = canvasElement.querySelector('[data-testid=danger-surface]')!;
      const badge = wrapper.querySelector('[data-slot=status-badge]')!;
      const label = badge.querySelector('[data-slot=text]')!;
      const preset = wrapper.querySelector('[data-testid=preset-danger-pair]')!;
      const probe = document.createElement('canvas').getContext('2d')!;
      const measure = () => {
        const surface = getComputedStyle(wrapper).backgroundColor;
        const background = getComputedStyle(badge).backgroundColor;
        const foreground = getComputedStyle(label).color;
        const presetStyle = getComputedStyle(preset);
        const backgroundLightness = luminance(pixel(probe, surface, background));
        const foregroundLightness = luminance(pixel(probe, surface, background, foreground));
        return {
          background,
          foreground,
          presetBackground: presetStyle.backgroundColor,
          presetForeground: presetStyle.color,
          ratio: (Math.max(backgroundLightness, foregroundLightness) + 0.05)
            / (Math.min(backgroundLightness, foregroundLightness) + 0.05),
        };
      };
      const { defaultLookLight, defaultLookDark } = readPresetStyles(measure);
      for (const [name, paint] of [['light', defaultLookLight], ['dark', defaultLookDark]] as const) {
        expect.soft(pixel(probe, paint.background)).toEqual(pixel(probe, fill && ink ? fill : paint.presetBackground));
        expect.soft(pixel(probe, paint.foreground)).toEqual(pixel(probe, fill && ink ? ink : paint.presetForeground));
        expect.soft(paint.ratio, `${name}: ${paint.foreground} on ${paint.background}`).toBeGreaterThanOrEqual(4.5);
      }
    },
  };
}

export const DangerWithoutHostPalette = dangerPalette();
export const DangerWithOnlyHostFill = dangerPalette('#f4d0d0');
export const DangerWithOnlyHostInk = dangerPalette(undefined, 'var(--vgk-role-err-fg)');
export const DangerWithPairedHostColors = dangerPalette('#f4d0d0', '#8e2424');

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
    for (const scheme of [paint.defaultLookLight, paint.defaultLookDark]) {
      for (const { width, labelWidth } of scheme) {
        expect.soft(width).toBeLessThan(150);
        expect.soft(width).toBeGreaterThan(labelWidth);
      }
    }
  },
};

export const DefaultBadgeShapes: Story = {
  beforeEach: PillBorders.beforeEach,
  render: () => (
    <>
      <StatusBadge status="connected" text="Connected" translate={false} />
      <StatusBadge status="warning" text="Warning" translate={false} />
      <StatusBadge status="danger" text="Danger" translate={false} />
      <span data-testid="transparent-fill" style={{ backgroundColor: 'color-mix(in srgb, transparent, transparent)' }} />
      <span data-testid="destructive-paint" style={{
        backgroundColor: 'light-dark(var(--vgk-role-err-fg), color-mix(in oklch, var(--vgk-role-err-fg) 60%, transparent))',
        color: 'light-dark(var(--vgk-role-background), var(--vgk-role-fg))',
      }} />
      <span data-testid="old-connected-fill" style={{ backgroundColor: 'var(--vgk-role-ok-soft)' }} />
      <span data-testid="old-danger-paint" style={{
        backgroundColor: 'var(--vgk-role-err-soft)', color: 'var(--vgk-role-err-fg)', borderColor: 'var(--vgk-role-line)',
      }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const badges = [...canvasElement.querySelectorAll<HTMLElement>('[data-slot=status-badge]')];
    expect(badges).toHaveLength(3);
    const measure = () => badges.map((badge) => {
      const style = getComputedStyle(badge);
      const label = getComputedStyle(badge.querySelector('[data-slot=text]')!);
      return {
        height: style.height,
        radius: style.borderTopLeftRadius,
        gap: style.columnGap,
        padding: style.paddingInlineStart,
        border: style.borderTopColor,
        fill: style.backgroundColor,
        ink: label.color,
        font: [label.fontSize, label.fontWeight],
      };
    });
    const reference = () => {
      const destructive = getComputedStyle(canvasElement.querySelector('[data-testid=destructive-paint]')!);
      return {
        outlineFill: getComputedStyle(canvasElement.querySelector('[data-testid=transparent-fill]')!).backgroundColor,
        destructiveFill: destructive.backgroundColor,
        destructiveInk: destructive.color,
      };
    };
    const actual = readPresetStyles(measure);
    const expected = readPresetStyles(reference);
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      const [connected, warning, danger] = actual[scheme];
      for (const badge of [connected, warning, danger]) {
        expect.soft(badge).toMatchObject({ height: '22px', radius: '999px', gap: '4px', padding: '8px', font: ['12px', '500'] });
      }
      expect.soft(connected.fill).toBe(expected[scheme].outlineFill);
      expect.soft(warning.fill).toBe(expected[scheme].outlineFill);
      expect.soft(danger).toMatchObject({
        fill: expected[scheme].destructiveFill,
        ink: expected[scheme].destructiveInk,
        border: 'rgba(0, 0, 0, 0)',
      });
    }

    canvasElement.style.setProperty('--s100', '#d2f3dd');
    canvasElement.style.setProperty('--s900', '#174e2b');
    canvasElement.style.setProperty('--e100', '#f4d0d0');
    canvasElement.style.setProperty('--e500', '#8e2424');
    canvasElement.style.setProperty('--fn-divider-gl', '#6a6a6a');
    const hosted = readPresetStyles(measure);
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      expect(hosted[scheme][2].border).toBe('rgb(106, 106, 106)');
      // The host pair paints exactly (review 64b: its computed value may be written color(srgb …)).
      const probe = document.createElement('canvas').getContext('2d')!;
      expect(pixel(probe, hosted[scheme][0].fill)).toEqual(pixel(probe, '#d2f3dd'));
      expect(pixel(probe, hosted[scheme][0].ink)).toEqual(pixel(probe, '#174e2b'));
      expect(pixel(probe, hosted[scheme][2].fill)).toEqual(pixel(probe, '#f4d0d0'));
      expect(pixel(probe, hosted[scheme][2].ink)).toEqual(pixel(probe, '#8e2424'));
    }

    for (const token of ['--s100', '--s900', '--e100', '--e500', '--fn-divider-gl']) canvasElement.style.removeProperty(token);
    canvasElement.style.setProperty('--vgk-status-badge-gap', '6px');
    canvasElement.style.setProperty('--vgk-status-badge-outline-fill-opacity', '100%');
    canvasElement.style.setProperty('--vgk-status-badge-danger-fill', 'var(--vgk-role-err-soft)');
    canvasElement.style.setProperty('--vgk-status-badge-danger-ink', 'var(--vgk-role-err-fg)');
    canvasElement.style.setProperty('--vgk-status-badge-danger-border-color', 'var(--vgk-role-line)');
    const restored = readPresetStyles(measure);
    const prior = readPresetStyles(() => {
      const connected = getComputedStyle(canvasElement.querySelector('[data-testid=old-connected-fill]')!);
      const danger = getComputedStyle(canvasElement.querySelector('[data-testid=old-danger-paint]')!);
      return {
        connected: { fill: connected.backgroundColor },
        danger: { fill: danger.backgroundColor, ink: danger.color, border: danger.borderTopColor },
      };
    });
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      expect(restored[scheme][0]).toMatchObject({ ...prior[scheme].connected, gap: '6px' });
      expect(restored[scheme][2]).toMatchObject({ ...prior[scheme].danger, gap: '6px' });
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
    expect([paint.defaultLookLight, paint.defaultLookDark]).toEqual([
      both(['rgb(19, 122, 42)', 'rgb(154, 88, 6)', 'oklch(0.577 0.245 27.325)']),
      both(['rgb(54, 195, 79)', 'rgb(239, 135, 0)', 'oklch(0.704 0.191 22.216)']),
    ]);
    for (const [name, value] of [['--s500', '#237254'], ['--w500', '#a65308'], ['--e500', '#9d294b']]) {
      canvasElement.style.setProperty(name, value);
    }
    expect(readPresetStyles(read).defaultLookLight).toEqual(both(['rgb(35, 114, 84)', 'rgb(166, 83, 8)', 'rgb(157, 41, 75)']));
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
      const { defaultLookLight, defaultLookDark } = readPresetStyles(measure);
      for (const paint of [defaultLookLight, defaultLookDark]) {
        expect.soft(paint.ado).toBe(paint.adoReference);
        expect.soft(paint.live).toBe(paint.liveReference);
      }
    };

    canvasElement.style.setProperty('--agent-base', '#005b75');
    canvasElement.style.setProperty('--s100', '#ccebdc');
    adoReference.style.backgroundColor = 'color-mix(in srgb, #005b75 12%, transparent)';
    liveReference.style.backgroundColor = '#ccebdc';
    expectDiscs();

    ado.style.setProperty('--status-badge-ado-background-color', '#cce0ed');
    adoReference.style.backgroundColor = '#cce0ed';
    expectDiscs();

    ado.style.removeProperty('--status-badge-ado-background-color');
    canvasElement.style.removeProperty('--agent-base');
    canvasElement.style.removeProperty('--s100');
    adoReference.style.backgroundColor = 'var(--vgk-role-tint)';
    liveReference.style.backgroundColor = 'var(--vgk-role-ok-soft)';
    expectDiscs();
  },
};
