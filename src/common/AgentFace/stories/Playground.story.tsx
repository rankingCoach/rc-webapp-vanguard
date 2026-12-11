import React from 'react';
import { AgentFace, AgentFaceProps } from '../AgentFace';
import { Story, stageStyles } from './_AgentFace.default';

export default {};
const defaultArgs: Partial<AgentFaceProps> = {
  mood: 'happy',
  size: 260,
  blink: true,
  float: true,
  eyeTracking: true,
  debug: false,
  bubbleText: '',
};

export const Playground: Story = {
  args: defaultArgs,
  render: (args) => (
    <div style={stageStyles}>
      <AgentFace {...args} />
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Open the **Controls** panel to drive every prop interactively. Move your cursor around the page to see eye tracking; hover the face for the scared flinch.',
      },
    },
  },
};
