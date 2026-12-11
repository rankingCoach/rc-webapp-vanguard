import React from 'react';
import { AgentFace } from '../AgentFace';
import { moodLabel, Story, stageStyles } from './_AgentFace.default';

export default {};
export const EyeTracking: Story = {
  render: () => (
    <div style={{ ...stageStyles, alignItems: 'stretch', flexDirection: 'column', gap: 24 }}>
      <p
        style={{
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          fontSize: 13,
          color: '#5a6b70',
          margin: 0,
          textAlign: 'center',
        }}
      >
        Move your cursor anywhere on the page — the eyes track you (left toggle on, right toggle off).
      </p>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-around',
          alignItems: 'center',
          flex: 1,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <AgentFace mood="happy" size={200} eyeTracking={true} />
          <span style={moodLabel}>eyeTracking: true</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <AgentFace mood="happy" size={200} eyeTracking={false} />
          <span style={moodLabel}>eyeTracking: false</span>
        </div>
      </div>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'The eye follows the cursor anywhere on the page (capped at 5 SVG units of travel). Toggle off when the face should remain neutral.',
      },
    },
  },
};
