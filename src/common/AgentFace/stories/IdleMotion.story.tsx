import React from 'react';
import { AgentFace } from '../AgentFace';
import { moodLabel, Story, stageStyles } from './_AgentFace.default';

export default {};
const MOTION_PRESETS: Array<{ float: boolean; blink: boolean; label: string }> = [
  { float: true, blink: true, label: 'float + blink (default)' },
  { float: true, blink: false, label: 'float, no blink' },
  { float: false, blink: true, label: 'blink, no float' },
  { float: false, blink: false, label: 'static' },
];

export const IdleMotion: Story = {
  render: () => (
    <div style={{ ...stageStyles, background: '#fff' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 64, alignItems: 'center' }}>
        {MOTION_PRESETS.map(({ float, blink, label }) => (
          <div key={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <AgentFace mood="happy" size={180} float={float} blink={blink} />
            <span style={moodLabel}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'The two idle-motion props can be toggled independently. `float` is a 3.5s bob on the whole face; `blink` is a 4s ease blink (suppressed in `thinking` and `idle` moods, which manage their own eye state).',
      },
    },
  },
};
