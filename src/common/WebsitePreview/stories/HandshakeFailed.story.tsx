import { expect, fn, waitFor, within } from 'storybook/test';
import { renderInBox, SAMPLE_SAME_ORIGIN_EDITOR_URL, Story } from './_WebsitePreview.default';

/** The framed page carries no editor bridge: the handshake gives up, the preview is view-only and the mode switch is gone. */
export const HandshakeFailed: Story = {
  args: {
    editorUrl: SAMPLE_SAME_ORIGIN_EDITOR_URL,
    handshakeTimeoutMs: 100,
    onStatusChange: fn(),
  },
  render: renderInBox,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(args.onStatusChange).toHaveBeenCalledWith('no-bridge'), { timeout: 10000 });
    await expect(canvas.queryByTestId('edit-mode-toggle')).toBeNull();
    await expect(canvas.getByTitle('Website preview')).toBeVisible();
  },
};
