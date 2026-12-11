import { Story } from './AgentShaderBackground.default';
import { PausedDemo } from './PausedDemo';

export default {};

export const PausedKeepsLastFrame: Story = {
  render: () => <PausedDemo />,
  parameters: {
    docs: {
      description: {
        story:
          '`paused`: the Ado-mode canvas animates for one second, then the render loop stops and the last frame stays on the canvas. Unpausing resumes the loop with an immediate draw.',
      },
    },
  },
};
