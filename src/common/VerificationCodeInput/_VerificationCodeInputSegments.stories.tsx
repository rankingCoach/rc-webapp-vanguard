import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { VerificationCodeInput } from './VerificationCodeInput';

const meta = {
  title: 'Vanguard/VerificationCodeInput/Segmented layout',
  component: VerificationCodeInput,
  args: { codeLength: 6, values: [], onlyNumeric: true, onCodeChanged: fn() },
  beforeEach: () => {
    const body = document.body;
    const previousLook = body.getAttribute('data-design-language');
    body.setAttribute('data-design-language', 'default');
    const restoreTheme = withoutStorybookTheme();
    return () => {
      restoreTheme();
      if (previousLook === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previousLook);
    };
  },
} satisfies Meta<typeof VerificationCodeInput>;

export default meta;
type Story = StoryObj<typeof meta>;

const measureSegments = (canvas: HTMLElement) => {
  const fields = [...canvas.querySelectorAll<HTMLElement>('[data-slot="input"]')];
  const frames = fields.map((field) => field.querySelector<HTMLElement>('.MuiOutlinedInput-root')!);
  const boxes = frames.map((frame) => frame.getBoundingClientRect());
  const inlineSign = getComputedStyle(frames[0]).direction === 'rtl' ? -1 : 1;
  return {
    sizes: boxes.map(({ width, height }) => [width, height]),
    steps: boxes.slice(1).map((box, index) => (box.left - boxes[index].left) * inlineSign),
    radii: frames.map((frame) => {
      const { borderStartStartRadius, borderStartEndRadius } = getComputedStyle(frame);
      return [borderStartStartRadius, borderStartEndRadius];
    }),
    startBorders: frames.map((frame) => getComputedStyle(frame.querySelector('fieldset')!).borderInlineStartWidth),
    digitPadding: frames.map((frame) => getComputedStyle(frame.querySelector('input')!).paddingInline),
    activeRing: getComputedStyle(frames.find((frame) => frame.contains(document.activeElement))!).boxShadow,
  };
};

const checkSegments: NonNullable<Story['play']> = ({ canvasElement }) => {
  const { defaultLookLight, defaultLookDark } = readPresetStyles(() => measureSegments(canvasElement));
  for (const result of [defaultLookLight, defaultLookDark]) {
    expect(result.sizes).toEqual(Array.from({ length: 6 }, () => [36, 36]));
    expect(result.steps).toEqual([36, 36, 36, 36, 36]);
    expect(result.radii).toEqual([['8px', '0px'], ...Array.from({ length: 4 }, () => ['0px', '0px']), ['0px', '8px']]);
    expect(result.startBorders).toEqual(['1px', '0px', '0px', '0px', '0px', '0px']);
    expect(result.digitPadding).toEqual(['0px', '0px', '0px', '0px', '0px', '0px']);
    expect(result.activeRing).not.toBe('none');
  }
};

export const Segmented: Story = {
  render: (args) => <VerificationCodeInput {...args} values={[...args.values]} />,
  play: checkSegments,
};

export const RightToLeft: Story = {
  render: (args) => <div dir="rtl"><VerificationCodeInput {...args} values={[...args.values]} /></div>,
  play: checkSegments,
};

export const RestoreSeparateLayout: Story = {
  render: (args) => (
    <VanguardThemeProvider config={{ preset: 'default', behaviour: { 'verificationCodeInput.layout': 'separate' } }}>
      <VerificationCodeInput {...args} values={[...args.values]} />
    </VanguardThemeProvider>
  ),
  play: ({ canvasElement }) => {
    const { defaultLookLight, defaultLookDark } = readPresetStyles(() => measureSegments(canvasElement));
    for (const result of [defaultLookLight, defaultLookDark]) {
      expect(result.sizes).toEqual(Array.from({ length: 6 }, () => [45, 36]));
      expect(result.steps).toEqual([53, 53, 53, 53, 53]);
      expect(result.radii).toEqual(Array.from({ length: 6 }, () => ['8px', '8px']));
    }
  },
};

export const KeyboardAndPaste: Story = {
  ...Segmented,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const digits = () => canvas.getAllByRole('textbox').filter((element) => element instanceof HTMLInputElement);
    expect(digits()[0]).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(digits()[1]).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(digits()[0]).toHaveFocus();
    await userEvent.paste('123456');
    await waitFor(() => expect(args.onCodeChanged).toHaveBeenLastCalledWith({ code: '123456', fulfilled: true }));
    digits().forEach((input, index) => expect(input).toHaveValue(String(index + 1)));
    expect(digits()[5]).toHaveFocus();
    await userEvent.keyboard('{Backspace}');
    expect(args.onCodeChanged).toHaveBeenLastCalledWith({ code: '12345', fulfilled: false });
    expect(digits()[5]).toHaveValue('');
  },
};
