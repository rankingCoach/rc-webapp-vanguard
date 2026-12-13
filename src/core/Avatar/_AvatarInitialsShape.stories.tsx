import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { expect, within } from 'storybook/test';
import { Avatar } from './Avatar';

export default { title: 'Vanguard/Avatar/Initials shape' };

export const StandaloneInitials = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previous = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      if (previous === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previous);
      restoreTheme();
    };
  },
  render: () => (
    <div style={{ display: 'flex', gap: 16 }}>
      <Avatar name="Rowan Chen" />
      <Avatar name="Tariq Evans" hasNotifications />
      <Avatar name="Dale Cooper" noHover />
      <Avatar name="Kim Tang" fullName="Kim" />
      <Avatar name="Quinn" />
    </div>
  ),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const [standalone, notification, outlined, fullName, singleInitial] = canvas.getAllByTestId('avatar-name-test-id');
    const read = () => {
      const root = getComputedStyle(standalone);
      const label = getComputedStyle(canvas.getByText('RC'));
      return {
        size: [standalone.offsetWidth, standalone.offsetHeight],
        padding: root.padding,
        border: root.borderTopWidth,
        typography: [label.fontSize, label.lineHeight, label.fontWeight],
        retained: [notification, outlined, fullName].map((avatar) => getComputedStyle(avatar).borderTopWidth),
      };
    };
    const styles = readPresetStyles(read);
    const compact = { size: [32, 32], padding: '0px', border: '0px', typography: ['14px', '20px', '400'],
      retained: ['1px', '1px', '1px'] };
    expect(styles.defaultLookLight).toEqual(compact);
    expect(styles.defaultLookDark).toEqual(compact);

    const previous = {
      '--vgk-avatar-initials-border-width': '1px',
      '--vgk-avatar-initials-padding': '8px 7.5px',
      '--vgk-avatar-initials-size': 'initial',
      '--vgk-avatar-initials-weight': '600',
    };
    for (const [name, value] of Object.entries(previous)) standalone.style.setProperty(name, value);
    try {
      const restored = readPresetStyles(read);
      const old = { ...compact, padding: '8px 7.5px', border: '1px', typography: ['14.5638px', '20px', '600'] };
      expect(restored.defaultLookLight).toEqual(old);
      expect(restored.defaultLookDark).toEqual(old);
      const glyph = within(singleInitial).getByText('Q');
      singleInitial.style.setProperty('--vgk-avatar-initials-size', 'initial');
      const restoredSingle = readPresetStyles(() => getComputedStyle(glyph).fontSize);
      expect(parseFloat(restoredSingle.defaultLookLight)).toBeCloseTo(32 / (2 * Math.log1p(1)), 4);
      expect(restoredSingle.defaultLookDark).toBe(restoredSingle.defaultLookLight);
    } finally {
      for (const name of Object.keys(previous)) standalone.style.removeProperty(name);
      singleInitial.style.removeProperty('--vgk-avatar-initials-size');
    }
  },
};

const hostedFill = 'light-dark(#a0a0a0, #555)';
const hostedInk = 'light-dark(#222, #fff)';

function contrastLuminance(context: CanvasRenderingContext2D, color: string) {
  context.clearRect(0, 0, 1, 1);
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const { data } = context.getImageData(0, 0, 1, 1);
  expect(data[3]).toBe(255);
  const [red, green, blue] = Array.from(data.subarray(0, 3), (byte) => {
    const channel = byte / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export const InitialsContrastWithHostBacking = {
  beforeEach: StandaloneInitials.beforeEach,
  render: () => (
    <div style={{ display: 'flex', gap: 16 }}>
      <div data-testid="neutral"><Avatar name="Rowan Chen" /></div>
      <div data-testid="fill-only" style={{ '--s400': hostedFill } as CSSProperties}>
        <Avatar name="Rowan Chen" />
      </div>
      <div data-testid="fill-and-ink" style={{
        '--s400': hostedFill, '--n000': hostedInk, '--theme-weight-bold': '700',
      } as CSSProperties}>
        <Avatar name="Rowan Chen" />
      </div>
      <div data-testid="explicit-fill" style={{ '--p500': hostedFill } as CSSProperties}>
        <Avatar name="Rowan Chen" bgColor="--p500" />
      </div>
      <div data-testid="explicit-unset"><Avatar name="Rowan Chen" bgColor="--p500" /></div>
    </div>
  ),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const cases = ['neutral', 'fill-only', 'fill-and-ink', 'explicit-fill', 'explicit-unset'];
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const paint = readPresetStyles(() => cases.map((name) => {
      const fixture = within(canvas.getByTestId(name));
      const background = getComputedStyle(fixture.getByTestId('avatar-name-test-id')).backgroundColor;
      const { color, fontWeight } = getComputedStyle(fixture.getByText('RC'));
      return { background, color, fontWeight };
    }));
    const light = ['rgb(160, 160, 160)', 'oklch(0.97 0 0)', 'oklch(0.145 0 0)', 'rgb(34, 34, 34)'];
    const dark = ['rgb(85, 85, 85)', 'oklch(0.269 0 0)', 'oklch(0.985 0 0)', 'rgb(255, 255, 255)'];
    for (const [scheme, expected, paints] of [
      ['light', light, paint.defaultLookLight],
      ['dark', dark, paint.defaultLookDark],
    ] as const) {
      const [brandFill, neutralFill, legacyInk, hostInk] = expected;
      const [neutral, fillOnly, fullHost, explicitFill, explicitUnset] = paints;
      for (const [index, measured] of paints.entries()) {
        const background = contrastLuminance(context, measured.background);
        const ink = contrastLuminance(context, measured.color);
        const contrast = (Math.max(background, ink) + 0.05) / (Math.min(background, ink) + 0.05);
        expect.soft(contrast, `${scheme} ${cases[index]}`).toBeGreaterThanOrEqual(4.5);
      }
      expect.soft(neutral).toMatchObject({ background: neutralFill, fontWeight: '400' });
      expect.soft(fillOnly).toMatchObject({ background: brandFill, color: legacyInk, fontWeight: '600' });
      expect.soft(fullHost).toMatchObject({ background: brandFill, color: hostInk, fontWeight: '700' });
      expect.soft(explicitFill).toMatchObject({ background: brandFill, color: legacyInk, fontWeight: '600' });
      expect.soft(explicitUnset).toMatchObject({ background: neutralFill, color: legacyInk, fontWeight: '600' });
    }
  },
};

export const RestoreInitialsWeightWithHostTypography = {
  beforeEach: StandaloneInitials.beforeEach,
  render: () => (
    <div style={{ '--theme-weight-bold': '700', '--theme-weight-regular': '400' } as CSSProperties}>
      <Avatar name="Rowan Chen" />
    </div>
  ),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const avatar = canvas.getByTestId('avatar-name-test-id');
    const initials = canvas.getByText('RC');
    const readWeight = () => getComputedStyle(initials).fontWeight;
    const compact = readPresetStyles(readWeight);
    expect([compact.defaultLookLight, compact.defaultLookDark]).toEqual(['400', '400']);
    avatar.style.setProperty('--vgk-avatar-initials-weight', '700');
    const weights = readPresetStyles(readWeight);
    expect([weights.defaultLookLight, weights.defaultLookDark]).toEqual(['700', '700']);
  },
};
