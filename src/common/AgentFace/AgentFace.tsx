import styles from './AgentFace.module.scss';
import { useAmbientActive } from '@custom-hooks/use-ambient-active';
import classNames from 'classnames';
import type { CSSProperties } from 'react';
import React, { useEffect, useId, useRef, useState } from 'react';
import { AgentFaceSvg } from './AgentFaceSvg';
import type { Pt } from './geometry';
import { IDLE, MOUTH_X, mouthPath, parseMouthPts, READING_MOUTH_PTS } from './geometry';
import { useAnimationLoop } from './useAnimationLoop';
import { useDebugDrag } from './useDebugDrag';
import { useEyeTracking } from './useEyeTracking';
import { useIdleCycle } from './useIdleCycle';
import { useReducedMotion } from './useReducedMotion';
import { useSuccessAnimation } from './useSuccessAnimation';
import { useVoiceBars } from './useVoiceBars';
import { useWaitingWave } from './useWaitingWave';

/** `voice`: Ado is speaking on a call — his face becomes four sound-meter bars. */
export type AgentFaceMood = 'happy' | 'thinking' | 'waiting' | 'reading' | 'idle' | 'success' | 'voice';

export interface AgentFaceWaveTuning {
  /** Resting centre-line of the wave (SVG units). */
  midY: number;
  /** Amplitude. */
  amp: number;
  /** Seconds per cycle. */
  period: number;
  /** Phase delay between adjacent points (radians). */
  lag: number;
}

