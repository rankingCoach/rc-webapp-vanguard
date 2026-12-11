import { useCallback, useRef, useState } from 'react';
import { AgentShaderBackground } from '../AgentShaderBackground';
import { lerpParams, P_DARK_END, P_DARK_START, P_LIGHT_END, P_LIGHT_START, ShaderParams } from '../agentShader';
import { Story } from './AgentShaderBackground.default';

export default {};

// ── Local UI helpers (admin tuning panel) ───────────────────────────────────

const TEXT = '#3a3f4b';
const MUTED = '#6b7280';
const BORDER = 'rgba(0,0,0,0.08)';

function SectionHeading({ children }: { children: string }) {
  return (
    <div
      style={{
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: MUTED,
        padding: '16px 0 8px',
        borderTop: `1px solid ${BORDER}`,
        marginTop: 8,
      }}
    >
      {children}
    </div>
  );
}

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  decimals?: number;
}

function SliderRow({ label, value, min, max, step, onChange, decimals = 2 }: SliderRowProps) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
      <span style={{ flex: '0 0 130px', fontSize: 12, color: TEXT, lineHeight: 1.3 }}>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ flex: 1, accentColor: '#6366f1' }}
      />
      <span style={{ flex: '0 0 52px', fontSize: 11, fontFamily: 'monospace', color: TEXT, textAlign: 'right' }}>
        {value.toFixed(decimals)}
      </span>
    </div>
  );
}

function ColorRow({ label, rgb, onChange }: { label: string; rgb: number[]; onChange: (rgb: number[]) => void }) {
  const hexStr =
    '#' +
    rgb
      .map((v) =>
        Math.round(Math.min(255, Math.max(0, v)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');
  const fromHex = (h: string): number[] => {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
      <span style={{ flex: '0 0 130px', fontSize: 12, color: TEXT }}>{label}</span>
      <input
        type="color"
        value={hexStr}
        onChange={(e) => onChange(fromHex(e.target.value))}
        style={{ width: 36, height: 28, border: `1px solid ${BORDER}`, borderRadius: 5, cursor: 'pointer', padding: 2 }}
      />
      <span style={{ fontSize: 11, fontFamily: 'monospace', color: MUTED }}>{hexStr}</span>
    </div>
  );
}

function SelectRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: number;
  options: string[];
  onChange: (v: number) => void;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
      <span style={{ flex: '0 0 130px', fontSize: 12, color: TEXT }}>{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value, 10))}
        style={{
          flex: 1,
          padding: '4px 6px',
          borderRadius: 5,
          border: `1px solid ${BORDER}`,
          fontSize: 12,
          color: TEXT,
          background: '#fff',
          cursor: 'pointer',
        }}
      >
        {options.map((o, i) => (
          <option key={o} value={i}>
            {o}
          </option>
        ))}
      </select>
    </div>
  );
}

function ToggleRow({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
      <span style={{ fontSize: 12, fontWeight: 600, color: TEXT }}>{label}</span>
      <button
        onClick={() => onChange(!on)}
        style={{
          width: 40,
          height: 22,
          borderRadius: 11,
          border: 'none',
          cursor: 'pointer',
          background: on ? 'linear-gradient(120deg,#7c3aed,#6366f1)' : 'rgba(0,0,0,0.18)',
          position: 'relative',
          transition: 'background 0.15s',
          flexShrink: 0,
        }}
        aria-pressed={on}
      >
        <span
          style={{
            position: 'absolute',
            top: 2,
            left: on ? 20 : 2,
            width: 18,
            height: 18,
            borderRadius: '50%',
            background: '#fff',
            transition: 'left 0.15s',
            boxShadow: '0 1px 2px rgba(0,0,0,0.25)',
          }}
        />
      </button>
    </div>
  );
}

// Per-theme defaults that match the conversation-bg tokens.
const CONV_BG: Record<'light' | 'dark', number[]> = {
  light: [245, 249, 255],
  dark: [20, 20, 20],
};

function seedPreset(p: ShaderParams, theme: 'light' | 'dark'): ShaderParams {
  return { ...p, bg: [...CONV_BG[theme]], rasterBg: [...CONV_BG[theme]] };
}

