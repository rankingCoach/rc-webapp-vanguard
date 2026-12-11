import { AgentShaderBackground } from '../AgentShaderBackground';
import { P_DARK_START } from '../agentShader';
import { expectCanvasMounted, Story } from './AgentShaderBackground.default';

export default {};

export const DarkStart: Story = {
  render: () => (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', background: '#141414' }}>
      <AgentShaderBackground params={P_DARK_START} paused />
    </div>
  ),
  play: expectCanvasMounted,
  parameters: {
    docs: {
      description: {
        story: 'Dark theme · START preset. Pre-scroll dark conversation bg with one dominant teal blob.',
      },
    },
  },
};
