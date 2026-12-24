import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor } from 'storybook/test';
import { LineAlert } from './LineAlert';

/**
 * Hostless LineAlert: with no host theme the default look paints the surface, outline and text from Vanguard's roles
 * (host variable first); the design-language look keeps reading the host only.
 */
const meta = { title: 'Vanguard/LineAlert/Hostless' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const TYPES = { info: '--vgk-role-accent', success: '--vgk-role-ok-fg', danger: '--vgk-role-err-fg', warning: '--vgk-role-warn-fg' } as const;
const ICON_HOST_TOKENS = { info: '--i500', success: '--s500', danger: '--e500', warning: '--w500' } as const;
type LineAlertType = keyof typeof TYPES;

export const Hostless: Story = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      restoreTheme();
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
    };
  },
  render: () => (
    <div>
      {Object.entries(TYPES).map(([type, role]) => (
        <div key={type}>
          <LineAlert type={type as keyof typeof TYPES}>{type}</LineAlert>
          <span data-probe={type} style={{ color: `var(${role})` }} />
        </div>
      ))}
      <span data-probe="surface" style={{ color: 'var(--vgk-role-surface)' }} />
      <span data-probe="frame" style={{ color: 'var(--vgk-role-line)' }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const alert = (type: LineAlertType) =>
      canvasElement.querySelector<HTMLElement>(`[data-slot="line-alert"][data-type="${type}"]`)!;
    const types = Object.keys(TYPES) as LineAlertType[];
    const icons = await waitFor(() => types.map((type) => {
      const icon = alert(type).querySelector<HTMLElement>('[data-slot="icon"]');
      const path = icon?.querySelector('svg path');
      expect(path).toBeTruthy();
      return { type, icon: icon!, path: path! };
    }));
    const probe = (name: string) => getComputedStyle(canvasElement.querySelector(`[data-probe="${name}"]`)!).color;
    const read = () =>
      types.map((type) => {
        const css = getComputedStyle(alert(type));
        return {
          type,
          bar: css.borderLeftColor,
          barWidth: css.borderLeftWidth,
          fill: css.backgroundColor,
          ink: getComputedStyle(alert(type).lastElementChild!).color,
          shadow: css.boxShadow,
        };
      });
    const want = (stripe = false) =>
      types.map((type) => ({
        type,
        bar: probe(stripe ? type : 'frame'),
        barWidth: stripe ? '3px' : '1px',
        fill: probe('surface'),
        ink: probe(type),
      }));
    const styles = readPresetStyles(() => ({ got: read(), want: want() }));
    for (const look of [styles.defaultLookLight, styles.defaultLookDark]) {
      expect.soft(look.got.map(({ shadow, ...rest }) => rest)).toEqual(look.want);
      for (const { shadow } of look.got) expect.soft(shadow).toBe('none');
    }
    // design-language look: still host-only, so without a host theme the fill stays unpainted
    expect.soft(styles.designLanguageLight.got[0].fill).toBe('rgba(0, 0, 0, 0)');

    const stripe = {
      '--vgk-line-alert-border-color': 'initial',
      '--vgk-line-alert-border-width': '0 0 0 3px',
      '--vgk-line-alert-shadow': '13px 5px 19px 5px rgb(from var(--vgk-role-overlay-color) r g b / calc(alpha * 0.13))',
    };
    for (const type of types) {
      for (const [name, value] of Object.entries(stripe)) alert(type).style.setProperty(name, value);
    }
    try {
      const restored = readPresetStyles(() => ({ got: read(), want: want(true) }));
      for (const look of [restored.defaultLookLight, restored.defaultLookDark]) {
        expect.soft(look.got.map(({ shadow, ...rest }) => rest)).toEqual(look.want);
        for (const { shadow } of look.got) expect.soft(shadow).not.toBe('none');
      }
    } finally {
      for (const type of types) {
        for (const name of Object.keys(stripe)) alert(type).style.removeProperty(name);
      }
    }

    const readIcons = () => icons.map(({ icon, path }) => ({
      fill: getComputedStyle(path).fill,
      circle: getComputedStyle(icon).borderTopWidth,
      circleInk: getComputedStyle(icon).borderTopColor,
    }));
    const cases = () => ({ got: readIcons(), expectedInk: types.map(probe) });
    const check = ({ got, expectedInk }: ReturnType<typeof cases>) => {
      for (const [index, type] of types.entries()) {
        expect.soft(got[index].fill, type).toBe(expectedInk[index]);
        expect.soft(got[index].circle, type).toBe(type === 'warning' ? '0px' : '2px');
        if (type !== 'warning') expect.soft(got[index].circleInk, type).toBe(expectedInk[index]);
      }
    };
    const hostless = readPresetStyles(cases);
    check(hostless.defaultLookLight);
    check(hostless.defaultLookDark);
    for (const { type, icon } of icons) icon.parentElement!.style.setProperty(ICON_HOST_TOKENS[type], '#123456');
    const hosted = readPresetStyles(readIcons);
    const expectedInk = types.map(() => 'rgb(18, 52, 86)');
    check({ got: hosted.defaultLookLight, expectedInk });
    check({ got: hosted.defaultLookDark, expectedInk });
  },
};
