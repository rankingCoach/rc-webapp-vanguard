import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { LineAlert } from '@vanguard/LineAlert/LineAlert';
import { snackbarService, type SnackbarType } from '@vanguard/SnackbarRoot/SnackBarService';
import { SnackbarRoot } from '@vanguard/SnackbarRoot/SnackbarRoot';
import { expect, waitFor, within } from 'storybook/test';
import { Snackbar } from './Snackbar';

export default { title: 'Vanguard/Snackbar/Toast shape' };

const severities: SnackbarType[] = ['info', 'success', 'danger', 'warning'];
const settle = { timeout: 5000 };

// Surface, foreground and severity variables from the RC Direct Channel palettes.
// Shipped RC retains its light palette in dark mode. The dark-enabled fixture supplies light-dark() values.
const rcShipped = {
  '--fn-bg-surface': '#fff',
  '--fn-fg': '#263349',
  '--p500': '#006a85',
  '--i500': '#0062ff',
  '--s500': '#1ba138',
  '--s900': '#0f4418',
  '--e500': '#f44034',
  '--w500': '#db7d0a',
};
const rcDarkEnabled = {
  ...rcShipped,
  '--fn-bg-surface': 'light-dark(#fff, #18212f)',
  '--fn-fg': 'light-dark(#263349, #f6f9fc)',
  '--i500': 'light-dark(#0062ff, #3696ff)',
  '--s500': 'light-dark(#1ba138, #36c34f)',
  '--s900': 'light-dark(#0f4418, #e8fce8)',
  '--e500': 'light-dark(#f44034, #ff5242)',
  '--w500': 'light-dark(#db7d0a, #ef8700)',
};
function contrast(bg: string, fg: string) {
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const luminance = (paint: string) => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = paint;
    context.fillRect(0, 0, 1, 1);
    const { data } = context.getImageData(0, 0, 1, 1);
    expect(data[3], paint).toBe(255);
    const [red, green, blue] = Array.from(data.subarray(0, 3), (byte) => {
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

function expectedSurface(fixture: HTMLElement) {
  const leaf = document.createElement('span');
  leaf.style.backgroundColor = 'var(--fn-bg-surface, var(--dl-surface))';
  leaf.style.color = 'var(--fn-fg, var(--dl-fg))';
  fixture.append(leaf);
  const { backgroundColor: fill, color: text } = getComputedStyle(leaf);
  leaf.remove();
  return { fill, text, radius: '18px' };
}

function toastStory(host: string, colors?: Record<string, string>) {
  return {
    beforeEach: () => {
      const previousLook = document.body.getAttribute('data-design-language');
      document.body.setAttribute('data-design-language', 'shadcn');
      const restoreTheme = colors ? withoutStorybookTheme() : undefined;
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
        restoreTheme?.();
        if (previousLook === null) document.body.removeAttribute('data-design-language');
        else document.body.setAttribute('data-design-language', previousLook);
      };
    },
    render: () => (
      <div data-testid="toast-fixture">
        <Snackbar open message="Changes saved" transitionDuration={0} />
        <SnackbarRoot />
      </div>
    ),
    play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
      const fixture = within(canvasElement).getByTestId('toast-fixture');
      const plainToast = within(fixture).getByRole('alert');
      const results: string[] = [];
      function measure(label: string, surface: HTMLElement, text: HTMLElement, glyph?: SVGPathElement) {
        const values = readPresetStyles(() => ({
          expected: expectedSurface(fixture),
          actual: sample(surface, text, glyph),
        }));
        for (const scheme of ['shadcnLight', 'shadcnDark'] as const) {
          const { actual, expected } = values[scheme];
          const key = `${label} / ${host} / ${scheme}`;
          expect.soft(actual, key).toMatchObject(expected);
          const textRatio = contrast(actual.fill, actual.text);
          expect.soft(textRatio, `${key} text`).toBeGreaterThanOrEqual(4.5);
          let iconRatio: number | undefined;
          if (glyph) {
            expect(actual.icon, `${key} glyph paint`).toBeTruthy();
            expect(actual.icon, `${key} glyph paint`).not.toBe('none');
            iconRatio = contrast(actual.fill, actual.icon!);
            expect.soft(iconRatio, `${key} glyph (${actual.icon} on ${actual.fill})`).toBeGreaterThanOrEqual(3);
          }
          results.push(`${key}: text ${textRatio.toFixed(2)}, icon ${iconRatio?.toFixed(2) ?? '—'}`);
        }
      }

      expect(Boolean(getComputedStyle(fixture).getPropertyValue('--fn-bg-surface').trim())).toBe(host !== 'hostless');
      measure('message', plainToast, within(plainToast).getByText('Changes saved'));
      for (const type of severities) {
        const message = `Toast sample: ${type}`;
        const id = snackbarService.open({ type, title: '', message });
        const text = await within(fixture).findByText(message, {}, settle);
        const surface = text.closest<HTMLElement>('[data-slot="line-alert"]')!;
        try {
          const glyph = await waitFor(() => {
            const path = surface.querySelector<SVGPathElement>('[data-slot="icon"] path');
            expect(path).not.toBeNull();
            return path!;
          }, settle);
          measure(type, surface, text, glyph);
        } finally {
          snackbarService.closeEv(id);
        }
        await waitFor(() => expect(text).not.toBeInTheDocument(), settle);
      }
      console.info(results.join('\n'));
    },
  };
}

export const StockTheme = toastStory('stock Storybook');
export const RcShipped = toastStory('RC shipped', rcShipped);
export const RcDarkEnabled = toastStory('RC dark-enabled', rcDarkEnabled);
export const Hostless = toastStory('hostless', {});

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
      '--vgk-snackbar-fill': '#323232',
      '--vgk-snackbar-ink': '#fff',
      '--vgk-snackbar-service-radius': 'var(--vgk-line-alert-radius, 0 6px 6px 0)',
      '--vgk-snackbar-service-ink': 'initial',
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
      for (const { plain, service, reference } of [snapshots.shadcnLight, snapshots.shadcnDark]) {
        expect(plain).toMatchObject({ radius: '4px', fill: 'rgb(50, 50, 50)', text: 'rgb(255, 255, 255)' });
        expect(service).toEqual(reference);
      }
    } finally {
      snackbarService.closeEv(id);
      for (const key of Object.keys(previousShape)) fixture.style.removeProperty(key);
    }
  },
};
