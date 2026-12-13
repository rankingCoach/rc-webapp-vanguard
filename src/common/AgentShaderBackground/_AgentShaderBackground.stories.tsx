import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import styles from './AgentShaderBackground.module.scss';
import { AgentShaderBackground } from './AgentShaderBackground';
import { AdoMode as _AdoMode } from './stories/AdoMode.story';
import { Story } from './stories/AgentShaderBackground.default';
import { DarkEnd as _DarkEnd } from './stories/DarkEnd.story';
import { DarkStart as _DarkStart } from './stories/DarkStart.story';
import { FadeOverlay as _FadeOverlay } from './stories/FadeOverlay.story';
import { LightEnd as _LightEnd } from './stories/LightEnd.story';
import { LightStart as _LightStart } from './stories/LightStart.story';
import { PausedKeepsLastFrame as _PausedKeepsLastFrame } from './stories/Paused.story';
import { ScrollMorphDark as _ScrollMorphDark } from './stories/ScrollMorphDark.story';
import { ScrollMorphLight as _ScrollMorphLight } from './stories/ScrollMorphLight.story';
import { Tuner as _Tuner } from './stories/Tuner.story';

export default {
  title: 'BuildingBlocks/AgentShaderBackground',
  component: AgentShaderBackground,
  parameters: {
    docs: {
      description: {
        component: `
**AgentShaderBackground** — animated WebGL gradient canvas used as the painterly background under ado.ai surfaces.

Three color blobs orbit and warp via a displacement texture; an optional brand-mark raster/halftone overlay enables on the END preset. The component is a pure renderer — it accepts \`params\` for a static config or \`resolveParams\`/\`resolveHeightPx\` for per-frame morphing (driven from any source: scroll, timeline, gesture, etc.).

**Stories:**
- **LightStart / LightEnd / DarkStart / DarkEnd** — the four canonical presets in isolation.
- **FadeOverlay** — production mode used by AdoAiDashboard / AdoAiChat.
- **AdoMode** — the Ado-mode preset with the ripple map, as the app shell and the Ado-mode agent chat render it.
- **Tuner** — admin-style live tuner with controls for every param.
- **ScrollMorphLight / ScrollMorphDark** — scroll-driven START → END morph with a growing canvas height; mirrors the prototype's \`ConversationShaderBackground\` integration.
- **PausedKeepsLastFrame** — \`paused\`: the loop stops and the last frame stays on the canvas.
`,
      },
    },
  },
};

export const LightStart: Story = { ..._LightStart };
export const LightEnd: Story = { ..._LightEnd };
export const DarkStart: Story = { ..._DarkStart };
export const DarkEnd: Story = { ..._DarkEnd };
export const FadeOverlay: Story = { ..._FadeOverlay };
export const AdoMode: Story = { ..._AdoMode };
export const Tuner: Story = { ..._Tuner };
export const ScrollMorphLight: Story = { ..._ScrollMorphLight };
export const ScrollMorphDark: Story = { ..._ScrollMorphDark };
export const PausedKeepsLastFrame: Story = { ..._PausedKeepsLastFrame };

export const HostlessAgentFade: Story = {
  ..._FadeOverlay,
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const fade = canvasElement.querySelector(`.${styles.fadeRoot}`)!;
    const paint = readPresetStyles(() => getComputedStyle(fade, '::after').backgroundImage);
    expect(paint.defaultLookLight).toContain('linear-gradient(');
    expect(paint.defaultLookDark).toContain('linear-gradient(');
    expect(paint.defaultLookLight).not.toBe(paint.defaultLookDark);
  },
};
