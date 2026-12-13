import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { LineAlert } from '@vanguard/LineAlert/LineAlert';
import { snackbarService, type SnackbarType } from '@vanguard/SnackbarRoot/SnackBarService';
import { SnackbarRoot } from '@vanguard/SnackbarRoot/SnackbarRoot';
import { expect, waitFor, within } from 'storybook/test';
import rcShipped from '../../../.storybook/rc-themes/direct-channel.css?raw';
import rcDarkEnabled from '../../../.storybook/rc-themes/direct-channel-dark.css?raw';
import { Snackbar } from './Snackbar';

export default { title: 'Vanguard/Snackbar/Toast shape' };

const severities: SnackbarType[] = ['info', 'success', 'danger', 'warning'];
const settle = { timeout: 5000 };

function rgbOf(paint: string) {
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  context.fillStyle = paint;
  context.fillRect(0, 0, 1, 1);
  const { data } = context.getImageData(0, 0, 1, 1);
  expect(data[3], paint).toBe(255);
  return Array.from(data.subarray(0, 3));
}

function contrast(bg: string, fg: string) {
  const luminance = (paint: string) => {
    const [red, green, blue] = rgbOf(paint).map((byte) => {
      const s = byte / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const backdrop = luminance(bg);
  const ink = luminance(fg);
  return (Math.max(backdrop, ink) + 0.05) / (Math.min(backdrop, ink) + 0.05);
}

function sample(surface: HTMLElement, text: HTMLElement, glyph?: SVGPathElement) {
  const { backgroundColor, borderTopLeftRadius } = getComputedStyle(surface);
  const glyphStyle = glyph ? getComputedStyle(glyph) : undefined;
  const icon = glyphStyle?.fill === 'currentcolor' ? glyphStyle.color : glyphStyle?.fill;
  return {
    fill: backgroundColor,
    radius: borderTopLeftRadius,
    text: getComputedStyle(text).color,
    icon,
  };
}

const plainPaint = { fill: 'rgb(50, 50, 50)', text: 'rgb(255, 255, 255)' };
const unsupportedFeatures = {
  lightDark: /light-dark\(/g,
  relativeRgb: /rgb\(from /g,
};

function toastStory(
  palette?: string | Record<string, string>,
  unsupportedFeature?: keyof typeof unsupportedFeatures,
) {
  const colors = typeof palette === 'string' ? undefined : palette;
  return {
    beforeEach: () => {
      const previousLook = document.body.getAttribute('data-design-language');
      document.body.setAttribute('data-design-language', 'default');
      const originalStyles = unsupportedFeature
        ? Array.from(document.querySelectorAll('style[data-vite-dev-id]')).flatMap((style) => {
            const css = style.textContent;
            if (!css) return [];
            const simulated = css.replace(unsupportedFeatures[unsupportedFeature], 'unsupported-color(');
            if (simulated === css) return [];
            style.textContent = simulated;
            return [{ style, css }];
          })
        : [];
      const restoreTheme = palette ? withoutStorybookTheme() : undefined;
      const themeSheet = document.createElement('style');
      if (typeof palette === 'string') {
        themeSheet.textContent = palette;
        document.head.append(themeSheet);
      }
      // Icon resolves host color tokens from the document root when it renders.
      const hostStyle = document.documentElement.style;
      const previous = Object.keys(colors ?? {}).map((key) => ({
        key,
        value: hostStyle.getPropertyValue(key),
        priority: hostStyle.getPropertyPriority(key),
      }));
      for (const [key, value] of Object.entries(colors ?? {})) hostStyle.setProperty(key, value);
      return () => {
        for (const { key, value, priority } of previous) {
          if (value) hostStyle.setProperty(key, value, priority);
          else hostStyle.removeProperty(key);
        }
        themeSheet.remove();
        restoreTheme?.();
        for (const { style, css } of originalStyles) style.textContent = css;
        if (previousLook === null) document.body.removeAttribute('data-design-language');
        else document.body.setAttribute('data-design-language', previousLook);
      };
    },
    render: () => (
      <div data-testid="toast-fixture">
        <Snackbar open message="Changes saved" transitionDuration={0} />
        <SnackbarRoot />
        {severities.map((type) => <LineAlert key={type} type={type}>{`Reference: ${type}`}</LineAlert>)}
      </div>
    ),
    play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
      const fixture = within(canvasElement).getByTestId('toast-fixture');
      const scope = within(fixture);
      const plain = scope.getByRole('alert');
      const expectedHostTokens = ['--fn-bg-surface', '--fn-fg'].map((name) => !colors || Boolean(colors[name]?.trim()));
      const style = getComputedStyle(fixture);
      expect(['--fn-bg-surface', '--fn-fg'].map((name) => Boolean(style.getPropertyValue(name).trim())))
        .toEqual(expectedHostTokens);

      const snapshots = readPresetStyles(() => sample(plain, scope.getByText('Changes saved')));
      for (const value of [snapshots.defaultLookLight, snapshots.defaultLookDark]) {
        expect.soft(value).toMatchObject({ ...plainPaint, radius: '18px' });
        expect.soft(contrast(value.fill, value.text)).toBeGreaterThanOrEqual(4.5);
      }

      for (const type of severities) {
        const message = `Toast sample: ${type}`;
        const id = snackbarService.open({ type, title: '', message });
        const text = await scope.findByText(message, {}, settle);
        const surface = text.closest<HTMLElement>('[data-slot="line-alert"]')!;
        const referenceText = scope.getByText(`Reference: ${type}`);
        const reference = referenceText.closest<HTMLElement>('[data-slot="line-alert"]')!;
        const glyphSelector = '[data-slot="icon"] path';
        try {
          const [glyph, referenceGlyph] = await waitFor(() => {
            const actual = surface.querySelector<SVGPathElement>(glyphSelector);
            const expected = reference.querySelector<SVGPathElement>(glyphSelector);
            expect(actual).not.toBeNull();
            expect(expected).not.toBeNull();
            return [actual!, expected!];
          }, settle);
          const paints = readPresetStyles(() => ({
            actual: sample(surface, text, glyph),
            expected: sample(reference, referenceText, referenceGlyph),
          }));
          for (const { actual, expected } of [paints.defaultLookLight, paints.defaultLookDark]) {
            expect.soft(actual, type).toEqual({ ...expected, radius: '18px' });
          }
        } finally {
          snackbarService.closeEv(id);
        }
        await waitFor(() => expect(text).not.toBeInTheDocument(), settle);
      }
    },
  };
}

export const StockTheme = toastStory();
export const RcShipped = toastStory(rcShipped);
export const RcDarkEnabled = toastStory(rcDarkEnabled);
export const Hostless = toastStory({});
export const FillOnly = toastStory({ '--fn-bg-surface': '#fff' });
export const InkOnly = toastStory({ '--fn-fg': '#fff' });
export const EmptyHostFill = toastStory({ '--fn-bg-surface': ' ', '--fn-fg': '#fff' });
export const MalformedHostFill = toastStory({ '--fn-bg-surface': 'not-a-color', '--fn-fg': '#fff' });
export const MalformedHostInk = toastStory({ '--fn-bg-surface': '#fff', '--fn-fg': 'not-a-color' });
export const WithoutLightDark = toastStory({}, 'lightDark');
export const RcWithoutRelativeRgb = toastStory(rcShipped, 'relativeRgb');
export const HostlessWithoutRelativeRgb = toastStory({}, 'relativeRgb');

export const RestorePreviousToastShape = {
  ...Hostless,
  render: () => (
    <>
      <Hostless.render />
      <LineAlert type="danger">Standalone danger reference</LineAlert>
    </>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const fixture = canvas.getByTestId('toast-fixture');
    const reference = canvas.getByText('Standalone danger reference');
    const previousShape = {
      '--vgk-snackbar-radius': '4px',
      '--vgk-snackbar-service-radius': 'var(--vgk-line-alert-radius, 0 6px 6px 0)',
    };
    for (const [key, value] of Object.entries(previousShape)) fixture.style.setProperty(key, value);
    const id = snackbarService.open({ type: 'danger', title: '', message: 'Restored service toast' });
    try {
      const toast = within(fixture).getByRole('alert');
      const text = await within(fixture).findByText('Restored service toast', {}, settle);
      const service = text.closest<HTMLElement>('[data-slot="line-alert"]')!;
      const referenceSurface = reference.closest<HTMLElement>('[data-slot="line-alert"]')!;
      const snapshots = readPresetStyles(() => ({
        plain: sample(toast, within(toast).getByText('Changes saved')),
        service: [getComputedStyle(service).borderRadius, getComputedStyle(text).color],
        reference: [getComputedStyle(referenceSurface).borderRadius, getComputedStyle(reference).color],
      }));
      for (const { plain, service, reference } of [snapshots.defaultLookLight, snapshots.defaultLookDark]) {
        expect(plain).toMatchObject({ ...plainPaint, radius: '4px' });
        expect(service).toEqual(reference);
      }
    } finally {
      snackbarService.closeEv(id);
      for (const key of Object.keys(previousShape)) fixture.style.removeProperty(key);
    }
  },
};
