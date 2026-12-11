import { AgentShaderBackground } from '../AgentShaderBackground';
import { P_LIGHT_START } from '../agentShader';
import { expectCanvasMounted, Story } from './AgentShaderBackground.default';

export default {};

export const LightStart: Story = {
  render: () => (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', background: '#f5f9ff' }}>
      <AgentShaderBackground params={P_LIGHT_START} paused />
    </div>
  ),
  play: expectCanvasMounted,
  parameters: {
    docs: {
      description: {
        story:
          'Light theme · START preset. The pre-scroll state of the conversation header: muted teal/cyan blobs, no raster overlay.',
      },
    },
  },
};
