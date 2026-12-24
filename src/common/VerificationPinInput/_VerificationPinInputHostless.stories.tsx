import type { Meta, StoryObj } from '@storybook/react-vite';
import { expectClassicPaint, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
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
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const regular = canvas.getByTestId('regular-pin');
    const invalid = canvas.getByTestId('invalid-pin');
    const wrapper = regular.querySelector(`.${styles.input}`)!;
    const input = regular.querySelector('input')!;
    const read = () => {
      const field = getComputedStyle(wrapper);
      const mask = getComputedStyle(input);
      return {
        fill: [field.backgroundColor, mask.backgroundColor],
        ink: [field.color, mask.color],
        border: field.borderTopWidth,
      };
    };
    // no box of its own around the field or the digits
    const clear = ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)'];
    // before the default look, whose sizes the field would still be leaving
    await expectClassicPaint(regular, 'pin');
    await expectClassicPaint(invalid, 'invalid pin');
    const paint = readPresetStyles(read);
    expect({ light: paint.defaultLookLight, dark: paint.defaultLookDark }).toEqual({
      light: { fill: clear, ink: ['oklch(0.145 0 0)', 'oklch(0.145 0 0)'], border: '0px' },
      dark: { fill: clear, ink: ['oklch(0.985 0 0)', 'oklch(0.985 0 0)'], border: '0px' },
    });
    expect(read()).toMatchObject({ fill: clear, border: '0px' });
  },
};

/** A wrong PIN: the field's own outline turns red, in every look. */
export const IncorrectPin: Story = {
  render: PinDebtPaint.render,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const outline = (testId: string) =>
      getComputedStyle(canvas.getByTestId(testId).querySelector('.MuiOutlinedInput-notchedOutline')!).borderTopColor;
    await expect(outline('invalid-pin')).toBe('rgb(244, 64, 52)');
    await expect(outline('regular-pin')).not.toBe(outline('invalid-pin'));
    await expectClassicPaint(canvas.getByTestId('invalid-pin'), 'invalid pin');
    const looks = readPresetStyles(() => [outline('regular-pin'), outline('invalid-pin')]);
    for (const [look, [regular, invalid]] of Object.entries(looks)) await expect(regular, look).not.toBe(invalid);
  },
};
