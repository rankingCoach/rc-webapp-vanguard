import { AgentShaderBackground } from '../AgentShaderBackground';
import { ADO_MODE_SHADER_RENDER_PROPS } from '../ado-mode-shader';
import { P_ADO_MODE } from '../agentShader';
import { expectCanvasMounted, Story } from './AgentShaderBackground.default';

export default {};

export const AdoMode: Story = {
  render: () => (
    <div style={{ position: 'relative', width: '100vw', height: '100vh' }}>
      <AgentShaderBackground params={P_ADO_MODE} {...ADO_MODE_SHADER_RENDER_PROPS} paused />
    </div>
  ),
  play: expectCanvasMounted,
  parameters: {
    docs: {
      description: {
        story:
          'The Ado-mode look exactly as the app shell (AdoModeBackground) and the agent chat backdrop (Agent) render it: `P_ADO_MODE` with the ripple displacement map, a quarter render scale capped at 512px wide and a 20fps cap, filling the container with no fade or scroll morph.',
      },
    },
  },
};
