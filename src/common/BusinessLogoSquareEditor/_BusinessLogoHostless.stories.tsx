import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, fn, userEvent, within } from 'storybook/test';
import { BusinessLogoSquareEditor } from './BusinessLogoSquareEditor';
import { wideWordmarkSource } from './stories/_BusinessLogoSquareEditor.default';
import previews from './BusinessLogoDestinationPreviews/BusinessLogoDestinationPreviews.module.scss';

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
    expect.soft(paint.shadcnLight).toEqual({ canvasOutline: '1px', frameFill: 'oklch(1 0 0)', checkerboard: true, selected: true });
    expect(paint.shadcnDark).toEqual({ canvasOutline: '1px', frameFill: 'oklch(0.205 0 0)', checkerboard: true, selected: true });
  },
};
