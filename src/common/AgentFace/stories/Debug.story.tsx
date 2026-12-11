import React from 'react';
import { AgentFace } from '../AgentFace';
import { Story, stageStyles } from './_AgentFace.default';

export default {};
export const Debug: Story = {
  render: () => (
    <div style={stageStyles}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
        <AgentFace mood="happy" size={300} debug={true} />
        <p
          style={{
            fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
            fontSize: 12,
            color: '#5a6b70',
            margin: 0,
            textAlign: 'center',
            maxWidth: 300,
          }}
        >
          Drag the red squares to reshape the mouth. Live coordinates print in the bottom-left. Authoring aid only —
          never ship with <code>debug</code> on.
        </p>
      </div>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'The `debug` overlay exposes the 4 mouth control points as draggable squares and prints their live coordinates. Use it when porting the geometry to a new mood. Disabled in `waiting` (the wave is JS-driven).',
      },
    },
  },
};
