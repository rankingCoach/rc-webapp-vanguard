import type { Meta, StoryObj } from '@storybook/react-vite';
import { expectClassicPaint, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { BusinessLogoSquareEditor } from './BusinessLogoSquareEditor';
import { wideWordmarkSource } from './stories/_BusinessLogoSquareEditor.default';
import previews from './BusinessLogoDestinationPreviews/BusinessLogoDestinationPreviews.module.scss';
import stage from './BusinessLogoSquareStage/BusinessLogoSquareStage.module.scss';

const meta = { title: 'Vanguard/Business logo square editor/Hostless', component: BusinessLogoSquareEditor } satisfies Meta<typeof BusinessLogoSquareEditor>;
export default meta;
type Story = StoryObj<typeof BusinessLogoSquareEditor>;

export const CanvasAndTransparency: Story = {
  beforeEach: withoutStorybookTheme,
  args: { ...wideWordmarkSource, hasExistingBusinessLogo: false, onCancel: fn(), onConfirm: fn(async () => {}) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const swatch = canvas.getByRole('button', { name: 'Transparent' });
    await userEvent.click(swatch);
    expect(swatch).toHaveAttribute('aria-pressed', 'true');
    const stage = canvas.getByTestId('businessLogoPadStage');
    const frame = canvasElement.querySelector('.' + previews.frame)!;
    const paint = readPresetStyles(() => {
      const square = getComputedStyle(swatch);
      return {
        canvasOutline: getComputedStyle(stage).borderTopWidth,
        frameFill: getComputedStyle(frame).backgroundColor,
        checkerboard: square.backgroundImage.includes('linear-gradient'),
        selected: square.boxShadow !== 'none',
      };
    });
    expect.soft(paint.defaultLookLight).toEqual({ canvasOutline: '1px', frameFill: 'oklch(1 0 0)', checkerboard: true, selected: true });
    expect(paint.defaultLookDark).toEqual({ canvasOutline: '1px', frameFill: 'oklch(0.205 0 0)', checkerboard: true, selected: true });
  },
};

/** The hint over the crop reads the theme's dark surface as a colour, so it follows dark mode in every look. */
export const CropHintFill: Story = {
  args: { ...wideWordmarkSource, hasExistingBusinessLogo: false, onCancel: fn(), onConfirm: fn(async () => {}) },
  render: (args) => (
    <div style={{ '--fn-bg-dark': '#ab3210' } as CSSProperties}>
      <BusinessLogoSquareEditor {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText('Cropped to fill'));
    const crop = await canvas.findByTestId('businessLogoCropStage');
    const hint = crop.querySelector<HTMLElement>('.' + stage.dragHint)!;
    expect(getComputedStyle(hint).backgroundColor).toBe('color(srgb 0.670588 0.196078 0.0627451 / 0.7)');
    await expectClassicPaint(hint, 'crop hint');
  },
};

export const HostlessCropHintInk: Story = {
  ...CropHintFill,
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText('Cropped to fill'));
    const crop = await canvas.findByTestId('businessLogoCropStage');
    const hint = within(crop).getByText('Drag to reposition');
    const ink = readPresetStyles(() => getComputedStyle(hint).color);
    expect(ink.defaultLookLight).toBe('oklch(1 0 0)');
    expect(ink.defaultLookDark).toBe('oklch(0.985 0 0)');
  },
};
