import { AgentShaderBackground } from '../AgentShaderBackground';
import { P_LIGHT_START } from '../agentShader';
import { expectCanvasMounted, Story } from './AgentShaderBackground.default';

export default {};

export const FadeOverlay: Story = {
  render: () => (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', background: '#f5f9ff' }}>
      <AgentShaderBackground params={P_LIGHT_START} fade heightVh={60} paused />
    </div>
  ),
  play: expectCanvasMounted,
  parameters: {
    docs: {
      description: {
        story:
          'Production-style fade overlay — the shader occupies the top portion of the surface and fades into the bg color toward its bottom edge. This is the mode used by `AdoAiDashboard` and `AdoAiChat`.',
      },
    },
  },
};
