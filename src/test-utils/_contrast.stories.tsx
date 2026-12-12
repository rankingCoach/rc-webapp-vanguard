import type { CSSProperties, ReactNode } from 'react';
import { expect, within } from 'storybook/test';
import { ContrastVerdictError, contrastRatio, readContrast, toSrgb } from './contrast';
import {
  availableHostThemes,
  HOST_THEMES,
  HostThemeUnavailableError,
  readContrastInHostThemes,
  readHostThemes,
} from './host-themes/host-themes';
import { withoutStorybookTheme } from './storybook-preset-styles';

/** Self-tests for the contrast helper and the host-theme runner (test utils only; no component is measured). */
export default { title: 'Test utils/Contrast', parameters: { layout: 'fullscreen' } };

const Swatch = ({
  id,
  style,
  children = 'Aa',
  outer,
}: {
  id: string;
  style?: CSSProperties;
  children?: ReactNode;
  outer?: CSSProperties;
}) => (
  <div style={{ background: '#fff', padding: 4, ...outer }} data-testid={`${id}-outer`}>
    <span data-testid={id} style={{ display: 'inline-block', padding: 4, ...style }}>
      {children}
    </span>
  </div>
);

// WCAG luminance of sRGB 0.5 grey: ((0.5 + 0.055) / 1.055) ** 2.4 = 0.214041.
const GREY_ON_BLACK = (0.214041 + 0.05) / 0.05;
const WHITE_ON_GREY = 1.05 / (0.214041 + 0.05);

/** Within one 8-bit step: Chromium keeps legacy rgba() alpha in 8 bits (0.5 is 128/255), and paints with it. */
const expectRgb = (actual: string, expected: readonly [number, number, number]) => {
  const channels = toSrgb(actual)
    .slice(0, 3)
    .map((value) => value * 255);
  channels.forEach((value, index) =>
    expect(Math.abs(value - expected[index]), `${actual} vs rgb(${expected})`).toBeLessThanOrEqual(1),
  );
};

const withScheme = <T,>(scheme: 'light' | 'dark', read: () => T): T => {
  const root = document.documentElement;
  const previous = root.style.colorScheme;
  root.style.colorScheme = scheme;
  try {
    return read();
  } finally {
    root.style.colorScheme = previous;
  }
};

export const OpaqueAndTranslucent = {
  render: () => (
    <>
      <Swatch id="opaque" style={{ color: '#000', background: '#fff' }} />
      <Swatch id="translucent-fill" style={{ color: '#000', background: 'rgba(0, 0, 0, 0.5)' }} />
      <Swatch id="translucent-ink" style={{ color: 'rgba(0, 0, 0, 0.5)' }} />
      <Swatch id="transparent-on-ancestor" outer={{ background: '#123456' }} style={{ color: '#fff' }} />
      <Swatch id="opacity-group" outer={{ opacity: 0.5, background: '#000' }} style={{ color: '#fff' }} />
      <Swatch id="fill-colour" style={{ color: '#000', WebkitTextFillColor: '#fff', background: '#000' }} />
    </>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const read = (id: string) => readContrast(canvas.getByTestId(id));

    expect(read('opaque')).toEqual({
      ratio: 21,
      text: 'rgb(0, 0, 0)',
      backing: 'rgb(255, 255, 255)',
      ink: 'rgb(0, 0, 0)',
    });

    const fill = read('translucent-fill');
    expectRgb(fill.backing, [127.5, 127.5, 127.5]);
    expect(fill.text).toBe('rgb(0, 0, 0)');
    expect(fill.ratio).toBeCloseTo(GREY_ON_BLACK, 1);

    const ink = read('translucent-ink');
    expectRgb(ink.text, [127.5, 127.5, 127.5]);
    expect(ink.backing).toBe('rgb(255, 255, 255)');
    expect(ink.ratio).toBeCloseTo(WHITE_ON_GREY, 1);

    expect(read('transparent-on-ancestor')).toMatchObject({ backing: 'rgb(18, 52, 86)', text: 'rgb(255, 255, 255)' });

    // Group opacity fades the black fill and the white text together onto the white backdrop behind the group.
    const group = read('opacity-group');
    expectRgb(group.backing, [127.5, 127.5, 127.5]);
    expect(group.text).toBe('rgb(255, 255, 255)');
    expect(group.ratio).toBeCloseTo(WHITE_ON_GREY, 1);

    expect(read('fill-colour')).toMatchObject({ ratio: 21, text: 'rgb(255, 255, 255)', ink: 'rgb(255, 255, 255)' });
  },
};