export interface AgentFaceProps {
  /** Controlled mood. Drive it from app state (api call -> 'thinking', input focus -> 'waiting', ...). */
  mood?: AgentFaceMood;
  /** Square size of the face. number -> px; any CSS length string also works. */
  size?: number | string;
  /** Idle blink animation. */
  blink?: boolean;
  /** Idle floating "bob". */
  float?: boolean;
  /** Eye follows the cursor (anywhere on the page). */
  eyeTracking?: boolean;
  /** Optional overrides for the "waiting" traveling wave. */
  wave?: Partial<AgentFaceWaveTuning>;
  /** Show the draggable mouth points + coordinate readout (authoring aid). */
  debug?: boolean;
  /** Text shown in the speech bubble. Non-empty text auto-enables the bubble. */
  bubbleText?: string;
  /**
   * `above` (default): just above Ado, reaching left, for a face in a corner. `aboveRight`: the same, mirrored, for a
   * face without room on its left. `left`: level with him, for a face mid-page.
   */
  bubblePlacement?: 'above' | 'aboveRight' | 'left';
  /** Caps the bubble below its usual 280px, so it stays on a narrow screen. */
  bubbleMaxWidth?: number;
  /** Explicit show/hide override. When omitted, visibility derives from `bubbleText`. */
  bubbleOpen?: boolean;
  /**
   * Make the speech bubble accept pointer events (default: decorative, none).
   * Clicks then bubble up the DOM to an ancestor handler — used by the FAB so the
   * proactive teaser is clickable even though it overflows the button's hit-box.
   */
  bubbleInteractive?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * Animated SVG arrow-face for the Ado AI assistant.
 *
 * The face is a controlled component — `mood` is the only driver of expression.
 * Mood transitions are mostly CSS (`transition: d`) for crisp shape morphs, with a
 * demand-driven rAF loop layered on top for cursor-follow eye tracking, the waiting
 * sine wave on the mouth, and the success-checkmark draw.
 *
 * State machine: idle ↔ happy ↔ thinking ↔ waiting ↔ reading ↔ success ↔ voice
 * Each entry-transition is gated so the rAF loop never overwrites a morph in flight.
 */
export const AgentFace = (props: AgentFaceProps) => {
  const {
    mood = 'happy',
    size = 340,
    blink = true,
    float = true,
    eyeTracking = true,
    wave,
    debug = false,
    bubbleText,
    bubblePlacement = 'above',
    bubbleMaxWidth,
    bubbleOpen,
    bubbleInteractive = false,
    className,
    style,
  } = props;

  const reducedMotion = useReducedMotion();
  const isAmbientActive = useAmbientActive();

  // Drives the .blink class: set to true 500ms after a mood settles (when blink is enabled).
  const [showBlink, setShowBlink] = useState(false);

  // ── DOM refs ───────────────────────────────────────────────────────────────
  const wrapperRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const eyeRef = useRef<SVGPathElement>(null);
  const eyeTrackRef = useRef<SVGGElement>(null);
  const mouthCurveRef = useRef<SVGPathElement>(null);
  const mouthArrowRef = useRef<SVGPathElement>(null);
  const mouthCheckmarkRef = useRef<SVGPathElement>(null);

  // ── Ref the rAF loop reads so mood changes are visible immediately ─────────
  const moodRef = useRef<AgentFaceMood>(mood);

  // ── Entry-transition flags — gating the rAF from overwriting a CSS transition
  const readingEyeReadyRef = useRef(false);

  // ── Animation hooks ────────────────────────────────────────────────────────
  // The rAF loop stops while the face is at rest; the idle cycle restarts it on every expression step, eye tracking on
  // every new cursor target. Refs, because the loop hook is created after both — they are assigned right below
  // `useAnimationLoop`.
  const wakeLoopOnIdleExpressionChangeRef = useRef<() => void>(() => {});
  const wakeLoopOnEyeTargetChangeRef = useRef<() => void>(() => {});
  const waitingWave = useWaitingWave(wave, reducedMotion);
  const successAnimation = useSuccessAnimation(reducedMotion);
  const idleCycle = useIdleCycle(
    mood,
    eyeRef,
    mouthCurveRef,
    reducedMotion,
    isAmbientActive,
    wakeLoopOnIdleExpressionChangeRef,
  );
  const debugDrag = useDebugDrag(debug, svgRef, mouthCurveRef, moodRef);
  const eyeTrackingHook = useEyeTracking(svgRef, eyeTracking, wakeLoopOnEyeTargetChangeRef);
  const voiceBarRefs = useVoiceBars(mood, reducedMotion);

  const {
    startLoop,
    stopLoop,
    scheduleIfNeeded,
    invalidateStaticTangent,
    markStaticTangentReady,
    markMouthMorphStarted,
    markIdleExpressionMorphStarted,
  } = useAnimationLoop({
    svgRef,
    eyeTrackRef,
    mouthCurveRef,
    mouthArrowRef,
    mouthCheckmarkRef,
    moodRef,
    readingEyeReadyRef,
    eyeTracking: eyeTrackingHook,
    waitingWave,
    successAnimation,
    idleCycle,
  });

  wakeLoopOnIdleExpressionChangeRef.current = markIdleExpressionMorphStarted;
  wakeLoopOnEyeTargetChangeRef.current = scheduleIfNeeded;

  // ── Mood transition ────────────────────────────────────────────────────────
  // Tracks whether a startLoop() call from a mood entry is still unbalanced
  // (i.e. the 650ms entry timer was cancelled before its stopLoop() fired).
  const entryLoopPendingRef = useRef(false);
  // Cleanup for an in-flight static-mood (happy/thinking) settle. Called on the
  // next mood change so the transitionend listener + fallback timer don't leak.
  const staticSettleCleanupRef = useRef<(() => void) | null>(null);
  const blinkTimer = useRef<number | null>(null);
  useEffect(() => {
    const eye = eyeRef.current;
    if (!eye) return;

    // Universal reset (runs on EVERY mood change)
    // 1. Sync moodRef so the rAF loop sees the new mood immediately
    //    (fixes "rAF overwrites the outgoing CSS transition" bug), and wake the loop (it stops while at rest) —
    //    the arrowhead follows the live mouth path while the new mood's morph runs.
    moodRef.current = mood;
    markMouthMorphStarted();
    // 2. Cancel any pending entry-transition timer and disarm the ready flags
    //    so neither the wave nor the reading eye sweep can fire mid-transition.
    if (waitingWave.entryTimerRef.current != null) window.clearTimeout(waitingWave.entryTimerRef.current);
    // If we cancelled the timer before its stopLoop() fired, balance it now.
    if (entryLoopPendingRef.current) {
      stopLoop();
      entryLoopPendingRef.current = false;
    }
    // Tear down any in-flight static-mood settle from a previous mood entry.
    if (staticSettleCleanupRef.current) {
      staticSettleCleanupRef.current();
      staticSettleCleanupRef.current = null;
    }
    // The arrowhead's static-mood tangent must be recomputed live until the new
    // mood's CSS d-transition settles — otherwise the arrow would jump straight
    // to its final position while the mouth is still morphing visibly.
    invalidateStaticTangent();
    waitingWave.waveReadyRef.current = false;
    waitingWave.waveStartTsRef.current = null;
    readingEyeReadyRef.current = false;
    // Invalidate the cached checkmark length so the new entry re-measures.
    successAnimation.checkmarkLengthRef.current = null;
    successAnimation.successEntryRef.current = null;
    // 3. Clear any inline transition overrides left by the previous entry morph.
    //    (The arrowhead has no CSS/inline transition — it's pinned per-frame by the rAF loop.)
    if (mouthCurveRef.current) mouthCurveRef.current.style.transition = '';
    if (eyeTrackRef.current) eyeTrackRef.current.style.removeProperty('transition');

    if (blinkTimer.current != null) window.clearTimeout(blinkTimer.current);
    setShowBlink(false);
    eye.style.transition =
      mood === 'thinking'
        ? 'transform .65s cubic-bezier(.34,1.7,.45,1) .05s'
        : 'transform .65s cubic-bezier(.34,1.56,.64,1)';

    if (blink && mood !== 'thinking' && mood !== 'idle' && mood !== 'voice') {
      blinkTimer.current = window.setTimeout(() => setShowBlink(true), 500);
    }

    if (mood === 'waiting') {
      // Entry morph: override CSS `transition:none` with an inline style, morph
      // the mouth to the flat wave rest line, then arm the rAF wave after .65 s.
      // (The arrowhead follows the mouth end automatically — driven per-frame below.)
      const flatPts: Pt[] = MOUTH_X.map((x) => [x, waitingWave.waveRef.current.midY] as Pt);
      if (mouthCurveRef.current) {
        mouthCurveRef.current.style.transition = 'd .65s cubic-bezier(.34,1.56,.64,1)';
        mouthCurveRef.current.setAttribute('d', mouthPath(flatPts));
      }
      // Keep the loop alive during the 650ms entry delay.
      startLoop();
      entryLoopPendingRef.current = true;
      waitingWave.entryTimerRef.current = window.setTimeout(() => {
        if (mouthCurveRef.current) mouthCurveRef.current.style.transition = '';
        waitingWave.waveReadyRef.current = true;
        entryLoopPendingRef.current = false;
        stopLoop();
      }, 650);
    } else if (mood === 'reading') {
      // Mouth: flat reading line (CSS d-transition handles the morph; arrowhead follows per-frame)
      mouthCurveRef.current?.setAttribute('d', mouthPath(READING_MOUTH_PTS));
      // Eye entry: ease to start position (x=0) before starting the stepped sweep
      if (eyeTrackRef.current) {
        eyeTrackRef.current.style.setProperty('transition', 'transform .65s cubic-bezier(.34,1.56,.64,1)');
        eyeTrackRef.current.setAttribute('transform', 'translate(0, 0)');
      }
      // Keep the loop alive during the 650ms eye-entry transition.
      startLoop();
      entryLoopPendingRef.current = true;
      waitingWave.entryTimerRef.current = window.setTimeout(() => {
        if (eyeTrackRef.current) eyeTrackRef.current.style.removeProperty('transition');
        readingEyeReadyRef.current = true;
        entryLoopPendingRef.current = false;
        stopLoop();
      }, 650);
    } else if (mood === 'idle') {
      // Start at the center (happy) expression; the idle-cycle effect drives the rest.
      mouthCurveRef.current?.setAttribute('d', mouthPath(IDLE.center.pts));
      idleCycle.idleEyeRef.current = IDLE.center.eye;
    } else if (mood === 'voice') {
      // The bars are drawn by `useVoiceBars`; the mouth only fades (CSS) and keeps its shape for the way back.
    } else if (mood === 'success') {
      // Drive the whole entry (descending-leg morph + ascending-leg draw) via rAF, not CSS,
      // so getPointAtLength always reads freshly-written geometry and the arrowhead can ride
      // the drawing tip in lockstep — no lag, no decoupling.
      const fromPts = parseMouthPts(mouthCurveRef.current?.getAttribute('d') ?? '');
      if (mouthCurveRef.current) mouthCurveRef.current.style.transition = 'd 0s';
      // Pre-hide the ascending leg (fully dash-offset) before the first frame paints.
      if (mouthCheckmarkRef.current) {
        const L = mouthCheckmarkRef.current.getTotalLength() || 65;
        // Cache the length so driveSuccess doesn't re-measure on the first frame.
        successAnimation.checkmarkLengthRef.current = L;
        mouthCheckmarkRef.current.style.strokeDasharray = String(L);
        mouthCheckmarkRef.current.style.strokeDashoffset = String(L);
      }
      successAnimation.successEntryRef.current = { startTs: -1, fromPts };
      // The loop will self-sustain while mood === "success"; no startLoop needed here.
    } else {
      // happy / thinking — set the target mouth `d` instantly; CSS `transition: d`
      // morphs the visible shape over ~650ms. Keep the rAF loop alive across the
      // transition so the arrowhead reads live geometry each frame and tracks the
      // morphing tip. Once `transitionend` fires (or the 700ms fallback expires),
      // flip to the precomputed tangent and stop the loop — zero steady-state cost.
      // The orbit animation in thinking is on its own compositor layer
      // (`will-change: transform`), so per-frame layout reads don't disrupt it.
      debugDrag.drawStatic(mood as 'happy' | 'thinking');

      startLoop();
      entryLoopPendingRef.current = true;
      const mouth = mouthCurveRef.current;

      const settle = () => {
        markStaticTangentReady();
        if (entryLoopPendingRef.current) {
          stopLoop();
          entryLoopPendingRef.current = false;
        }
        cleanup();
      };

      const onTransitionEnd = (ev: TransitionEvent) => {
        if (ev.propertyName !== 'd' || ev.target !== mouth) return;
        settle();
      };

      // Fallback if `transition: d` doesn't fire (browser support gap, or the
      // mouth `d` was already at the target). 700ms = transition (~550-650ms) + margin.
      const fallbackTimer = window.setTimeout(settle, 700);

      const cleanup = () => {
        window.clearTimeout(fallbackTimer);
        mouth?.removeEventListener('transitionend', onTransitionEnd);
      };

      mouth?.addEventListener('transitionend', onTransitionEnd);
      staticSettleCleanupRef.current = cleanup;
    }

    return () => {
      if (blinkTimer.current != null) window.clearTimeout(blinkTimer.current);
    };
  }, [mood, blink]);

  // ── Scared flinch on mouseenter ────────────────────────────────────────────
  // Only the face flinches; the bubble beside it stays where it is.
  const faceRef = useRef<HTMLDivElement>(null);
  const scaredReadyAtRef = useRef<number>(0);
  useEffect(() => {
    const el = wrapperRef.current;
    const face = faceRef.current;
    if (!el || !face) return;
    const SCARED_DURATION_MS = 550;
    const onEnter = () => {
      if (performance.now() < scaredReadyAtRef.current) return;
      // Block re-entry for T + T/2 so the element has moved away before the next trigger is allowed
      scaredReadyAtRef.current = performance.now() + SCARED_DURATION_MS * 1.5;
      face.classList.remove(styles.scared);
      void face.offsetWidth;
      face.classList.add(styles.scared);
    };
    const onEnd = (event: AnimationEvent) => {
      if (event.target === face) face.classList.remove(styles.scared);
    };
    el.addEventListener('pointerenter', onEnter);
    face.addEventListener('animationend', onEnd);
    return () => {
      el.removeEventListener('pointerenter', onEnter);
      face.removeEventListener('animationend', onEnd);
    };
  }, []);

  const gradId = `agent-grad-${useId().replace(/:/g, '')}`;

  const stageCn = classNames(styles.stage, styles.morph, {
    [styles.float]: float && !reducedMotion,
    [styles.points]: debug,
    [styles.thinking]: mood === 'thinking',
    [styles.waiting]: mood === 'waiting',
    [styles.reading]: mood === 'reading',
    [styles.success]: mood === 'success',
    [styles.voice]: mood === 'voice',
    [styles.blink]: showBlink,
  });

  const wrapperStyle = {
    position: 'relative',
    width: size,
    height: size,
    ...style,
  } as CSSProperties;

  // Bubble visibility: explicit `bubbleOpen` wins; otherwise auto-enable on text.
  const showBubble = bubbleOpen ?? Boolean(bubbleText && bubbleText.trim());

  return (
    <div ref={wrapperRef} data-slot={'agent-face'} className={className} style={wrapperStyle}>
      <div ref={faceRef} className={styles.face}>
        <AgentFaceSvg
          svgRef={svgRef}
          eyeRef={eyeRef}
          eyeTrackRef={eyeTrackRef}
          mouthCurveRef={mouthCurveRef}
          mouthArrowRef={mouthArrowRef}
          mouthCheckmarkRef={mouthCheckmarkRef}
          voiceBarRefs={voiceBarRefs}
          ptRefs={debugDrag.ptRefs}
          gradId={gradId}
          stageCn={stageCn}
          startDrag={debugDrag.startDrag}
        />
      </div>
      {debug && <pre className={styles.readout} ref={debugDrag.readoutRef} />}
      {showBubble && bubbleText && (
        <div
          className={classNames(
            styles.bubble,
            bubblePlacement === 'left' && styles.bubbleLeft,
            bubblePlacement === 'aboveRight' && styles.bubbleAboveRight,
            bubbleInteractive && styles.bubbleInteractive,
          )}
          style={
            bubbleMaxWidth ? ({ '--agent-face-bubble-max-width': `${bubbleMaxWidth}px` } as CSSProperties) : undefined
          }
          role="status"
          aria-live="polite"
          data-placement={bubblePlacement}
        >
          {bubbleText}
        </div>
      )}
    </div>
  );
};
