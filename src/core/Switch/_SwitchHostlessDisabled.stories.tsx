import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { userEvent } from '@test-utils/storybook-browser-events';
import { expect, within } from 'storybook/test';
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
    const styles = readPresetStyles(() => [off, on].map((element) => {
      const css = getComputedStyle(element);
      return [css.backgroundColor, css.borderTopStyle, css.borderTopWidth];
    }));
    const legacy = ['rgba(0, 0, 0, 0)', 'none', '0px'];
    expect(styles.designLanguageLight).toEqual([legacy, legacy]);
    expect(styles.designLanguageDark).toEqual([legacy, legacy]);
    const light = ['oklch(0.922 0 0)', 'solid', '1px'];
    const dark = ['oklch(1 0 0 / 0.1)', 'solid', '1px'];
    expect(styles.shadcnLight).toEqual([light, light]);
    expect(styles.shadcnDark).toEqual([dark, dark]);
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
      shadcnLight: [resting, 'none'],
      shadcnDark: [resting, 'none'],
    });

    await userEvent.tab();
    expect(available).toHaveFocus();
    const focus = readPresetStyles(() => {
      const css = getComputedStyle(available);
      return [css.boxShadow, css.outlineStyle];
    });
    for (const style of [focus.shadcnLight, focus.shadcnDark]) {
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

    for (const result of [styles.shadcnLight, styles.shadcnDark]) {
      expect.soft(result.offBorder).toBe('1px');
      expect.soft(result.shadows[0]).not.toBe('none');
      expect.soft(result.shadows[1]).not.toBe('none');
      expect.soft(result.shadows[2]).toBe('none');
    }
  },
};
