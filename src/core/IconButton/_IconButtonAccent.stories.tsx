import type { StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { IconNames } from '@vanguard/Icon/IconNames';
import { expect, fn, within } from 'storybook/test';
import { IconButton } from './IconButton';

export default { title: 'Vanguard/IconButton/Accent', beforeEach: withoutStorybookTheme };

export const HoverAndPressed = {
  render: () => (
    <div style={{ display: 'flex', gap: 12 }}>
      <IconButton icon={IconNames.edit} isActive={false} />
      <IconButton icon={IconNames.edit} isActive />
      <IconButton icon={IconNames.edit} isActive={false} isDisabled />
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const [regular, pressed, disabled] = within(canvasElement).getAllByRole('button');
    const paint = (node: HTMLElement) => getComputedStyle(node).backgroundColor;
    const transparent = 'rgba(0, 0, 0, 0)';
    const accents = ['oklch(0.97 0 0)', 'oklch(0.269 0 0)'];
    const schemes = (node: HTMLElement) => {
      const { defaultLookLight, defaultLookDark } = readPresetStyles(() => paint(node));
      return [defaultLookLight, defaultLookDark];
    };

    expect(schemes(regular)).toEqual([transparent, transparent]);
    expect.soft(schemes(pressed)).toEqual(accents);
    await userEvent.hover(regular);
    expect.soft(schemes(regular)).toEqual(accents);
    await userEvent.hover(disabled);
    expect(schemes(disabled)).toEqual([transparent, transparent]);

    pressed.style.setProperty('--fn-bg-hov-p-gl', '#f00');
    try {
      expect(schemes(pressed)).toEqual(['color(srgb 1 0 0 / 0.32)', 'color(srgb 1 0 0 / 0.32)']);
    } finally {
      pressed.style.removeProperty('--fn-bg-hov-p-gl');
    }
  },
};

export const KeyboardActivation: StoryObj<typeof IconButton> = {
  args: { icon: IconNames.edit, isActive: false, onClick: fn() },
  render: (args) => (
    <>
      <IconButton {...args} />
      <IconButton {...args} isDisabled />
    </>
  ),
  play: async ({ canvasElement, args }) => {
    const [enabled, disabled] = within(canvasElement).getAllByRole('button');
    await userEvent.tab();
    expect(enabled).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect.soft(args.onClick).toHaveBeenCalledTimes(1);
    await userEvent.keyboard(' ');
    expect.soft(args.onClick).toHaveBeenCalledTimes(2);
    await userEvent.click(enabled);
    expect.soft(args.onClick).toHaveBeenCalledTimes(3);

    disabled.focus();
    await userEvent.keyboard('{Enter} ');
    await userEvent.click(disabled);
    expect(args.onClick).toHaveBeenCalledTimes(3);
  },
};
