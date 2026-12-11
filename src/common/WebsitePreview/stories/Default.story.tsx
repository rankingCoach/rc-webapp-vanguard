import { renderInBox, SAMPLE_EDITOR_URL, Story } from './_WebsitePreview.default';

/** Inline device selector above the frame — how the chat WebsiteEditor mounts it. */
export const Default: Story = {
  args: {
    editorUrl: SAMPLE_EDITOR_URL,
    handshakeTimeoutMs: 100,
  },
  render: renderInBox,
};
