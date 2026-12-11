import type { CSSProperties } from 'react';
import React from 'react';
import { AgentFace } from '../AgentFace';
import { Story, stageStyles } from './_AgentFace.default';

export default {};

type ThemeVars = CSSProperties & {
  '--ado-face-gradient-start'?: string;
  '--ado-face-gradient-end'?: string;
  '--ado-face-feature'?: string;
};

const THEME_PRESETS: Array<{
  name: string;
  vars: ThemeVars;
  bg: string;
}> = [
  {
    name: 'Ado (default)',
    vars: {
      '--ado-face-gradient-start': '#00495d',
      '--ado-face-gradient-end': '#12ffff',
      '--ado-face-feature': '#ffffff',
    },
    bg: '#f4f6f7',
  },
  {
    name: 'Sunset',
    vars: {
      '--ado-face-gradient-start': '#3b0a45',
      '--ado-face-gradient-end': '#ff7e5f',
      '--ado-face-feature': '#fff5e6',
    },
    bg: '#1a0e29',
  },
  {
    name: 'Forest',
    vars: {
      '--ado-face-gradient-start': '#103018',
      '--ado-face-gradient-end': '#56e07d',
      '--ado-face-feature': '#ffffff',
    },
    bg: '#f0fff5',
  },
  {
    name: 'Royal',
    vars: {
      '--ado-face-gradient-start': '#1a0a55',
      '--ado-face-gradient-end': '#a17bff',
      '--ado-face-feature': '#fff',
    },
    bg: '#0f0a26',
  },
  {
    name: 'Mono',
    vars: {
      '--ado-face-gradient-start': '#1a1a1a',
      '--ado-face-gradient-end': '#888',
      '--ado-face-feature': '#fff',
    },
    bg: '#fafafa',
  },
  {
    name: 'Cherry',
    vars: {
      '--ado-face-gradient-start': '#52001a',
      '--ado-face-gradient-end': '#ff5a6e',
      '--ado-face-feature': '#fff',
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
              {t.vars['--ado-face-gradient-start']} → {t.vars['--ado-face-gradient-end']}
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
          'The face palette is theme-driven via CSS custom properties: `--ado-face-gradient-start` and `--ado-face-gradient-end` drive the radial body fill, `--ado-face-feature` styles the eye + mouth, and `--ado-face-bubble-bg` styles the speech bubble. Override any of them on an ancestor element to retheme per-instance. The success-state body uses a fixed green gradient regardless of theme.',
      },
    },
  },
};
