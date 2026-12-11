import React from 'react';
import { AgentFace } from '../AgentFace';
import { MOOD_DESCRIPTIONS, Story, stageStyles } from './_AgentFace.default';

export default {};
export const Waiting: Story = {
  render: () => (
    <div style={stageStyles}>
      <AgentFace mood="waiting" size={260} />
    </div>
  ),
  parameters: { docs: { description: { story: MOOD_DESCRIPTIONS.waiting } } },
};
