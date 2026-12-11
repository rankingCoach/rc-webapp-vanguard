import { isAmbientScrolling } from '@services/ambient-activity.service';
import { useEffect, useRef } from 'react';
import type { AgentFaceMood } from './AgentFace';
import { ARROW_ANCHOR, mouthPath, PTS, READING_EYE_CYCLE, READING_EYE_RANGE, READING_EYE_STEPS } from './geometry';
import type { EyeTrackingRefs } from './useEyeTracking';
import type { IdleCycleRefs } from './useIdleCycle';
import type { SuccessAnimationRefs } from './useSuccessAnimation';
import type { WaitingWaveRefs } from './useWaitingWave';

interface AnimationLoopDeps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  eyeTrackRef: React.RefObject<SVGGElement | null>;
  mouthCurveRef: React.RefObject<SVGPathElement | null>;
  mouthArrowRef: React.RefObject<SVGPathElement | null>;
  mouthCheckmarkRef: React.RefObject<SVGPathElement | null>;
  moodRef: React.RefObject<AgentFaceMood>;
  readingEyeReadyRef: React.RefObject<boolean>;
  eyeTracking: EyeTrackingRefs;
  waitingWave: WaitingWaveRefs & { driveWave: (t: number, el: SVGPathElement) => void };
  successAnimation: SuccessAnimationRefs & {
    driveSuccess: (t: number, curve: SVGPathElement, check: SVGPathElement) => number;
  };
  idleCycle: IdleCycleRefs;
}

/** Moods whose geometry changes on every frame (mouth wave, stepped reading eye, checkmark draw). */
const MOODS_ANIMATING_EVERY_FRAME: ReadonlySet<AgentFaceMood> = new Set(['waiting', 'reading', 'success']);

/** Consecutive frames without a single DOM write after which the loop stops until the next wake-up. */
const UNCHANGED_FRAMES_BEFORE_STOP = 10;

/** Covers the mouth's CSS `d` transition (.65s) plus margin; the arrowhead reads the live path until then. */
const MOUTH_MORPH_MS = 700;

/** The mouth's CSS `d` transition (AgentFace.module.scss `.stage.morph .mouthCurve`): duration and easing. */
const MOUTH_D_TRANSITION_MS = 650;
const MOUTH_D_EASING: [number, number, number, number] = [0.34, 1.56, 0.64, 1];

/** The eye snaps onto its target once this close (SVG units): the lerp then stops writing and the loop can rest. */
const EYE_SETTLE_DISTANCE = 0.02;

type Tangent = { x: number; y: number; ang: number };

/** CSS `cubic-bezier(x1, y1, x2, y2)` at time fraction `x` (Newton steps on the x curve, then the y curve). */
export const cubicBezierAt = (bezier: [number, number, number, number], x: number): number => {
  const [x1, y1, x2, y2] = bezier;
  const curve = (t: number, p1: number, p2: number) =>
    3 * (1 - t) * (1 - t) * t * p1 + 3 * (1 - t) * t * t * p2 + t * t * t;
  const slope = (t: number, p1: number, p2: number) =>
    3 * (1 - t) * (1 - t) * p1 + 6 * (1 - t) * t * (p2 - p1) + 3 * t * t * (1 - p2);
  let t = x;
  for (let i = 0; i < 8; i++) {
    const d = slope(t, x1, x2);
    if (Math.abs(d) < 1e-6) break;
    t -= (curve(t, x1, x2) - x) / d;
  }
  return curve(Math.min(1, Math.max(0, t)), y1, y2);
};

/** The arrowhead between two mouth-end tangents at eased progress `p` (the CSS `d` transition moves the points linearly). */
export const interpolateTangent = (from: Tangent, to: Tangent, p: number): Tangent => {
  const turn = Math.atan2(Math.sin(to.ang - from.ang), Math.cos(to.ang - from.ang));
  return { x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p, ang: from.ang + turn * p };
};

/**
 * Runs a demand-driven rAF loop. The loop keeps scheduling itself while at least
 * one of the following is true:
 *   - mood is one of: waiting, reading, success (their geometry changes every frame)
 *   - `loopRequestsRef.current > 0` (orchestrator signalled a mid-flight animation
 *     via startLoop() — e.g. the waiting entry delay or reading eye transition)
 *   - one of the last UNCHANGED_FRAMES_BEFORE_STOP frames wrote to the DOM (the eye is
 *     still easing toward its target, or the arrowhead follows a morphing mouth)
 * Otherwise it stops. `scheduleIfNeeded()` restarts it: the orchestrator calls it on a
 * mood change, the idle cycle on an expression step, eye tracking on a new cursor target.
 *
 * Per-frame caching:
 *   - endTangent on mouthCurve is cached for static moods (happy, thinking)
 *     and invalidated when the mood changes.
 *   - In idle, endTangent is read only while a mouth morph is in flight (markMouthMorphStarted).
 *   - The checkmark's getTotalLength() is cached in successAnimation.checkmarkLengthRef
 *     (invalidated by the orchestrator when it resets successEntryRef).
 */
