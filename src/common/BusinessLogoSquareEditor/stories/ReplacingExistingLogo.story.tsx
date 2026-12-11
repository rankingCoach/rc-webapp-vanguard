import { expect, fn, waitFor, within } from 'storybook/test';
import { Story, wideWordmarkSource } from './_BusinessLogoSquareEditor.default';

/**
 * A business logo is already set: the button becomes "Replace business logo" and names the consequence —
 * `updateToArgus()` deletes the previous LOGO item from every connected directory.
 */
export default {};
export const ReplacingExistingLogo: Story = {
  args: {
    ...wideWordmarkSource,
    hasExistingBusinessLogo: true,
    onGenerateSquareVersion: fn(),
    onConfirm: fn(async () => {}),
    onCancel: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByText('Replace business logo')).toBeVisible(), { timeout: 10000 });
  },
};
