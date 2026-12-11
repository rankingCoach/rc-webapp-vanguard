import React from 'react';
import { AgentFace } from '../AgentFace';
import { Story, stageStyles } from './_AgentFace.default';

export default {};
const SIZE_PRESETS: Array<{ label: string; size: number }> = [
  { label: '60px', size: 60 },
  { label: '120px', size: 120 },
  { label: '200px', size: 200 },
  { label: '320px', size: 320 },
];

export const Sizes: Story = {
  render: () => (
    <div
      style={{
        ...stageStyles,
        background: '#fff',
        display: 'flex',
        gap: 80,
        alignItems: 'center',
      }}
    >
      {SIZE_PRESETS.map(({ label, size }) => (
        <div key={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <AgentFace mood="happy" size={size} />
          <span
            style={{
              fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
              fontSize: 12,
              color: '#5a6b70',
            }}
          >
            {label}
          </span>
        </div>
      ))}
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'The component scales cleanly with the `size` prop — viewBox is fixed, all geometry is SVG units. Sub-100px is still legible but consider hiding the bubble.',
      },
    },
  },
};
