import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { userEvent } from '@test-utils/storybook-browser-events';
import { expect, waitFor, within } from 'storybook/test';
import { Switch } from './Switch';

const meta = { title: 'Vanguard/Switch/Hostless disabled', component: Switch } satisfies Meta<typeof Switch>;
export default meta;
type Story = StoryObj<typeof Switch>;

export const DisabledTracks: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <div data-testid="off"><Switch disabled /></div>
      <div data-testid="on"><Switch disabled checked /></div>
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = (state: string) => canvas.getByTestId(state).querySelector<HTMLInputElement>('input')!;
    const off = input('off');
    const on = input('on');
    expect(off).toBeDisabled();
    expect(on).toBeDisabled();
    expect(on).toBeChecked();
    off.style.transition = 'none';
    on.style.transition = 'none';
    const readTracks = () => [off, on].map((element) => {
      const css = getComputedStyle(element);
      return [css.backgroundColor, css.borderTopStyle, css.borderTopWidth];
    });
    const styles = readPresetStyles(readTracks);
    const legacy = ['rgba(0, 0, 0, 0)', 'none', '0px'];
    expect(styles.designLanguageLight).toEqual([legacy, legacy]);
    expect(styles.designLanguageDark).toEqual([legacy, legacy]);
    expect.soft(styles.defaultLookLight).toEqual([
      ['oklch(0.922 0 0)', 'solid', '1px'],
      ['oklch(0.205 0 0)', 'solid', '1px'],
    ]);
    expect.soft(styles.defaultLookDark).toEqual([
      ['oklch(1 0 0 / 0.12)', 'solid', '1px'],
      ['oklch(0.922 0 0)', 'solid', '1px'],
    ]);

    const trackColor = 'rgb(141, 130, 120)';
    canvasElement.style.setProperty('--button-primary-disabled-background-color', trackColor);
    try {
      const brand = readPresetStyles(readTracks);
      expect.soft(brand.defaultLookLight).toEqual([[trackColor, 'solid', '1px'], [trackColor, 'solid', '1px']]);
      expect(brand.defaultLookDark).toEqual(brand.defaultLookLight);
    } finally {
      canvasElement.style.removeProperty('--button-primary-disabled-background-color');
    }
  },
};

export const TrackShadowAndFocus: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => <><Switch>Available</Switch><Switch disabled>Disabled</Switch></>,
  play: async ({ canvasElement }) => {
    const [available, disabled] = canvasElement.querySelectorAll('input');
    available.style.transition = 'none';
    disabled.style.transition = 'none';
    const readShadows = () => readPresetStyles(() =>
      [available, disabled].map((input) => getComputedStyle(input).boxShadow),
    );
    const resting = 'rgba(0, 0, 0, 0.05) 0px 1px 2px 0px';
    expect.soft(readShadows()).toEqual({
      designLanguageLight: ['none', 'none'],
      designLanguageDark: ['none', 'none'],
      defaultLookLight: [resting, 'none'],
      defaultLookDark: [resting, 'none'],
    });

    await userEvent.tab();
    expect(available).toHaveFocus();
    const focus = readPresetStyles(() => {
      const css = getComputedStyle(available);
      return [css.boxShadow, css.outlineStyle];
    });
    for (const style of [focus.defaultLookLight, focus.defaultLookDark]) {
      expect(style[0]).not.toBe(resting);
      expect(style[0]).not.toBe('none');
      expect(style[1]).toBe('solid');
    }
  },
};

export const TrackBorderAndThumbShadows: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => <><Switch>Off</Switch><Switch checked>On</Switch><Switch disabled>Disabled</Switch></>,
  play: ({ canvasElement }) => {
    const [off, on, disabled] = canvasElement.querySelectorAll('input');
    const styles = readPresetStyles(() => ({
      offBorder: getComputedStyle(off).borderTopWidth,
      shadows: [off, on, disabled].map((input) => getComputedStyle(input, '::before').boxShadow),
    }));

    for (const result of [styles.defaultLookLight, styles.defaultLookDark]) {
      expect.soft(result.offBorder).toBe('1px');
      expect.soft(result.shadows[0]).not.toBe('none');
      expect.soft(result.shadows[1]).not.toBe('none');
      expect.soft(result.shadows[2]).toBe('none');
    }
  },
};

export const DisabledLabelInk: Story = {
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
  render: () => <><Switch disabled labelPos="left">Left</Switch><Switch disabled>Right</Switch></>,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const labels = ['Left', 'Right'].map((name) => canvas.getByText(name));
    const readInk = () => labels.map((label) => getComputedStyle(label).color);
    const paint = readPresetStyles(readInk);
    expect.soft(paint.defaultLookLight).toEqual(['oklch(0.556 0 0)', 'oklch(0.556 0 0)']);
    expect.soft(paint.defaultLookDark).toEqual(['oklch(0.708 0 0)', 'oklch(0.708 0 0)']);

    canvasElement.style.setProperty('--button-primary-disabled-background-color', 'rgb(141, 130, 120)');
    try {
      const brand = readPresetStyles(readInk);
      const ink = ['rgb(141, 130, 120)', 'rgb(141, 130, 120)'];
      expect.soft(brand.defaultLookLight).toEqual(ink);
      expect.soft(brand.defaultLookDark).toEqual(ink);
      document.body.removeAttribute('data-design-language');
      await waitFor(() => expect(labels.map((label) => label.style.color)).toEqual([
        'var(--button-primary-disabled-background-color)', 'var(--button-primary-disabled-background-color)',
      ]));
      expect(readInk()).toEqual(ink);
    } finally {
      canvasElement.style.removeProperty('--button-primary-disabled-background-color');
    }
  },
};
