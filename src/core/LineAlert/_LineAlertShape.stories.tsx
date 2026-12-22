import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor } from 'storybook/test';

import { LineAlert } from './LineAlert';

const meta = { title: 'Vanguard/LineAlert/Shape', component: LineAlert } satisfies Meta<typeof LineAlert>;
export default meta;
type Story = StoryObj<typeof LineAlert>;

export const CompactOutlinedNotice: Story = {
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
    <div style={{ width: 360 }}>
      <LineAlert type="info">Account information</LineAlert>
      <LineAlert type="warning">Review account data</LineAlert>
      <LineAlert type="success">Account is connected</LineAlert>
      <LineAlert type="danger">Connection was lost</LineAlert>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelectorAll('[data-slot=line-alert] svg')).toHaveLength(4));
    const alerts = [...canvasElement.querySelectorAll<HTMLElement>('[data-slot=line-alert]')];
    const read = () => alerts.map((alert) => {
      const css = getComputedStyle(alert);
      const text = getComputedStyle(alert.querySelector('[data-slot=text]')!);
      return {
        height: alert.offsetHeight,
        radius: css.borderRadius,
        border: css.borderWidth,
        padding: css.padding,
        gap: css.columnGap,
        type: [text.fontSize, text.lineHeight, text.fontWeight],
        icon: getComputedStyle(alert.querySelector('svg')!).width,
        iconPadding: getComputedStyle(alert.querySelector('[data-slot=icon]')!).padding,
      };
    });
    const expectation = {
      height: 46, radius: '10px', border: '1px', padding: '12px 16px', gap: '12px', type: ['14px', '20px', '500'], icon: '16px', iconPadding: '0px',
    };
    const styles = readPresetStyles(read);
    expect(styles.defaultLookLight).toEqual(Array(4).fill(expectation));
    expect(styles.defaultLookDark).toEqual(Array(4).fill(expectation));

    const [info, warning] = alerts;
    const restoration = {
      '--vgk-line-alert-min-height': '50px',
      '--vgk-line-alert-padding': '8px 12px 8px 8px',
      '--vgk-line-alert-border-color': 'initial',
      '--vgk-line-alert-border-width': '0 0 0 3px',
      '--vgk-line-alert-radius': '0 6px 6px 0',
      '--vgk-line-alert-shadow': '13px 5px 19px 5px rgb(from var(--vgk-role-overlay-color) r g b / calc(alpha * 0.13))',
      '--vgk-alert-gap': '8px',
      '--vgk-alert-text-weight': '400',
      '--vgk-alert-icon-size': '24px',
    };
    warning.style.setProperty('--fn-divider-gl', '#606060');
    warning.style.setProperty('--w500', '#9a5700');
    for (const [name, value] of Object.entries(restoration)) warning.style.setProperty(name, value);
    try {
      const probe = () => [
        read()[1],
        getComputedStyle(warning).boxShadow !== 'none',
        getComputedStyle(warning).borderLeftColor,
      ];
      const restored = readPresetStyles(probe);
      const old = {
        height: 66, radius: '0px 6px 6px 0px', border: '0px 0px 0px 3px', padding: '8px 12px 8px 8px',
        gap: '8px', type: ['14px', '20px', '400'], icon: '24px', iconPadding: '0px',
      };
      expect(restored.defaultLookLight).toEqual([old, true, 'rgb(154, 87, 0)']);
      expect(restored.defaultLookDark).toEqual([old, true, 'rgb(154, 87, 0)']);
    } finally {
      for (const name of Object.keys(restoration)) warning.style.removeProperty(name);
      warning.style.removeProperty('--fn-divider-gl');
      warning.style.removeProperty('--w500');
    }

    info.style.setProperty('--vgk-line-alert-circle-padding', '2px');
    const restoredCircle = readPresetStyles(() => read()[0].iconPadding);
    expect(restoredCircle.defaultLookLight).toBe('2px');
    expect(restoredCircle.defaultLookDark).toBe('2px');

    info.style.setProperty('--fn-divider-gl', 'rgb(70, 80, 90)');
    info.style.setProperty('--fn-bg-surface', 'rgb(210, 220, 230)');
    // Compare the painted color rather than CSSOM's rounding of the mixed sRGB channels.
    const pixel = document.createElement('canvas');
    pixel.width = 1;
    pixel.height = 1;
    const context = pixel.getContext('2d')!;
    const host = readPresetStyles(() => {
      const { borderTopColor, backgroundColor } = getComputedStyle(info);
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = borderTopColor;
      context.fillRect(0, 0, 1, 1);
      return [[...context.getImageData(0, 0, 1, 1).data], backgroundColor];
    });
    expect(host.defaultLookLight).toEqual([[70, 80, 90, 255], 'rgb(210, 220, 230)']);
    expect(host.defaultLookDark).toEqual(host.defaultLookLight);
  },
};
