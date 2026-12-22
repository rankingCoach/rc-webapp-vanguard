import type { CSSProperties } from 'react';
import React from 'react';
import { AgentFace } from '../AgentFace';
import { Story, stageStyles } from './_AgentFace.default';

export default {};

type ThemeVars = CSSProperties & {
  '--agent-face-gradient-start'?: string;
  '--agent-face-gradient-end'?: string;
  '--agent-face-feature'?: string;
};

const THEME_PRESETS: Array<{
  name: string;
  vars: ThemeVars;
  bg: string;
}> = [
  {
    name: 'Ado (default)',
    vars: {
      '--agent-face-gradient-start': '#00495d',
      '--agent-face-gradient-end': '#12ffff',
      '--agent-face-feature': '#ffffff',
    },
    bg: '#f4f6f7',
  },
  {
    name: 'Sunset',
    vars: {
      '--agent-face-gradient-start': '#3b0a45',
      '--agent-face-gradient-end': '#ff7e5f',
      '--agent-face-feature': '#fff5e6',
    },
    bg: '#1a0e29',
  },
  {
    name: 'Forest',
    vars: {
      '--agent-face-gradient-start': '#103018',
      '--agent-face-gradient-end': '#56e07d',
      '--agent-face-feature': '#ffffff',
    },
    bg: '#f0fff5',
  },
  {
    name: 'Royal',
    vars: {
      '--agent-face-gradient-start': '#1a0a55',
      '--agent-face-gradient-end': '#a17bff',
      '--agent-face-feature': '#fff',
    },
    bg: '#0f0a26',
  },
  {
    name: 'Mono',
    vars: {
      '--agent-face-gradient-start': '#1a1a1a',
      '--agent-face-gradient-end': '#888',
      '--agent-face-feature': '#fff',
    },
    bg: '#fafafa',
  },
  {
    name: 'Cherry',
    vars: {
      '--agent-face-gradient-start': '#52001a',
      '--agent-face-gradient-end': '#ff5a6e',
      '--agent-face-feature': '#fff',
    },
    bg: '#fff5f5',
  },
];

// Dark backgrounds need white labels; light backgrounds need dark labels.
const isDarkBg = (bg: string) => bg.startsWith('#0') || bg.startsWith('#1');

export const Themes: Story = {
  render: () => (
    <div style={{ ...stageStyles, background: '#fff', alignItems: 'flex-start' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 24,
          width: '100%',
          maxWidth: 1100,
          margin: '0 auto',
        }}
      >
        {THEME_PRESETS.map((t) => (
          <div
            key={t.name}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 12,
              padding: 32,
              borderRadius: 16,
              background: t.bg,
              border: '1px solid #e2e8ea',
              ...t.vars,
            }}
          >
            <AgentFace mood="happy" size={160} />
            <span
              style={{
                fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
                fontSize: 12,
                fontWeight: 600,
                color: isDarkBg(t.bg) ? '#fff' : '#1a2b30',
              }}
            >
              {t.name}
            </span>
            <code
              style={{
                fontSize: 10,
                color: isDarkBg(t.bg) ? '#aaa' : '#5a6b70',
                fontFamily: 'ui-monospace, monospace',
              }}
            >
              {t.vars['--agent-face-gradient-start']} → {t.vars['--agent-face-gradient-end']}
            </code>
          </div>
        ))}
      </div>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'The face palette is theme-driven via CSS custom properties: `--agent-face-gradient-start` and `--agent-face-gradient-end` drive the radial body fill, `--agent-face-feature` styles the eye + mouth, and `--agent-face-bubble-bg` styles the speech bubble. Override any of them on an ancestor element to retheme per-instance. The success-state body uses a fixed green gradient regardless of theme.',
      },
    },
  },
};
