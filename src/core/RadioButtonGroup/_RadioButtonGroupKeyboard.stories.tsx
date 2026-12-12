import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { RadioButtonGroup } from './RadioButtonGroup';

const meta = {
  title: 'Vanguard/RadioButtonGroup/Keyboard',
  component: RadioButtonGroup,
  args: {
    name: 'keyboard-options',
    options: [
      { labelText: 'First option', value: 'first' },
      { labelText: 'Disabled option', value: 'disabled', disabled: true },
      { labelText: 'Second option', value: 'second' },
    ],
  },
  render: (args) => (
    <>
      <button>Before group</button>
      <RadioButtonGroup {...args} />
      <button>After group</button>
    </>
  ),
} satisfies Meta<typeof RadioButtonGroup>;
export default meta;
type Story = StoryObj<typeof meta>;

const setDesignLanguage = (enabled: boolean) => () => {
  const prior = document.body.getAttribute('data-design-language');
  document.body.toggleAttribute('data-design-language', enabled);
  return () => {
    if (prior === null) document.body.removeAttribute('data-design-language');
    else document.body.setAttribute('data-design-language', prior);
  };
};

const verifyKeyboardBehavior: Story['play'] = async ({ args, canvasElement }) => {
  const canvas = within(canvasElement);
  const before = canvas.getByRole('button', { name: 'Before group' });
  const after = canvas.getByRole('button', { name: 'After group' });

  const first = canvas.getByTestId('radio-button0');
  const disabled = canvas.getByTestId('radio-button1');
  const second = canvas.getByTestId('radio-button2');

  await userEvent.tab();
  await expect(before).toHaveFocus();
  await userEvent.tab();
  await expect(first).toHaveFocus();
  await expect(first).not.toBeChecked();
  const indicator = first.nextElementSibling!;
  await expect(getComputedStyle(indicator, '::before').outlineStyle).toBe('solid');

  await userEvent.keyboard(' ');
  await expect(first).toBeChecked();
  await expect(args.onValueChange).toHaveBeenCalledTimes(1);
  await expect(args.onValueChange).toHaveBeenCalledWith(
    'first',
    expect.objectContaining({ reason: 'item-press', canceled: false }),
  );

  await userEvent.keyboard('{ArrowRight}');
  await expect(second).toHaveFocus();
  await expect(second).toBeChecked();
  await expect(first).not.toBeChecked();
  await expect(disabled).not.toBeChecked();
  await expect(args.onValueChange).toHaveBeenCalledTimes(2);
  await expect(args.onValueChange).toHaveBeenLastCalledWith('second', expect.objectContaining({ reason: 'item-press' }));

  await userEvent.keyboard('{ArrowLeft}');
  await expect(first).toHaveFocus();
  await expect(first).toBeChecked();
  await expect(args.onValueChange).toHaveBeenCalledTimes(3);
  await expect(args.onValueChange).toHaveBeenLastCalledWith('first', expect.objectContaining({ reason: 'item-press' }));

  await userEvent.tab();
  await expect(after).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect(first).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect(before).toHaveFocus();
  await expect(args.onValueChange).toHaveBeenCalledTimes(3);
};

export const Classic: Story = {
  args: { onValueChange: fn() },
  beforeEach: setDesignLanguage(false),
  play: verifyKeyboardBehavior,
};

export const Default: Story = {
  args: { onValueChange: fn() },
  beforeEach: setDesignLanguage(true),
  play: verifyKeyboardBehavior,
};