export const LightDarkAndModernColours = {
  render: () => (
    <>
      <Swatch
        id="light-dark"
        outer={{ background: 'transparent' }}
        style={{ color: 'light-dark(#000, #fff)', background: 'light-dark(#fff, #000)' }}
      />
      <Swatch id="oklab" style={{ color: 'oklab(0 0 0)', background: 'oklch(1 0 0)' }} />
      <Swatch
        id="p3"
        style={{ color: 'color(display-p3 1 1 1)', background: 'color-mix(in oklab, #000 100%, #fff)' }}
      />
    </>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const element = canvas.getByTestId('light-dark');
    expect(withScheme('light', () => readContrast(element))).toMatchObject({
      ratio: 21,
      text: 'rgb(0, 0, 0)',
      backing: 'rgb(255, 255, 255)',
    });
    expect(withScheme('dark', () => readContrast(element))).toMatchObject({
      ratio: 21,
      text: 'rgb(255, 255, 255)',
      backing: 'rgb(0, 0, 0)',
    });

    expect(readContrast(canvas.getByTestId('oklab'))).toMatchObject({
      text: 'rgb(0, 0, 0)',
      backing: 'rgb(255, 255, 255)',
    });
    const p3 = readContrast(canvas.getByTestId('p3'));
    expect(p3.ratio).toBeCloseTo(21, 2);
    expectRgb(p3.text, [255, 255, 255]);
    expect(p3.backing).toBe('rgb(0, 0, 0)');
    expect(toSrgb('oklab(0.5 0 0 / 25%)')[3]).toBeCloseTo(0.25, 6);
    expect(contrastRatio([1, 1, 1, 1], [1, 1, 1, 1])).toBe(1);
  },
};

export const TransparentChainLandsOnCanvas = {
  beforeEach: withoutStorybookTheme,
  render: () => <Swatch id="bare" outer={{ background: 'transparent' }} style={{ color: '#767676' }} />,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const element = within(canvasElement).getByTestId('bare');
    for (let node: Element | null = element; node; node = node.parentElement) {
      expect(getComputedStyle(node).backgroundColor, node.tagName).toBe('rgba(0, 0, 0, 0)');
    }
    const light = withScheme('light', () => readContrast(element));
    expect(light.backing).toBe('rgb(255, 255, 255)');
    // #767676 on white is the classic 4.54:1 boundary grey.
    expect(light.ratio).toBeCloseTo(4.54, 2);
    const dark = withScheme('dark', () => readContrast(element));
    expect(dark.backing).not.toBe('rgb(255, 255, 255)');
    expect(readContrast(element, { canvas: '#000' }).backing).toBe('rgb(0, 0, 0)');
  },
};

