import type { CSSProperties, ReactNode } from 'react';
import { expect, within } from 'storybook/test';
import { applyHostTheme, DEFAULT_HOST_THEME } from '../../.storybook/rc-host-theme';
import { ContrastLayerError, ContrastVerdictError, contrastRatio, readContrast, toSrgb } from './contrast';
import { readContrastOrGlyphs } from './contrast-glyphs';
import {
  HOST_THEMES,
  HostThemeUnavailableError,
  readContrastInHostThemes,
  readHostThemes,
  readHostThemesAsync,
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
    const ink = readHostThemes(() => getComputedStyle(element).color);
    expect(Object.keys(ink)).toEqual(HOST_THEMES.flatMap((theme) => [`${theme}Light`, `${theme}Dark`]));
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

// Review 48 F5: paint the helper cannot composite must never certify. A pseudo-element or a positioned element
// painting behind (or over) the text declines the DOM verdict; the async reader then measures the rendered glyphs.
const layerFixtures = `
  [data-testid="pseudo-backing-outer"] { position: relative; isolation: isolate; background: #fff; }
  [data-testid="pseudo-backing-outer"]::before { content: ''; position: absolute; inset: 0; z-index: -1; background: #000; }
  [data-testid="pseudo-text"]::before { content: '• '; }
  [data-testid="sibling-pseudo-layer"]::before { content: ''; position: absolute; inset: 0; background: #000; }
`;

export const PaintLayersOutsideTheChain = {
  render: () => (
    <>
      <style>{layerFixtures}</style>
      <Swatch id="pseudo-backing" style={{ color: '#000' }} />
      <div style={{ position: 'relative', background: '#fff', padding: 4 }}>
        <div style={{ position: 'absolute', inset: 0, background: '#000' }} />
        <span data-testid="sibling-backing" style={{ position: 'relative', color: '#000', padding: 4 }}>
          Aa
        </span>
      </div>
      <Swatch id="pseudo-text" style={{ color: '#000', background: '#fff' }} />
      {/* Review 56 F3: a transparent positioned sibling at a negative stacking level whose full-size ::before is black. */}
      <div style={{ position: 'relative', isolation: 'isolate', background: '#fff', padding: 4 }}>
        <div data-testid="sibling-pseudo-layer" style={{ position: 'absolute', inset: 0, zIndex: -1 }} />
        <span data-testid="sibling-pseudo" style={{ color: '#000', padding: 4 }}>
          Aa
        </span>
      </div>
    </>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const pseudo = canvas.getByTestId('pseudo-backing');
    const sibling = canvas.getByTestId('sibling-backing');
    // Black on the black ::before is invisible: no 21:1 from the white ancestor.
    expect(() => readContrast(pseudo)).toThrow(ContrastLayerError);
    expect(() => readContrast(pseudo)).toThrow(/pseudo-backing-outer"?>?::before paints/);
    expect(() => readContrast(sibling)).toThrow(ContrastLayerError);
    const siblingPseudo = canvas.getByTestId('sibling-pseudo');
    expect(() => readContrast(siblingPseudo)).toThrow(ContrastLayerError);
    expect(() => readContrast(siblingPseudo)).toThrow(/sibling-pseudo-layer"?>?::before paints/);
    expect(await readContrastOrGlyphs(siblingPseudo)).toMatchObject({ method: 'glyph' });
    expect((await readContrastOrGlyphs(siblingPseudo)).ratio).toBeLessThan(1.5);
    // A text-only pseudo-element paints no backing and keeps the DOM verdict.
    expect(readContrast(canvas.getByTestId('pseudo-text')).ratio).toBe(21);

    const glyphs = await readContrastOrGlyphs(pseudo);
    expect(glyphs.method).toBe('glyph');
    expect(glyphs.ratio).toBeLessThan(1.5);
    expect((await readContrastOrGlyphs(sibling)).ratio).toBeLessThan(1.5);
    expect(await readContrastOrGlyphs(canvas.getByTestId('pseudo-text'))).toMatchObject({ method: 'dom', ratio: 21 });
  },
};

// Review 48 F4: with an rc theme picked in the toolbar (stock sheet media="not all"), the stock pass must still
// measure the stock theme, and must refuse to report when the stock theme is not actually applied.
const rcThemeCss = import.meta.glob<string>('../../.storybook/rc-themes/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export const StockPassUnderToolbarTheme = {
  render: () => <Swatch id="toolbar" style={{ color: 'var(--fn-fg)' }} />,
  play: async () => {
    const root = document.documentElement;
    const p100 = () => getComputedStyle(root).getPropertyValue('--p100').trim();
    const stockP100 = p100();
    expect(stockP100).not.toBe('');
    const stockMedia = () =>
      Array.from(document.querySelectorAll('style[data-vite-dev-id]'))
        .filter((style) => (style.getAttribute('data-vite-dev-id') ?? '').includes('/.storybook/theming.css'))
        .map((style) => style.getAttribute('media'));
    try {
      applyHostTheme('direct-channel', rcThemeCss['../../.storybook/rc-themes/direct-channel.css']);
      expect(stockMedia().every((media) => media === 'not all')).toBe(true);
      const reads = readHostThemes(p100, { themes: ['storybook', 'hostless'], schemes: ['light'] });
      expect(reads.storybookLight).toBe(stockP100);
      // The toolbar state comes back as it was.
      expect(stockMedia().every((media) => media === 'not all')).toBe(true);
      expect(document.querySelector('style[data-rc-host-theme]')?.getAttribute('media') ?? null).toBeNull();
    } finally {
      applyHostTheme(DEFAULT_HOST_THEME, undefined);
    }

    // A stock pass whose stock tokens do not reach the page is refused, not reported.
    const mask = document.createElement('style');
    mask.textContent = ':root { --p100: initial !important; }';
    document.head.append(mask);
    try {
      expect(() => readHostThemes(p100, { themes: ['storybook'], schemes: ['light'] })).toThrow(
        HostThemeUnavailableError,
      );
    } finally {
      mask.remove();
    }
  },
};

// The sweep awaits glyph screenshots per mode: the async runner must keep each mode applied across the await, assert
// it like the sync runner, and restore everything.
export const AsyncRunnerKeepsEachModeAcrossAwait = {
  render: () => <Swatch id="async" style={{ color: 'var(--fn-fg)' }} />,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const element = within(canvasElement).getByTestId('async');
    const root = document.documentElement;
    const p100 = () => getComputedStyle(root).getPropertyValue('--p100').trim();
    const before = { scheme: root.getAttribute('data-color-scheme'), ink: getComputedStyle(element).color };
    const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    const sync = readHostThemes(() => [getComputedStyle(element).color, p100()]);
    const awaited = await readHostThemesAsync(async () => {
      const early = [getComputedStyle(element).color, p100()];
      await frame();
      expect([getComputedStyle(element).color, p100()]).toEqual(early);
      return early;
    });
    expect(awaited).toEqual(sync);
    expect(Object.keys(awaited)).toHaveLength(HOST_THEMES.length * 2);
    expect(awaited.directChannelDarkEnabledDark?.[0]).toBe('rgb(246, 249, 252)');
    await expect(
      readHostThemesAsync(
        async () => {
          throw new Error('boom');
        },
        { themes: ['hostless'] },
      ),
    ).rejects.toThrow('hostlessLight: boom');
    expect(root.getAttribute('data-color-scheme')).toBe(before.scheme);
    expect(document.querySelector('style[data-host-theme]')).toBeNull();
    expect(getComputedStyle(element).color).toBe(before.ink);
  },
};
