import { expect, fn, waitFor, within } from 'storybook/test';
import { Story, vectorSource } from './_BusinessLogoSquareEditor.default';

/** An SVG reports no pixel dimensions, so cropping it is a guess — and Transparent is offered. */
export default {};
export const VectorSource: Story = {
  args: {
    ...vectorSource,
    hasExistingBusinessLogo: false,
    onGenerateSquareVersion: fn(),
    onConfirm: fn(async () => {}),
    onCancel: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByTestId('generateSquareVersion')).toBeVisible(), { timeout: 10000 });
  },
};
