import React from 'react';
import { ScreenSizeSelector } from '../ScreenSizeSelector/ScreenSizeSelector';
import { renderInBox, SAMPLE_EDITOR_URL, Story } from './_WebsitePreview.default';

/**
 * Host-rendered control surface via the `controls` render-prop — how the website-builder page drives
 * its own selector (it returns a `createPortal` into the modal TopBar; here it renders inline).
 */
export const WithControls: Story = {
  args: {
    editorUrl: SAMPLE_EDITOR_URL,
    handshakeTimeoutMs: 100,
    controls: ({ screenSize, availableSizes, setScreenSize }) =>
      screenSize ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 8 }}>
          <ScreenSizeSelector value={screenSize} availableSizes={availableSizes} onChange={setScreenSize} />
        </div>
      ) : null,
  },
  render: renderInBox,
};
