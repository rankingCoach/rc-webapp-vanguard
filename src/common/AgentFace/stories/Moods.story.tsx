import React, { CSSProperties } from 'react';
import { AgentFace } from '../AgentFace';
import { ALL_MOODS, MOOD_DESCRIPTIONS, moodCaption, moodLabel, Story, stageStyles } from './_AgentFace.default';

export default {};
const moodGrid: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(3, 1fr)',
  gap: 48,
  padding: 48,
  width: '100%',
  maxWidth: 1100,
  margin: '0 auto',
  background: '#fff',
};

const moodCell: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 16,
};

export const Moods: Story = {
  render: () => (
    <div style={{ ...stageStyles, background: '#f4f6f7', alignItems: 'flex-start' }}>
      <div style={moodGrid}>
        {ALL_MOODS.map((m) => (
          <div key={m} style={moodCell}>
            <AgentFace mood={m} size={180} />
            <span style={moodLabel}>{m}</span>
            <span style={moodCaption}>{MOOD_DESCRIPTIONS[m]}</span>
          </div>
        ))}
      </div>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story: "All six moods rendered side-by-side. Each instance has its own state machine — they don't synchronise.",
      },
    },
  },
};
