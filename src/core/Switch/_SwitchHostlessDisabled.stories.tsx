import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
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