export function useAnimationLoop(deps: AnimationLoopDeps): {
  startLoop: () => void;
  stopLoop: () => void;
  scheduleIfNeeded: () => void;
  /** Mark the static tangent as dirty — orchestrator calls this on every mood change. */
  invalidateStaticTangent: () => void;
  /** Mark the static tangent as settled — orchestrator calls this on transitionend / 700ms fallback. */
  markStaticTangentReady: () => void;
  /** The mouth `d` just changed: read the live path for the arrowhead for MOUTH_MORPH_MS, and restart the loop. */
  markMouthMorphStarted: () => void;
  /**
   * An idle expression step just set the mouth's target `d`: the arrowhead follows the morph from its last tangent to
   * the target's (measured once) along the transition's easing, without a live path read per frame.
   */
  markIdleExpressionMorphStarted: () => void;
} {
  const {
    svgRef,
    eyeTrackRef,
    mouthCurveRef,
    mouthArrowRef,
    mouthCheckmarkRef,
    moodRef,
    readingEyeReadyRef,
    eyeTracking,
    waitingWave,
    successAnimation,
    idleCycle,
  } = deps;

  // Refs shared between the effect (loop body) and the returned callbacks.
  const rafRef = useRef(0);
  const loopRequestsRef = useRef(0);
  const unchangedFramesRef = useRef(0);
  // performance.now() until which the idle arrowhead follows the live mouth path.
  const mouthMorphEndsAtRef = useRef(0);

  // Tangents for the two static moods, precomputed ONCE at setup from the canonical
  // `PTS.happy` / `PTS.thinking` geometry. Used as the SETTLED steady-state value
  // after the CSS d-transition completes — zero runtime layout cost.
  const staticTangentsRef = useRef<{
    happy: { x: number; y: number; ang: number };
    thinking: { x: number; y: number; ang: number };
  } | null>(null);

  // While the d-transition into a static mood is in flight, the loop reads
  // endTangent live so the arrowhead tracks the morphing mouth tip. Once the
  // orchestrator confirms the transition has settled (transitionend or 700ms
  // fallback), it flips this ref so subsequent frames use the precomputed value.
  const staticTangentReadyRef = useRef(false);

  // Last-applied transform strings — skip setAttribute when the value hasn't changed
  // to avoid invalidating layout each frame (which can knock the parent's CSS animation
  // off the compositor in thinking-mode orbit and cause visible frame skipping).
  const lastEyeTrackTransformRef = useRef<string | null>(null);
  const lastArrowTransformRef = useRef<string | null>(null);
  // The tangent the arrowhead was last drawn at, and the idle expression morph it follows (from → to, started at).
  const lastArrowTangentRef = useRef<Tangent | null>(null);
  const idleMorphRef = useRef<{ from: Tangent; to: Tangent; startedAt: number } | null>(null);
  const measureTangentOfDRef = useRef<(d: string) => Tangent | null>(() => null);

  // scheduleIfNeeded is called from startLoop (outside the effect) so it must
  // be a ref-based function that works after mount.
  const scheduleRef = useRef<() => void>(() => {});

  useEffect(() => {
    const svg = svgRef.current;
    const eyeTrack = eyeTrackRef.current;
    if (!svg || !eyeTrack) return;

    const endTangent = (path: SVGPathElement): { x: number; y: number; ang: number } => {
      const L = path.getTotalLength();
      const e = path.getPointAtLength(L);
      const b = path.getPointAtLength(Math.max(0, L - 2));
      return { x: e.x, y: e.y, ang: Math.atan2(e.y - b.y, e.x - b.x) };
    };

    // Measure a tangent for an arbitrary set of mouth points using a temp path.
    // Done at setup only — never per-frame.
    const measureTangentOfD = (d: string) => {
      const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      tmp.setAttribute('d', d);
      svg.appendChild(tmp);
      const result = endTangent(tmp);
      svg.removeChild(tmp);
      return result;
    };
    const measureTangent = (pts: typeof PTS.happy) => measureTangentOfD(mouthPath(pts));
    measureTangentOfDRef.current = measureTangentOfD;

    // Precompute tangents for both static moods + the restAngle calibration.
    const happyTangent = measureTangent(PTS.happy);
    const thinkingTangent = measureTangent(PTS.thinking);
    staticTangentsRef.current = { happy: happyTangent, thinking: thinkingTangent };
    const restAngle = happyTangent.ang;

    const { targetEXRef, targetEYRef, currentEXRef, currentEYRef } = eyeTracking;

    const loop = (ts: number) => {
      const t = (ts || 0) / 1000;
      const m = moodRef.current;
      let wroteToDom = false;

      // The resting face's eye holds still while the page scrolls, as its CSS float and blink do (--ambient-play-state):
      // each write would cost a style recalculation and an SVG layout in a frame the scroll is waiting for. It glides on
      // from where it stopped once the scroll ends. The arrowhead keeps following the mouth, whose CSS morph runs on.
      const isEyeHeld = m === 'idle' && isAmbientScrolling();

      // Helper: setAttribute only when the value changed. Skipping unchanged writes
      // avoids style-invalidation cascades that can knock CSS animations on parent
      // elements (e.g. thinking-mode orbit) off the compositor.
      const setEyeTrackTransform = (value: string) => {
        if (lastEyeTrackTransformRef.current === value) return;
        lastEyeTrackTransformRef.current = value;
        eyeTrack.setAttribute('transform', value);
        wroteToDom = true;
      };

      // Eases the eye 8 % of the way per frame and snaps it on once it is within EYE_SETTLE_DISTANCE, so the writes end
      // and the loop can stop instead of creeping on at sub-pixel steps.
      const easeEyeToward = (x: number, y: number) => {
        currentEXRef.current += (x - currentEXRef.current) * 0.08;
        currentEYRef.current += (y - currentEYRef.current) * 0.08;
        if (Math.abs(x - currentEXRef.current) < EYE_SETTLE_DISTANCE) currentEXRef.current = x;
        if (Math.abs(y - currentEYRef.current) < EYE_SETTLE_DISTANCE) currentEYRef.current = y;
        setEyeTrackTransform(`translate(${currentEXRef.current.toFixed(3)}, ${currentEYRef.current.toFixed(3)})`);
      };

      // ── Eye position ───────────────────────────────────────────────────────
      if (m === 'reading' && readingEyeReadyRef.current) {
        const phase = (t % READING_EYE_CYCLE) / READING_EYE_CYCLE;
        const step = Math.floor(phase * READING_EYE_STEPS);
        const ex = (step / (READING_EYE_STEPS - 1)) * READING_EYE_RANGE;
        currentEXRef.current = ex;
        currentEYRef.current = 0;
        setEyeTrackTransform(`translate(${ex.toFixed(1)}, 0)`);
      } else if (isEyeHeld) {
        // the eye waits for the scroll to end (the loop stays awake for it, below)
      } else if (m === 'idle') {
        const [ix, iy] = idleCycle.idleEyeRef.current;
        // Lerp toward expression offset + cursor offset so the eye tracks both.
        easeEyeToward(ix + targetEXRef.current, iy + targetEYRef.current);
      } else {
        easeEyeToward(targetEXRef.current, targetEYRef.current);
      }
      // (while reading but not yet ready: eyeTrack is CSS-transitioning to (0,0), rAF leaves it alone)

      // ── Mouth wave ─────────────────────────────────────────────────────────
      const mouthCurve = mouthCurveRef.current;
      if (m === 'waiting' && waitingWave.waveReadyRef.current && mouthCurve) {
        waitingWave.driveWave(t, mouthCurve);
      }

      // ── Success entry ──────────────────────────────────────────────────────
      let successDraw = -1;
      const mouthCheck = mouthCheckmarkRef.current;
      if (m === 'success' && successAnimation.successEntryRef.current && mouthCurve && mouthCheck) {
        successDraw = successAnimation.driveSuccess(t, mouthCurve, mouthCheck);
      }

      // ── Arrowhead: pin to mouth's live end point every frame ───────────────
      // In success phase 2 it rides the ascending leg's drawing tip instead.
      const arrow = mouthArrowRef.current;
      let ex: number | undefined;
      let ey = 0;
      let ang = 0;
      if (m === 'success' && successDraw > 0.001 && mouthCheck) {
        // Re-use the cached length already populated by driveSuccess this frame.
        const L = successAnimation.checkmarkLengthRef.current ?? mouthCheck.getTotalLength();
        const drawn = L * successDraw;
        const tip = mouthCheck.getPointAtLength(drawn);
        const back = mouthCheck.getPointAtLength(Math.max(0, drawn - 2));
        ex = tip.x;
        ey = tip.y;
        ang = Math.atan2(tip.y - back.y, tip.x - back.x);
      } else if (mouthCurve) {
        if ((m === 'happy' || m === 'thinking') && staticTangentReadyRef.current && staticTangentsRef.current) {
          // Settled state — use precomputed tangent. Zero runtime layout cost.
          const t = staticTangentsRef.current[m];
          ex = t.x;
          ey = t.y;
          ang = t.ang;
        } else if (m === 'idle' && ts >= mouthMorphEndsAtRef.current && lastArrowTransformRef.current !== null) {
          // Idle mouth between expression steps — the arrowhead already sits on its settled tip.
        } else if (m === 'idle' && idleMorphRef.current) {
          // Idle expression step: follow the morph along the transition's easing, no live path read.
          const { from, to, startedAt } = idleMorphRef.current;
          const progress = Math.min(1, Math.max(0, (ts - startedAt) / MOUTH_D_TRANSITION_MS));
          const tangent = interpolateTangent(from, to, cubicBezierAt(MOUTH_D_EASING, progress));
          ex = tangent.x;
          ey = tangent.y;
          ang = tangent.ang;
        } else {
          // Dynamic mood OR static mood mid-transition — read live so the arrow
          // tracks the morphing mouth tip. The parent .mouthGroup uses
          // `will-change: transform`, so per-frame layout reads don't disrupt
          // the orbit animation in thinking mode.
          const et = endTangent(mouthCurve);
          ex = et.x;
          ey = et.y;
          ang = et.ang;
        }
      }
      if (arrow && ex !== undefined) {
        lastArrowTangentRef.current = { x: ex, y: ey, ang };
        const deg = ((ang - restAngle) * 180) / Math.PI;
        const transform = `translate(${(ex - ARROW_ANCHOR[0]).toFixed(2)} ${(ey - ARROW_ANCHOR[1]).toFixed(2)}) rotate(${deg.toFixed(2)} ${ARROW_ANCHOR[0]} ${ARROW_ANCHOR[1]})`;
        if (lastArrowTransformRef.current !== transform) {
          lastArrowTransformRef.current = transform;
          arrow.setAttribute('transform', transform);
          wroteToDom = true;
        }
      }

      // ── Demand-driven rescheduling ─────────────────────────────────────────
      unchangedFramesRef.current = wroteToDom || isEyeHeld ? 0 : unchangedFramesRef.current + 1;
      const needsLoop =
        loopRequestsRef.current > 0 ||
        MOODS_ANIMATING_EVERY_FRAME.has(moodRef.current) ||
        unchangedFramesRef.current < UNCHANGED_FRAMES_BEFORE_STOP;
      if (needsLoop) {
        rafRef.current = requestAnimationFrame(loop);
      } else {
        rafRef.current = 0;
      }
    };

    // Expose the schedule function so startLoop (defined outside the effect) works. Every wake-up grants the loop a
    // fresh UNCHANGED_FRAMES_BEFORE_STOP window, also when it is already running.
    scheduleRef.current = () => {
      unchangedFramesRef.current = 0;
      if (rafRef.current === 0) {
        rafRef.current = requestAnimationFrame(loop);
      }
    };

    // Kick off immediately if the loop is already needed (e.g. initial mood is dynamic).
    scheduleRef.current();

    return () => {
      if (rafRef.current !== 0) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      scheduleRef.current = () => {};
    };
  }, []);

  const startLoop = () => {
    loopRequestsRef.current += 1;
    scheduleRef.current();
  };

  const stopLoop = () => {
    loopRequestsRef.current = Math.max(0, loopRequestsRef.current - 1);
    // Loop self-stops on next frame when needsLoop becomes false.
  };

  // scheduleIfNeeded: poke the loop without changing the request count.
  const scheduleIfNeeded = () => scheduleRef.current();

  const invalidateStaticTangent = () => {
    staticTangentReadyRef.current = false;
  };

  const markStaticTangentReady = () => {
    staticTangentReadyRef.current = true;
  };

  const markMouthMorphStarted = () => {
    // a mood change: the arrowhead reads the live path (its target `d` may be set after this call)
    idleMorphRef.current = null;
    mouthMorphEndsAtRef.current = performance.now() + MOUTH_MORPH_MS;
    scheduleRef.current();
  };

  const markIdleExpressionMorphStarted = () => {
    const targetD = mouthCurveRef.current?.getAttribute('d');
    const from = lastArrowTangentRef.current;
    const to = targetD ? measureTangentOfDRef.current(targetD) : null;
    idleMorphRef.current = from && to ? { from, to, startedAt: performance.now() } : null;
    mouthMorphEndsAtRef.current = performance.now() + MOUTH_MORPH_MS;
    scheduleRef.current();
  };

  return {
    startLoop,
    stopLoop,
    scheduleIfNeeded,
    invalidateStaticTangent,
    markStaticTangentReady,
    markMouthMorphStarted,
    markIdleExpressionMorphStarted,
  };
}