/**
 * Live tuner — same layout and parameter surface as the prototype's
 * Conversation BG admin tab. Drag any control and the canvas updates live
 * (params are read each frame from a ref, no React re-render).
 */
function LiveTuner() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [phase, setPhase] = useState<'start' | 'end'>('start');
  const [lightStart, setLightStart] = useState<ShaderParams>(() => seedPreset(P_LIGHT_START, 'light'));
  const [lightEnd, setLightEnd] = useState<ShaderParams>(() => seedPreset(P_LIGHT_END, 'light'));
  const [darkStart, setDarkStart] = useState<ShaderParams>(() => seedPreset(P_DARK_START, 'dark'));
  const [darkEnd, setDarkEnd] = useState<ShaderParams>(() => seedPreset(P_DARK_END, 'dark'));
  const [progress, setProgress] = useState(0);
  const [fade, setFade] = useState(true);

  const start = theme === 'dark' ? darkStart : lightStart;
  const end = theme === 'dark' ? darkEnd : lightEnd;
  const active = phase === 'end' ? end : start;
  const setActive =
    theme === 'dark' ? (phase === 'end' ? setDarkEnd : setDarkStart) : phase === 'end' ? setLightEnd : setLightStart;

  const sRef = useRef(start);
  sRef.current = start;
  const eRef = useRef(end);
  eRef.current = end;
  const pRef = useRef(progress);
  pRef.current = progress;

  const set = useCallback(
    <K extends keyof ShaderParams>(key: K, value: ShaderParams[K]) => {
      setActive((p) => ({ ...p, [key]: value }));
    },
    [setActive],
  );

  const selectPhase = useCallback((p: 'start' | 'end') => {
    setPhase(p);
    setProgress(p === 'end' ? 1 : 0);
  }, []);

  const resetConfig = useCallback(() => {
    setLightStart(seedPreset(P_LIGHT_START, 'light'));
    setLightEnd(seedPreset(P_LIGHT_END, 'light'));
    setDarkStart(seedPreset(P_DARK_START, 'dark'));
    setDarkEnd(seedPreset(P_DARK_END, 'dark'));
  }, []);

  const blobControls = (n: 1 | 2 | 3) => {
    const k = (s: string) => `b${n}_${s}` as keyof ShaderParams;
    return (
      <>
        <ColorRow
          label="Color"
          rgb={active[`col${n}` as keyof ShaderParams] as number[]}
          onChange={(v) => set(`col${n}` as keyof ShaderParams, v as never)}
        />
        <SliderRow
          label="Opacity"
          value={active[`op${n}` as keyof ShaderParams] as number}
          min={0}
          max={1}
          step={0.01}
          onChange={(v) => set(`op${n}` as keyof ShaderParams, v as never)}
        />
        <SliderRow
          label="Radius"
          value={active[k('radius')] as number}
          min={0.01}
          max={2}
          step={0.01}
          onChange={(v) => set(k('radius'), v as never)}
        />
        <SliderRow
          label="Freq X"
          value={active[k('fx')] as number}
          min={0}
          max={2}
          step={0.01}
          onChange={(v) => set(k('fx'), v as never)}
        />
        <SliderRow
          label="Freq Y"
          value={active[k('fy')] as number}
          min={0}
          max={2}
          step={0.01}
          onChange={(v) => set(k('fy'), v as never)}
        />
        <SliderRow
          label="Orbit X"
          value={active[k('ox')] as number}
          min={0}
          max={0.8}
          step={0.01}
          onChange={(v) => set(k('ox'), v as never)}
        />
        <SliderRow
          label="Orbit Y"
          value={active[k('oy')] as number}
          min={0}
          max={0.8}
          step={0.01}
          onChange={(v) => set(k('oy'), v as never)}
        />
      </>
    );
  };

  const segBtn = (val: 'light' | 'dark', labelTxt: string) => (
    <button
      onClick={() => setTheme(val)}
      style={{
        padding: '5px 14px',
        border: 'none',
        cursor: 'pointer',
        fontSize: 12,
        fontWeight: 600,
        background: theme === val ? 'linear-gradient(120deg,#7c3aed,#6366f1)' : 'transparent',
        color: theme === val ? '#fff' : MUTED,
        borderRadius: 6,
      }}
    >
      {labelTxt}
    </button>
  );

  const phaseBtn = (val: 'start' | 'end', labelTxt: string) => (
    <button
      onClick={() => selectPhase(val)}
      style={{
        padding: '5px 14px',
        border: 'none',
        cursor: 'pointer',
        fontSize: 12,
        fontWeight: 600,
        background: phase === val ? 'linear-gradient(120deg,#7c3aed,#6366f1)' : 'transparent',
        color: phase === val ? '#fff' : MUTED,
        borderRadius: 6,
      }}
    >
      {labelTxt}
    </button>
  );

  const bgHex = '#' + active.bg.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

  return (
    <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start', flexWrap: 'wrap', padding: 16 }}>
      {/* ── LEFT: Preview ── */}
      <div style={{ flex: '2 1 560px', minWidth: 480 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 12,
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontWeight: 600, fontSize: 13, color: TEXT }}>Live Preview</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <div style={{ display: 'flex', gap: 2, padding: 2, borderRadius: 8, background: 'rgba(0,0,0,0.05)' }}>
              {phaseBtn('start', 'Start')}
              {phaseBtn('end', 'End')}
            </div>
            <div style={{ display: 'flex', gap: 2, padding: 2, borderRadius: 8, background: 'rgba(0,0,0,0.05)' }}>
              {segBtn('light', 'Light')}
              {segBtn('dark', 'Dark')}
            </div>
          </div>
        </div>

        <div
          style={{
            position: 'relative',
            height: '70vh',
            borderRadius: 12,
            border: `1px solid ${BORDER}`,
            overflow: 'hidden',
            background: bgHex,
          }}
        >
          <AgentShaderBackground
            params={start}
            resolveParams={() => lerpParams(sRef.current, eRef.current, pRef.current)}
            fade={fade}
            heightVh={fade ? 70 : undefined}
            fadeBgRgb={active.bg}
            style={fade ? undefined : { inset: 0 }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
          <span style={{ fontSize: 11, color: MUTED, flex: '0 0 auto' }}>Scroll&nbsp;progress</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={progress}
            onChange={(e) => setProgress(parseFloat(e.target.value))}
            style={{ flex: 1, accentColor: '#6366f1' }}
          />
          <span style={{ fontSize: 11, fontFamily: 'monospace', color: TEXT, flex: '0 0 36px', textAlign: 'right' }}>
            {progress.toFixed(2)}
          </span>
        </div>

        <div style={{ marginTop: 10 }}>
          <ToggleRow label="Fade overlay" on={fade} onChange={setFade} />
        </div>

        <p style={{ marginTop: 10, fontSize: 11, color: MUTED, lineHeight: 1.5 }}>
          Editing the{' '}
          <strong>
            {theme} · {phase}
          </strong>{' '}
          preset. Drag <em>Scroll progress</em> to preview the start → end morph (driven by <code>lerpParams</code>).
          Toggle <em>Fade overlay</em> to switch between production background mode (<code>fade</code>) and raw fill
          mode.
        </p>
      </div>

      {/* ── RIGHT: Controls ── */}
      <div style={{ flex: '1 1 340px', minWidth: 320, maxHeight: '85vh', overflowY: 'auto', paddingRight: 8 }}>
        <div style={{ fontWeight: 600, fontSize: 13, color: TEXT, marginBottom: 4 }}>
          Parameters — {theme} · {phase}
        </div>

        <SectionHeading>Background &amp; Blend</SectionHeading>
        <ColorRow label="Background" rgb={active.bg} onChange={(v) => set('bg', v)} />
        <SelectRow
          label="Blend"
          value={active.blend}
          options={['Screen', 'Multiply', 'Overlay']}
          onChange={(v) => set('blend', v)}
        />
        <SliderRow
          label="Speed"
          value={active.speed}
          min={0}
          max={10}
          step={0.1}
          decimals={1}
          onChange={(v) => set('speed', v)}
        />
        <SliderRow label="Blur" value={active.blur} min={0} max={4} step={0.05} onChange={(v) => set('blur', v)} />
        <SliderRow
          label="Distortion"
          value={active.distort}
          min={0}
          max={12}
          step={0.1}
          decimals={1}
          onChange={(v) => set('distort', v)}
        />
        <SliderRow label="Noise" value={active.noise} min={0} max={1} step={0.01} onChange={(v) => set('noise', v)} />
        <SliderRow label="Center X" value={active.bx} min={0} max={1} step={0.01} onChange={(v) => set('bx', v)} />
        <SliderRow label="Center Y" value={active.by} min={0} max={1} step={0.01} onChange={(v) => set('by', v)} />

        <SectionHeading>Displacement</SectionHeading>
        <SelectRow
          label="Mode"
          value={active.useDisplace}
          options={['Procedural', 'Map', 'Both']}
          onChange={(v) => set('useDisplace', v)}
        />
        <SliderRow
          label="Map Scale"
          value={active.displaceScale}
          min={0}
          max={2}
          step={0.01}
          onChange={(v) => set('displaceScale', v)}
        />

        <SectionHeading>Blob 1</SectionHeading>
        {blobControls(1)}

        <SectionHeading>Blob 2</SectionHeading>
        <ToggleRow label="Enabled" on={active.active2} onChange={(v) => set('active2', v)} />
        {active.active2 && blobControls(2)}

        <SectionHeading>Blob 3</SectionHeading>
        <ToggleRow label="Enabled" on={active.active3} onChange={(v) => set('active3', v)} />
        {active.active3 && blobControls(3)}

        <SectionHeading>Raster / Halftone</SectionHeading>
        <ToggleRow label="Enabled" on={active.raster} onChange={(v) => set('raster', v)} />
        {active.raster && (
          <>
            <ColorRow label="BG Color" rgb={active.rasterBg} onChange={(v) => set('rasterBg', v)} />
            <SliderRow
              label="Opacity"
              value={active.rasterOpacity}
              min={0}
              max={1}
              step={0.01}
              onChange={(v) => set('rasterOpacity', v)}
            />
            <SliderRow
              label="Grid"
              value={active.grid}
              min={6}
              max={80}
              step={1}
              decimals={0}
              onChange={(v) => set('grid', v)}
            />
            <SliderRow label="Gap" value={active.gap} min={0} max={0.9} step={0.01} onChange={(v) => set('gap', v)} />
            <SliderRow
              label="Sym Min"
              value={active.symMin}
              min={0}
              max={1.5}
              step={0.01}
              onChange={(v) => set('symMin', v)}
            />
            <SliderRow
              label="Sym Max"
              value={active.symMax}
              min={0.1}
              max={2.5}
              step={0.01}
              onChange={(v) => set('symMax', v)}
            />
            <SliderRow
              label="Gamma"
              value={active.gamma}
              min={0.2}
              max={4}
              step={0.05}
              onChange={(v) => set('gamma', v)}
            />
            <SliderRow
              label="Rot Amt"
              value={active.rotAmt}
              min={0}
              max={3}
              step={0.05}
              onChange={(v) => set('rotAmt', v)}
            />
          </>
        )}

        <div style={{ display: 'flex', gap: 8, marginTop: 20, paddingTop: 16, borderTop: `1px solid ${BORDER}` }}>
          <button
            onClick={resetConfig}
            style={{
              padding: '7px 14px',
              borderRadius: 8,
              border: `1px solid ${BORDER}`,
              background: '#fff',
              color: TEXT,
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
            }}
          >
            Reset to defaults
          </button>
        </div>
      </div>
    </div>
  );
}

export const Tuner: Story = {
  render: () => <LiveTuner />,
  parameters: {
    docs: {
      description: {
        story:
          "Live admin-style tuner mirroring the prototype's *Conversation BG* tab. Pick a theme (Light/Dark) and phase (Start/End), drag any control on the right, and the canvas updates immediately. The *Scroll progress* slider lerps live between the two phases via `lerpParams`.",
      },
    },
  },
};
