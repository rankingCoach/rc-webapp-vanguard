import { expect, fn, waitFor, within } from 'storybook/test';
import { Story, squareSource } from './_BusinessLogoSquareEditor.default';

/** Already square: it opens on the whole logo like every source, and is offered no regeneration. */
export default {};
export const SquareSource: Story = {
  args: {
    ...squareSource,
    hasExistingBusinessLogo: false,
    onGenerateSquareVersion: fn(),
    onConfirm: fn(async () => {}),
    onCancel: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByText('Use as business logo')).toBeVisible(), { timeout: 10000 });
    await expect(canvas.queryByTestId('generateSquareVersion')).toBeNull();
  },
};
