import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { Pagination } from './Pagination';

const meta = { title: 'Vanguard/Pagination/Hostless states', component: Pagination } satisfies Meta<typeof Pagination>;
export default meta;
type Story = StoryObj<typeof meta>;

export const DisabledAndKeyboardFocus: Story = {
  args: { count: 4, defaultPage: 2 },
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <>
      <Pagination {...args} testId="available" />
      <Pagination {...args} disabled testId="disabled" />
      <Pagination {...args} defaultPage={1} testId="boundary" />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const disabled = within(canvas.getByTestId('disabled'));
    const buttons = [
      disabled.getByRole('button', { name: /^page 2$/ }),
      disabled.getByRole('button', { name: 'Go to page 3' }),
      within(canvas.getByTestId('boundary')).getByRole('button', { name: 'Go to previous page' }),
    ];
    buttons.forEach((button) => expect(button).toBeDisabled());
    const opacity = readPresetStyles(() => buttons.map((button) => {
      const css = getComputedStyle(button);
      return [css.opacity, css.pointerEvents];
    }));
    const legacy = [['1', 'none'], ['0.38', 'none'], ['0.38', 'none']];
    const target = Array.from({ length: 3 }, () => ['0.5', 'none']);
    expect.soft(opacity.designLanguageLight).toEqual(legacy);
    expect.soft(opacity.designLanguageDark).toEqual(legacy);
    expect.soft(opacity.defaultLookLight).toEqual(target);
    expect.soft(opacity.defaultLookDark).toEqual(target);

    const previous = within(canvas.getByTestId('available')).getByRole('button', { name: 'Go to previous page' });
    previous.style.transition = 'none';
    await userEvent.tab();
    expect(previous).toHaveFocus();
    expect(previous.matches(':focus-visible')).toBe(true);
    const focus = readPresetStyles(() => {
      const css = getComputedStyle(previous);
      return [css.backgroundColor, css.outlineWidth];
    });
    expect.soft(focus.designLanguageLight).toEqual(['rgba(0, 0, 0, 0.12)', '0px']);
    expect.soft(focus.designLanguageDark).toEqual(['rgba(0, 0, 0, 0.12)', '0px']);
    expect.soft(focus.defaultLookLight).toEqual(['rgba(0, 0, 0, 0)', '3px']);
    expect.soft(focus.defaultLookDark).toEqual(['rgba(0, 0, 0, 0)', '3px']);

    await userEvent.hover(previous);
    const hover = readPresetStyles(() => getComputedStyle(previous).backgroundColor);
    expect.soft(hover.defaultLookLight).toBe('oklch(0.97 0 0)');
    expect(hover.defaultLookDark).toBe('oklch(0.269 0 0)');
  },
};
