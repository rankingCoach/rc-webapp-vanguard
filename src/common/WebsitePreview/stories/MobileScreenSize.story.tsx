import React from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { WebsitePreview } from '../WebsitePreview';
import { SAMPLE_EDITOR_URL, Story } from './_WebsitePreview.default';

/**
 * The inline selector switched to the mobile frame: the site renders at the fixed 390 px device width. The selector
 * offers a device frame only when the panel is wide enough to show it at full size, so the box has a definite width.
 */
export const MobileScreenSize: Story = {
  args: {
    editorUrl: SAMPLE_EDITOR_URL,
    handshakeTimeoutMs: 100,
  },
  render: (args) => (
    <div style={{ height: 600, width: 1000, display: 'flex' }}>
      <WebsitePreview {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByText('Mobile', {}, { timeout: 5000 }));
    await waitFor(() => expect(canvasElement.querySelector('[data-screen-size="mobile"]')).not.toBeNull(), {
      timeout: 5000,
    });
  },
};
