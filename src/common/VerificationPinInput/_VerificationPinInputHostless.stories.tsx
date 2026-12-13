import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { VerificationPinInput } from './VerificationPinInput';
import styles from './VerificationPinInput.module.scss';

const meta = {
  title: 'Vanguard/VerificationPinInput/Hostless',
  component: VerificationPinInput,
} satisfies Meta<typeof VerificationPinInput>;

export default meta;
type Story = StoryObj<typeof VerificationPinInput>;

export const PinDebtPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <div data-testid="regular-pin">
        <VerificationPinInput adornment={undefined} pinMask="000000" />
      </div>
      <div data-testid="invalid-pin">
        <VerificationPinInput adornment={undefined} pinMask="000000" pinIsIncorrect />
      </div>
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const regular = canvas.getByTestId('regular-pin');
    const invalid = canvas.getByTestId('invalid-pin').querySelector(`.${styles.input}`)!;
    const wrapper = regular.querySelector(`.${styles.input}`)!;
    const input = regular.querySelector('input')!;
    const paint = readPresetStyles(() => {
      const field = getComputedStyle(wrapper);
      const mask = getComputedStyle(input);
      return {
        fill: [field.backgroundColor, mask.backgroundColor],
        ink: [field.color, mask.color],
        border: [field.borderTopWidth, field.borderTopColor],
        invalid: getComputedStyle(invalid).borderTopColor,
      };
    });

    expect({ light: paint.defaultLookLight, dark: paint.defaultLookDark }).toEqual({
      light: {
        fill: ['oklch(0.97 0 0)', 'oklch(0.97 0 0)'],
        ink: ['oklch(0.145 0 0)', 'oklch(0.145 0 0)'],
        border: ['1px', 'oklch(0.922 0 0)'],
        invalid: 'oklch(0.577 0.245 27.325)',
      },
      dark: {
        fill: ['oklch(0.269 0 0)', 'oklch(0.269 0 0)'],
        ink: ['oklch(0.985 0 0)', 'oklch(0.985 0 0)'],
        border: ['1px', 'oklch(1 0 0 / 0.1)'],
        invalid: 'oklch(0.704 0.191 22.216)',
      },
    });
  },
};
