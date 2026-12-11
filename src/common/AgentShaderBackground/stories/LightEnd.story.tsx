import { AgentShaderBackground } from '../AgentShaderBackground';
import { P_LIGHT_END } from '../agentShader';
import { expectCanvasMounted, Story } from './AgentShaderBackground.default';

export default {};

export const LightEnd: Story = {
  render: () => (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', background: '#f5f9ff' }}>
      <AgentShaderBackground params={P_LIGHT_END} paused />
    </div>
  ),
  play: expectCanvasMounted,
  parameters: {
    docs: {
      description: {
        story:
          'Light theme · END preset. Post-scroll state — tighter blobs and the brand-mark raster/halftone overlay enabled.',
      },
    },
  },
};
