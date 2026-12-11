import { expect, fn, waitFor, within } from 'storybook/test';
import { renderInBox, SAMPLE_BRIDGE_EDITOR_URL, Story } from './_WebsitePreview.default';

/**
 * Edit mode with a selected text element: the floating selection actions bar shows over the framed site. The bar only
 * renders when the host handles at least one per-element action (here the inline text edit and the image requests).
 */
export const SelectionBar: Story = {
  args: {
    editorUrl: SAMPLE_BRIDGE_EDITOR_URL,
    onInlineEditSaved: fn(),
    onChangeImageRequested: fn(),
    onGenerateImageRequested: fn(),
  },
  render: renderInBox,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body);
    await waitFor(() => expect(canvas.getByTestId('selection-actions-bar')).toBeVisible(), { timeout: 10000 });
    await expect(canvas.getByText('Edit text')).toBeVisible();
  },
};
