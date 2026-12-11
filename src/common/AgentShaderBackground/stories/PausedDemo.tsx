import { useEffect, useState } from 'react';
import { AgentShaderBackground } from '../AgentShaderBackground';
import { ADO_MODE_SHADER_RENDER_PROPS } from '../ado-mode-shader';
import { P_ADO_MODE } from '../agentShader';

/** Animates for one second, then passes `paused` the way a rear Ado window does, so the held last frame shows. */
export const PausedDemo = () => {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setPaused(true), 1000);
    return () => window.clearTimeout(timeoutId);
  }, []);

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh' }}>
      <AgentShaderBackground params={P_ADO_MODE} {...ADO_MODE_SHADER_RENDER_PROPS} paused={paused} />
    </div>
  );
};
