import type { AgentShaderBackgroundProps } from './AgentShaderBackground';
import rippleMapUrl from './displacement-ripple.jpg';

/**
 * How Ado mode renders the `P_ADO_MODE` preset: the ripple displacement map at a quarter resolution, at most 512px wide,
 * capped at 20fps (the designer's optimised `ado-animated-bg`; the blur hides the upscale and the motion is slow). Shared
 * by the app-wide background (AdoModeBackground) and the agent chat's backdrop (Agent), so both canvases animate identically.
 */
export const ADO_MODE_SHADER_RENDER_PROPS = {
  displacementMapUrl: rippleMapUrl,
  renderScale: 0.25,
  maxRenderWidth: 512,
  maxFps: 20,
} satisfies Pick<AgentShaderBackgroundProps, 'displacementMapUrl' | 'renderScale' | 'maxRenderWidth' | 'maxFps'>;
