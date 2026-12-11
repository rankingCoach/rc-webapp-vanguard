import { AgentShaderBackground } from '../AgentShaderBackground';
import { P_DARK_END } from '../agentShader';
import { expectCanvasMounted, Story } from './AgentShaderBackground.default';

export default {};

export const DarkEnd: Story = {
  render: () => (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', background: '#141414' }}>
      <AgentShaderBackground params={P_DARK_END} paused />
    </div>
  ),
  play: expectCanvasMounted,
  parameters: {
    docs: {
      description: {
        story:
          'Dark theme · END preset. Post-scroll dark state — cyan/blue/purple blobs with the raster overlay enabled.',
      },
    },
  },
};
