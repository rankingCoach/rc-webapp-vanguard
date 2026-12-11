import { AgentShaderBackground } from '../AgentShaderBackground';
import { P_DARK_END, P_DARK_START, P_LIGHT_END, P_LIGHT_START } from '../agentShader';
import { useShaderScrollMorph } from '../useShaderScrollMorph';

interface ScrollMorphDemoProps {
  theme: 'light' | 'dark';
}

/**
 * Demo wrapper that mirrors the prototype's ConversationShaderBackground:
 * a scrollable column over a solid bg; the shader is pinned at the top,
 * never scrolls, and morphs START → END as the user scrolls — also growing
 * in height from 40% → 90% of the column.
 *
 * All scroll → progress mapping lives in `useShaderScrollMorph`; this file
 * just lays out the demo content and attaches the hook's `scrollRef` to the
 * scrollable container.
 */
export function ScrollMorphDemo({ theme }: ScrollMorphDemoProps) {
  const start = theme === 'dark' ? P_DARK_START : P_LIGHT_START;
  const end = theme === 'dark' ? P_DARK_END : P_LIGHT_END;
  const { scrollRef, resolveParams, resolveHeightPx } = useShaderScrollMorph<HTMLDivElement>({ start, end });

  const bg = theme === 'dark' ? '#141414' : '#f5f9ff';
  const fg = theme === 'dark' ? '#e8e8ea' : '#1a1d24';
  const muted = theme === 'dark' ? '#9aa0aa' : '#5b6371';

  return (
    <div
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        background: bg,
        color: fg,
      }}
    >
      <AgentShaderBackground
        params={start}
        resolveParams={resolveParams}
        resolveHeightPx={resolveHeightPx}
        fade
        fadeBgRgb={theme === 'dark' ? [20, 20, 20] : [245, 249, 255]}
      />

      <div
        ref={scrollRef}
        style={{ position: 'relative', zIndex: 1, width: '100%', height: '100%', overflowY: 'auto' }}
      >
        <div
          style={{
            maxWidth: 720,
            margin: '0 auto',
            padding: '48px 24px 240px',
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
          }}
        >
          <h1 style={{ fontSize: 32, fontWeight: 600, margin: '120px 0 8px', color: fg }}>
            Scroll to morph the background
          </h1>
          <p style={{ fontSize: 15, color: muted, lineHeight: 1.6, margin: 0 }}>
            The shader is pinned to the top of this column and does not scroll. As you scroll the content below, the
            canvas grows in height (40% → 90% of the visible column) and its parameters lerp from <code>START</code> to{' '}
            <code>END</code> over roughly half a screen-height of scrolling.
          </p>

          {Array.from({ length: 14 }, (_, i) => (
            <div
              key={i}
              style={{
                padding: '20px 24px',
                borderRadius: 16,
                background: theme === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.65)',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                border: `1px solid ${theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}`,
                boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600, color: muted, marginBottom: 8 }}>
                {i % 2 === 0 ? 'You' : 'ado.ai'} · message {i + 1}
              </div>
              <div style={{ fontSize: 14, lineHeight: 1.6, color: fg }}>
                {i % 3 === 0
                  ? "How are my SEO rankings trending this month compared to last quarter? I'd like a breakdown by keyword cluster and a sense of which competitors are gaining ground."
                  : i % 3 === 1
                    ? "Looking at your top‑5 keywords, you're up an average of 4.2 positions month‑over‑month. Two competitors moved into the long‑tail you haven't claimed yet — I can spin up a brief on what they're ranking for, if useful."
                    : 'Add a follow‑up: pull the click‑through rates for those gained positions, and flag any keyword where impressions grew but CTR dropped — those are the easy wins for the next sprint.'}
              </div>
            </div>
          ))}

          <p style={{ fontSize: 13, color: muted, textAlign: 'center', marginTop: 24 }}>
            ↑ Scroll back up to morph the background back to its <code>START</code> state.
          </p>
        </div>
      </div>
    </div>
  );
}
