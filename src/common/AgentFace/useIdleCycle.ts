import { useEffect, useRef } from 'react';
import type { AgentFaceMood } from './AgentFace';
import type { Pt } from './geometry';
import { IDLE, IDLE_SEQ, IDLE_STEP_MS, mouthPath } from './geometry';

export interface IdleCycleRefs {
  idleEyeRef: React.RefObject<Pt>;
  idleTimerRef: React.RefObject<number | null>;
}

/**
 * Drives the idle "looking around" cycle: eye + mouth step through
 * left → center → right → center with a blink covering each swap.
 *
 * When `reducedMotion` is true the cycle is skipped entirely — the face
 * stays at the center (happy) expression set by the mood-transition effect.
 *
 * Owns `idleEyeRef` (the eye-offset target the rAF loop lerps toward)
 * and `idleTimerRef` (cleared in the mood-transition effect).
 *
 * Every expression step calls `onExpressionChangeRef` — the rAF loop stops while
 * the face is at rest and must follow the new mouth morph and eye target.
 *
 * While the tab is ambient-idle the cycle holds its current expression with no
 * pending timer, and continues from it once the tab is active again.
 */
export function useIdleCycle(
  mood: AgentFaceMood,
  eyeRef: React.RefObject<SVGPathElement | null>,
  mouthCurveRef: React.RefObject<SVGPathElement | null>,
  reducedMotion: boolean,
  isAmbientActive: boolean,
  onExpressionChangeRef: React.RefObject<() => void>,
): IdleCycleRefs {
  const idleEyeRef = useRef<Pt>([0, 0]);
  const idleTimerRef = useRef<number | null>(null);
  // Index into IDLE_SEQ of the next expression; counts only expressions actually shown.
  const stepRef = useRef(0);

  useEffect(() => {
    stepRef.current = 0;
  }, [mood]);

  useEffect(() => {
    if (mood !== 'idle') return;
    if (reducedMotion) return;
    if (!isAmbientActive) return;

    let alive = true;
    const blinkTimers: number[] = [];

    const tick = () => {
      const key = IDLE_SEQ[stepRef.current % IDLE_SEQ.length];
      const e = IDLE[key];
      const eye = eyeRef.current;

      if (eye && alive) {
        // Close the eye
        eye.style.transition = 'transform 0.1s ease-in';
        eye.style.transform = 'scaleY(0.05)';
        // Mid-blink: swap expression while eye is closed, then open
        const t1 = window.setTimeout(() => {
          if (!alive) return;
          mouthCurveRef.current?.setAttribute('d', mouthPath(e.pts));
          idleEyeRef.current = e.eye;
          stepRef.current++;
          onExpressionChangeRef.current();
          eye.style.transition = 'transform 0.15s ease-out';
          eye.style.transform = '';
        }, 100);
        // Restore CSS default transition
        const t2 = window.setTimeout(() => {
          if (!alive) return;
          eye.style.transition = '';
        }, 250);
        blinkTimers.push(t1, t2);
      } else if (alive) {
        mouthCurveRef.current?.setAttribute('d', mouthPath(e.pts));
        idleEyeRef.current = e.eye;
        stepRef.current++;
        onExpressionChangeRef.current();
      }

      idleTimerRef.current = window.setTimeout(tick, IDLE_STEP_MS[key]);
    };

    // The expression on screen dwells first: the last one shown, or center before the first step.
    const shownKey = IDLE_SEQ[(stepRef.current + IDLE_SEQ.length - 1) % IDLE_SEQ.length];
    idleTimerRef.current = window.setTimeout(tick, IDLE_STEP_MS[shownKey]);

    return () => {
      alive = false;
      if (idleTimerRef.current != null) window.clearTimeout(idleTimerRef.current);
      blinkTimers.forEach((id) => window.clearTimeout(id));
      if (eyeRef.current) {
        eyeRef.current.style.transition = '';
        eyeRef.current.style.transform = '';
      }
    };
  }, [mood, reducedMotion, isAmbientActive]);

  return { idleEyeRef, idleTimerRef };
}
