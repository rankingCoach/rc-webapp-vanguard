import React from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { AgentFace } from '../AgentFace';
import { moodLabel, Story, stageStyles } from './_AgentFace.default';

export default {};

const playStatesOf = (face: HTMLElement, keyframesName: string) =>
  face
    .querySelector('svg')!
    .getAnimations({ subtree: true })
    .filter((animation): animation is CSSAnimation => animation instanceof CSSAnimation)
    .filter((animation) => animation.animationName.includes(keyframesName))
    .map((animation) => animation.playState);

export const AmbientIdle: Story = {
  // Storybook installs no ambient tracker: force the idle tab through the root var it would write.
  beforeEach: () => {
    document.documentElement.style.setProperty('--ambient-play-state', 'paused');
    return () => document.documentElement.style.removeProperty('--ambient-play-state');
  },
  render: () => (
    <div style={{ ...stageStyles, gap: 64 }}>
      <div
        data-testid="ambient-face"
        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}
      >
        <AgentFace mood="happy" size={180} />
        <span style={moodLabel}>happy: frozen</span>
      </div>
      <div data-testid="turn-face" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <AgentFace mood="thinking" size={180} />
        <span style={moodLabel}>thinking: keeps moving</span>
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const ambientFace = canvas.getByTestId('ambient-face');
    const turnFace = canvas.getByTestId('turn-face');

    await waitFor(() => expect(playStatesOf(ambientFace, 'blink')).toEqual(['paused']));
    await expect(playStatesOf(ambientFace, 'bob')).toEqual(['paused']);
    await expect(playStatesOf(turnFace, 'bob')).toEqual(['running']);
    await expect(playStatesOf(turnFace, 'orbit')).toEqual(['running']);
    await expect(playStatesOf(turnFace, 'badgeSpin')).toEqual(['running']);
  },
  parameters: {
    docs: {
      description: {
        story:
          'The tab is ambient-idle (`--ambient-play-state: paused` on the root). The resting face holds its float and blink on the current frame; a turn mood keeps moving.',
      },
    },
  },
};
