import { expect, fn, waitFor, within } from 'storybook/test';
import { Story, tallSource } from './_BusinessLogoSquareEditor.default';

/** Taller than wide, and a JPEG — so the bars land left and right and Transparent is not offered. */
export default {};
export const TallSource: Story = {
  args: {
    ...tallSource,
    hasExistingBusinessLogo: false,
    onConfirm: fn(async () => {}),
    onCancel: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByText('Use as business logo')).toBeVisible(), { timeout: 10000 });
    await expect(canvas.queryByTestId('generateSquareVersion')).toBeNull();
  },
};
