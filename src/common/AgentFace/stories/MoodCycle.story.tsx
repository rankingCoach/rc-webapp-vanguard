import React, { useEffect, useState } from 'react';
import { AgentFace, AgentFaceMood } from '../AgentFace';
import { ALL_MOODS, Story, stageStyles } from './_AgentFace.default';

export default {};
const CYCLE_DWELL_MS: Record<AgentFaceMood, number> = {
  idle: 3500,
  happy: 2500,
  thinking: 2500,
  waiting: 3000,
  reading: 3500,
  success: 2200,
  voice: 3000,
};

const MoodCycleDemo = () => {
  const [idx, setIdx] = useState(0);
  const mood = ALL_MOODS[idx];

  useEffect(() => {
    const t = window.setTimeout(() => setIdx((i) => (i + 1) % ALL_MOODS.length), CYCLE_DWELL_MS[mood]);
    return () => window.clearTimeout(t);
  }, [idx, mood]);

  return (
    <div style={stageStyles}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
        <AgentFace mood={mood} size={260} bubbleText={mood} />
        <div
          style={{
            display: 'flex',
            gap: 8,
            fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
            fontSize: 12,
            color: '#5a6b70',
          }}
        >
          {ALL_MOODS.map((m, i) => (
            <span
              key={m}
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                background: i === idx ? '#00495D' : 'transparent',
                color: i === idx ? '#fff' : '#5a6b70',
                border: `1px solid ${i === idx ? '#00495D' : '#cfd9dc'}`,
                fontWeight: i === idx ? 600 : 400,
                textTransform: 'capitalize',
              }}
            >
              {m}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

export const MoodCycle: Story = {
  render: () => <MoodCycleDemo />,
  parameters: {
    docs: {
      description: {
        story:
          'Auto-cycles through every mood with the speech bubble announcing the active mood. Useful for verifying that entry/exit transitions remain clean across the full state machine.',
      },
    },
  },
};
