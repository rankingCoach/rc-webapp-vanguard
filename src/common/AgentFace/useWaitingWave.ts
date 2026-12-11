import { useEffect, useRef } from 'react';
import type { AgentFaceWaveTuning } from './AgentFace';
import type { Pt } from './geometry';
import { DEFAULT_WAVE, MOUTH_X, mouthPath } from './geometry';

export interface WaitingWaveRefs {
  waveRef: React.RefObject<AgentFaceWaveTuning>;
  waveReadyRef: React.RefObject<boolean>;
  entryTimerRef: React.RefObject<number | null>;
  /**
   * Phase-lock timestamp for the wave. Captured lazily on the first `driveWave`
   * call so the wave always begins at phase 0 (flat) regardless of absolute
   * wall-clock time. Reset to null when leaving waiting mode so the next entry
   * starts a fresh cycle.
   */
  waveStartTsRef: React.RefObject<number | null>;
}

/**
 * Owns the wave tuning ref (kept in sync with the `wave` prop) and the
 * readiness flag that gates the rAF wave from running mid-entry.
 *
 * `driveWave(t, mouthCurveEl)` is called each rAF frame when mood === "waiting",
 * waveReadyRef is true, and reducedMotion is false.
 */
export function useWaitingWave(
  wave: Partial<AgentFaceWaveTuning> | undefined,
  reducedMotion: boolean,
): WaitingWaveRefs & {
  driveWave: (t: number, mouthCurve: SVGPathElement) => void;
} {
  const waveRef = useRef<AgentFaceWaveTuning>({ ...DEFAULT_WAVE, ...wave });
  const waveReadyRef = useRef(false);
  const entryTimerRef = useRef<number | null>(null);
  const waveStartTsRef = useRef<number | null>(null);

  useEffect(() => {
    waveRef.current = { ...DEFAULT_WAVE, ...wave };
  }, [wave]);

  const driveWave = (t: number, mouthCurve: SVGPathElement) => {
    if (reducedMotion) return;
    // Phase-lock to the first frame: capture t on first call so the wave starts
    // at phase 0 (flat line) instead of jumping to a mid-cycle position dictated
    // by absolute wall-clock time.
    if (waveStartTsRef.current === null) waveStartTsRef.current = t;
    const localT = t - waveStartTsRef.current;
    // Intentional per-frame setAttribute: the sine wave requires continuous
    // geometry updates — there is no CSS-animatable equivalent at this fidelity.
    // Next escalation if this becomes a bottleneck: 30fps throttle or SMIL.
    const W = waveRef.current;
    const pts: Pt[] = MOUTH_X.map((x, i) => [
      x,
      W.midY - W.amp * Math.sin((2 * Math.PI * localT) / W.period - i * W.lag),
    ]);
    mouthCurve.setAttribute('d', mouthPath(pts));
  };

  return { waveRef, waveReadyRef, entryTimerRef, waveStartTsRef, driveWave };
}
