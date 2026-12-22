import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import {
  expectClassicPaint,
  readPresetStyles,
  useLook,
  withoutStorybookTheme,
} from '@test-utils/storybook-preset-styles';
import { Switch, type SwitchProps } from './Switch';

const meta = { title: 'Vanguard/Switch/Design Language', component: Switch } satisfies Meta<typeof Switch>;
export default meta;
type Story = StoryObj<typeof Switch>;

const modes: Record<string, Partial<SwitchProps>> = {
  available: {},
  disabled: { disabled: true },
  'read-only': { readOnly: true },
  loading: { loading: true },
};
const variants = Object.entries(modes).flatMap(([mode, props]) =>
  (['small', 'big'] as const).flatMap((size) =>
    [false, true].map((on) => ({
      name: `${size} ${on ? 'on' : 'off'} ${mode}`,
      props: { ...props, size, defaultChecked: on } satisfies Partial<SwitchProps>,
    })),
  ),
);

/** The empty attribute keeps the classic switch: track, thumb and label, at rest, hovered and focused. */
export const ClassicSwitch: Story = {
  beforeEach: useLook(''),
  render: () => (
    <div className="classic-switch-story">
      <style>
        {`.classic-switch-story *, .classic-switch-story *::before, .classic-switch-story *::after {
          transition: none !important;
          animation: none !important;
        }`}
      </style>
      {variants.map(({ name, props }) => (
        <div key={name} data-testid={name} style={{ margin: 12 }}>
          <Switch {...props}>{name}</Switch>
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const { name, props } of variants) {
      const scope = canvas.getByTestId(name);
      await expectClassicPaint(scope, `${name} at rest`);
      if (props.loading) continue;

      const input = within(scope).getByRole('checkbox');
      const [width, height] = props.size === 'small' ? ['38px', '20px'] : ['64px', '33px'];
      await expect(input, name).toHaveStyle({ width, height });
      // A read-only switch takes no pointer events.
      if (!props.readOnly) {
        await userEvent.hover(input);
        await expect(input.matches(':hover'), name).toBe(true);
        await expectClassicPaint(scope, `${name} hovered`);
        await userEvent.unhover(input);
      }
      if (props.disabled) continue;
      await userEvent.tab();
      await expect(input, name).toHaveFocus();
      await expect(input.matches(':focus-visible'), name).toBe(true);
      await expect(input, name).toHaveStyle({ boxShadow: 'none', outlineStyle: 'none' });
      await expectClassicPaint(scope, `${name} focused`);
    }
  },
};

export const ClassicSwitchDark: Story = { ...ClassicSwitch, globals: { theme: 'dark' } };

/** Without a host theme the design-language accent showed most: Classic has no fill of its own. */
export const ClassicSwitchHostless: Story = {
  ...ClassicSwitch,
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const restoreLook = useLook('')();
    return () => {
      restoreLook();
      restoreTheme();
    };
  },
};

export const ClassicSwitchHostlessDark: Story = { ...ClassicSwitchHostless, globals: { theme: 'dark' } };

/** The default look has the accent when on and a focus ring. */
export const AccentAndFocus: Story = {
  beforeEach: useLook('default'),
  render: () => (
    <>
      <div style={{ '--button-primary-background-color': 'initial', '--fn-bg-cta': 'initial' } as CSSProperties}>
        <Switch testId="accent-switch" defaultChecked>Alerts</Switch>
      </div>
      <div style={{ '--button-primary-background-color': '#123456' } as CSSProperties}>
        <Switch testId="themed-switch" defaultChecked>Updates</Switch>
      </div>
      <span
        data-testid="accent"
        style={{ color: 'var(--vgk-role-accent)', borderColor: 'var(--vgk-role-ring-color)', boxShadow: 'var(--vgk-role-ring)' }}
      />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = within(canvas.getByTestId('accent-switch')).getByRole('checkbox');
    const themed = within(canvas.getByTestId('themed-switch')).getByRole('checkbox');
    const accent = getComputedStyle(canvas.getByTestId('accent'));
    await expect(input).toHaveStyle({ backgroundColor: accent.color });
    await expect(themed).toHaveStyle({ backgroundColor: '#123456' });
    await userEvent.tab();
    await expect(input).toHaveFocus();
    await waitFor(() => {
      const current = getComputedStyle(input);
      expect(current.borderTopColor).toBe(accent.borderTopColor);
      expect(current.boxShadow).toBe(accent.boxShadow);
      expect(current.outlineStyle).toBe('solid');
    });
  },
};

export const PresetGeometry: Story = {
  render: () => (
    <div id="preset-switches">
      <style>{'#preset-switches input, #preset-switches input::before { transition: none }'}</style>
      <div style={{ '--fn-bg': 'initial' } as CSSProperties}>
        <Switch testId="preset-off">Alerts</Switch>
        <Switch testId="preset-on" defaultChecked>Updates</Switch>
      </div>
      <div style={{ '--fn-bg': '#123456' } as CSSProperties}>
        <Switch testId="preset-themed">Marketing</Switch>
      </div>
      <Switch testId="preset-big" size="big">Notifications</Switch>
    </div>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = (testId: string) => within(canvas.getByTestId(testId)).getByRole('checkbox');
    const off = input('preset-off');
    const on = input('preset-on');
    const themed = input('preset-themed');
    const big = input('preset-big');
    const metrics = () => {
      const { width, height, backgroundColor } = getComputedStyle(off);
      const thumb = getComputedStyle(off, '::before');
      const checked = getComputedStyle(on, '::before');
      const large = getComputedStyle(big);
      return {
        track: [width, height],
        thumb: [thumb.width, thumb.height, thumb.left, thumb.top],
        checked: [checked.left, checked.right, checked.transform],
        fill: backgroundColor,
        themedFill: getComputedStyle(themed).backgroundColor,
        large: [large.width, large.height],
      };
    };
    const designLanguage = {
      track: ['38px', '20px'],
      thumb: ['14px', '14px', '2px', '2px'],
      checked: ['6px', '16px', 'matrix(1, 0, 0, 1, 14, 0)'],
      fill: 'rgba(0, 0, 0, 0)',
      themedFill: 'rgb(18, 52, 86)',
      large: ['64px', '33px'],
    };
    const defaultLook = {
      track: ['32px', '18px'],
      thumb: ['16px', '16px', '0px', '0px'],
      checked: ['0px', '14px', 'matrix(1, 0, 0, 1, 14, 0)'],
      themedFill: 'rgb(18, 52, 86)',
      large: ['64px', '33px'],
    };
    expect(readPresetStyles(metrics)).toEqual({
      designLanguageLight: designLanguage,
      designLanguageDark: designLanguage,
      defaultLookLight: { ...defaultLook, fill: 'oklch(0.922 0 0)' },
      defaultLookDark: { ...defaultLook, fill: 'oklch(1 0 0 / 0.12)' },
    });
  },
};

export const HostlessThumbPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Switch testId="hostless-off">Off</Switch>
      <Switch testId="hostless-on" defaultChecked>On</Switch>
      <div style={{ '--fn-bg': '#123456' } as CSSProperties}>
        <Switch testId="thumb-reseller">Themed</Switch>
      </div>
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const thumb = (id: string) => getComputedStyle(within(canvas.getByTestId(id)).getByRole('checkbox'), '::before').backgroundColor;
    const original = ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)', 'rgb(18, 52, 86)'];
    expect(readPresetStyles(() => ['hostless-off', 'hostless-on', 'thumb-reseller'].map(thumb))).toEqual({
      designLanguageLight: original,
      designLanguageDark: original,
      defaultLookLight: ['oklch(1 0 0)', 'oklch(1 0 0)', 'rgb(18, 52, 86)'],
      defaultLookDark: ['oklch(0.145 0 0)', 'oklch(0.145 0 0)', 'rgb(18, 52, 86)'],
    });
  },
};
