import React from 'react';
import { AgentFace } from '../AgentFace';
import { Story, stageStyles } from './_AgentFace.default';

export default {};
export const SpeechBubble: Story = {
  render: () => (
    <div style={stageStyles}>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 120,
          alignItems: 'flex-end',
          padding: '100px 80px 0 0',
        }}
      >
        <AgentFace mood="idle" size={72} bubbleText="Click me and I'll help you with this page." />
        <AgentFace
          mood="idle"
          size={56}
          bubblePlacement="aboveRight"
          bubbleText="Click me and I'll help you with this page."
          style={{ alignSelf: 'flex-start', marginLeft: 24 }}
        />
        <AgentFace
          mood="idle"
          size={56}
          bubblePlacement="aboveRight"
          bubbleMaxWidth={200}
          bubbleText="Click me and I'll help you with this page."
          style={{ alignSelf: 'flex-start', marginLeft: 24 }}
        />
        <AgentFace
          mood="idle"
          size={72}
          bubblePlacement="left"
          bubbleText="Click me and I'll take care of your open tasks."
        />
        <AgentFace mood="happy" size={180} bubbleText="Hi there! I'm Ado." />
        <AgentFace mood="thinking" size={180} bubbleText="Hmm, let me think about that for a second…" />
        <AgentFace mood="success" size={180} bubbleText="Done! Your campaign has been published." />
      </div>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'Pass `bubbleText` to enable the speech bubble; it sits just above the face, in Ado\'s own colours. Bubbles grow leftward up to `max-width: 280px`; `bubblePlacement="aboveRight"` mirrors them for a face without room on its left, and `bubbleMaxWidth` narrows them on a small screen. `bubblePlacement="left"` puts the bubble level with a face mid-page. Use `bubbleOpen={false}` to force-hide without unmounting the text.',
      },
    },
  },
};
