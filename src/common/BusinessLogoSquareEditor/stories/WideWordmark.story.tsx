import { expect, fn, waitFor, within } from 'storybook/test';
import { Story, wideWordmarkSource } from './_BusinessLogoSquareEditor.default';

/** The default case: a 16:9 wordmark, offered padding first and a square regeneration alongside it. */
export default {};
export const WideWordmark: Story = {
  args: {
    ...wideWordmarkSource,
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