export const FailsLoudlyWithoutAVerdict = {
  render: () => (
    <>
      <Swatch id="gradient" outer={{ background: 'linear-gradient(#fff, #000)' }} style={{ color: '#000' }} />
      <Swatch
        id="image"
        style={{ color: '#000', backgroundImage: 'url("data:image/gif;base64,R0lGODlhAQABAAAAACw=")' }}
      />
      <Swatch id="filter" outer={{ filter: 'invert(1)' }} style={{ color: '#000' }} />
      <Swatch id="blend" style={{ color: '#000', mixBlendMode: 'difference' }} />
      <Swatch
        id="clip-text"
        style={{ color: 'transparent', background: '#000', backgroundClip: 'text', WebkitBackgroundClip: 'text' }}
      />
      <Swatch id="hidden" style={{ color: '#000', visibility: 'hidden' }} />
    </>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const verdict = (id: string) => () => readContrast(canvas.getByTestId(id));
    expect(verdict('gradient')).toThrow(ContrastVerdictError);
    expect(verdict('gradient')).toThrow(/data-testid="gradient-outer".* has background-image: linear-gradient/);
    expect(verdict('image')).toThrow(/background-image: url/);
    expect(verdict('filter')).toThrow(/filter: invert\(1\)/);
    expect(verdict('blend')).toThrow(/mix-blend-mode: difference/);
    expect(verdict('clip-text')).toThrow(/background-clip: text/);
    expect(verdict('hidden')).toThrow(/is not painted/);
    expect(() => toSrgb('not-a-colour')).toThrow(ContrastVerdictError);
    expect(() => readContrast(document.createElement('span'))).toThrow(/not in the document/);
  },
};

export const HostThemeRunner = {
  render: () => (
    <Swatch id="hosted" outer={{ background: 'var(--p100)' }} style={{ color: 'var(--fn-fg)' }}>
      Hosted label
    </Swatch>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const element = within(canvasElement).getByTestId('hosted');
    const root = document.documentElement;
    const before = {
      scheme: root.getAttribute('data-color-scheme'),
      colorScheme: root.style.colorScheme,
      disabled: Array.from(document.styleSheets).map((sheet) => sheet.disabled),
      ink: getComputedStyle(element).color,
    };
    const compiled = availableHostThemes().length === HOST_THEMES.length;
    if (!compiled) {
      // A checkout without the compiled rc sheets says how to get them instead of measuring less.
      expect(() => readHostThemes(() => 0)).toThrow(HostThemeUnavailableError);
      expect(() => readHostThemes(() => 0)).toThrow(/compile-host-themes\.mjs/);
    }
    const ink = readHostThemes(() => getComputedStyle(element).color, { skipUnavailable: true });
    expect(Object.keys(ink)).toEqual(availableHostThemes().flatMap((theme) => [`${theme}Light`, `${theme}Dark`]));
    if (compiled) {
      // Direct Channel ships without dark tokens; the dark-enabled build flips --fn-fg with the scheme.
      expect(ink.directChannelShippedLight).toBe('rgb(38, 51, 73)');
      expect(ink.directChannelShippedDark).toBe('rgb(38, 51, 73)');
      expect(ink.directChannelDarkEnabledLight).toBe('rgb(38, 51, 73)');
      expect(ink.directChannelDarkEnabledDark).toBe('rgb(246, 249, 252)');
      const fills = readHostThemes(
        () => getComputedStyle(canvasElement.querySelector('[data-testid="hosted-outer"]')!).backgroundColor,
      );
      expect(fills.directChannelShippedLight).toBe('rgb(221, 240, 245)');
      expect(fills.storybookLight).not.toBe(fills.directChannelShippedLight);
      const readings = readContrastInHostThemes(element);
      expect(Object.keys(readings)).toHaveLength(HOST_THEMES.length * 2);
      for (const reading of Object.values(readings)) expect(reading.ratio).toBeGreaterThanOrEqual(1);
      expect(readings.directChannelDarkEnabledDark!.text).toBe('rgb(246, 249, 252)');
    }
    // Errors name the mode they happened in.
    expect(() =>
      readHostThemes(
        () => {
          throw new Error('boom');
        },
        { themes: ['hostless'] },
      ),
    ).toThrow('hostlessLight: boom');
    // Everything is restored.
    expect(root.getAttribute('data-color-scheme')).toBe(before.scheme);
    expect(root.style.colorScheme).toBe(before.colorScheme);
    expect(Array.from(document.styleSheets).map((sheet) => sheet.disabled)).toEqual(before.disabled);
    expect(document.querySelector('style[data-host-theme]')).toBeNull();
    expect(getComputedStyle(element).color).toBe(before.ink);
  },
};
