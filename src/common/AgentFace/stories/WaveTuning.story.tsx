import React from 'react';
import { AgentFace, AgentFaceWaveTuning } from '../AgentFace';
import { moodLabel, Story, stageStyles } from './_AgentFace.default';

export default {};
const WAVE_PRESETS: Array<{ name: string; wave: Partial<AgentFaceWaveTuning> | undefined }> = [
  { name: 'Default', wave: undefined },
  { name: 'Big & slow', wave: { amp: 14, period: 4.5 } },
  { name: 'Tight & quick', wave: { amp: 4, period: 1.5, lag: Math.PI / 3 } },
];

export const WaveTuning: Story = {
  render: () => (
    <div style={{ ...stageStyles, background: '#fff' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 48 }}>
        {WAVE_PRESETS.map(({ name, wave }) => (
          <div key={name} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <AgentFace mood="waiting" size={180} wave={wave} />
            <span style={moodLabel}>{name}</span>
            <code
              style={{
                fontSize: 11,
                fontFamily: 'ui-monospace, monospace',
                color: '#5a6b70',
                textAlign: 'center',
                maxWidth: 200,
              }}
            >
              {wave ? JSON.stringify(wave) : '{ midY: 170, amp: 7, period: 2.8, lag: π/2 }'}
            </code>
          </div>
        ))}
      </div>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          "Override any subset of the waiting-wave tuning via the `wave` prop. Defaults: `{ midY: 170, amp: 7, period: 2.8, lag: π/2 }`. The wave is only active while `mood === 'waiting'`.",
      },
    },
  },
};
