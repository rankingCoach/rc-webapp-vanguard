import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Switch } from './Switch';

const meta = { title: 'Vanguard/Switch/Design Language', component: Switch } satisfies Meta<typeof Switch>;
export default meta;
type Story = StoryObj<typeof Switch>;

export const AccentAndFocus: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => (
    <>
      <div style={{ '--button-primary-background-color': 'initial', '--fn-bg-cta': 'initial' } as CSSProperties}>
        <Switch testId="accent-switch" defaultChecked>Alerts</Switch>
      </div>
      <div style={{ '--button-primary-background-color': '#123456' } as CSSProperties}>
        <Switch testId="themed-switch" defaultChecked>Updates</Switch>
      </div>
      <span data-testid="accent" style={{ color: 'var(--dl-accent)', boxShadow: 'var(--dl-ring)' }} />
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
      expect(current.borderTopColor).toBe(accent.color);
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
