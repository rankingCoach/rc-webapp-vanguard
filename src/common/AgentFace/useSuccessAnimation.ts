import { useRef } from 'react';
import type { Pt } from './geometry';
import { easeOutCubic, mouthPath, SUCCESS_DRAW_DUR, SUCCESS_MORPH_DUR, SUCCESS_MOUTH_PTS } from './geometry';

export interface SuccessEntry {
  startTs: number;
  fromPts: Pt[];
}

export interface SuccessAnimationRefs {
  successEntryRef: React.RefObject<SuccessEntry | null>;
  /** Cached getTotalLength() for the ascending-leg path. Invalidated on entry reset. */
  checkmarkLengthRef: React.RefObject<number | null>;
}

/**
 * Owns the success-entry ref and drives both animation phases each rAF frame.
 *
 * `driveSuccess(t, mouthCurveEl, mouthCheckmarkEl)` writes the descending-leg
 * morph (phase 1) and the ascending-leg dash-offset (phase 2), then returns
 * the draw-progress value [0..1] so the arrowhead can ride the tip.
 * Returns -1 when not yet in phase 2.
 *
 * When `reducedMotion` is true, the function immediately jumps to the final
 * checkmark state (both legs fully drawn) and returns 1.
 *
 * We never null the ref on completion: the final frame is idempotent, and the
 * arrowhead stays pinned to the checkmark point. The reset on mood-change
 * clears the ref (done by the mood transition effect in AgentFace).
 */
export function useSuccessAnimation(reducedMotion: boolean): SuccessAnimationRefs & {
  driveSuccess: (t: number, mouthCurve: SVGPathElement, mouthCheckmark: SVGPathElement) => number;
} {
  const successEntryRef = useRef<SuccessEntry | null>(null);
  const checkmarkLengthRef = useRef<number | null>(null);

  const driveSuccess = (t: number, mouthCurve: SVGPathElement, mouthCheckmark: SVGPathElement): number => {
    const entry = successEntryRef.current;
    if (!entry) return -1;

    // Cache getTotalLength — recomputed only when invalidated (on mood entry reset).
    if (checkmarkLengthRef.current === null) {
      checkmarkLengthRef.current = mouthCheckmark.getTotalLength();
    }
    const L = checkmarkLengthRef.current;

    if (reducedMotion) {
      // Jump straight to the final fully-drawn checkmark; no animated tween.
      mouthCurve.setAttribute('d', mouthPath(SUCCESS_MOUTH_PTS));
      mouthCheckmark.style.strokeDasharray = String(L);
      mouthCheckmark.style.strokeDashoffset = '0';
      return 1;
    }

    if (entry.startTs < 0) entry.startTs = t;
    const elapsed = t - entry.startTs;

    // phase 1 — descending leg morph
    const t1 = Math.min(elapsed / SUCCESS_MORPH_DUR, 1);
    const e1 = easeOutCubic(t1);
    const pts: Pt[] = entry.fromPts.map(
      (from, i) =>
        [from[0] + (SUCCESS_MOUTH_PTS[i][0] - from[0]) * e1, from[1] + (SUCCESS_MOUTH_PTS[i][1] - from[1]) * e1] as Pt,
    );
    mouthCurve.setAttribute('d', mouthPath(pts));

    // phase 2 — ascending leg draw (begins once the morph settles)
    const t2 = Math.min(Math.max((elapsed - SUCCESS_MORPH_DUR) / SUCCESS_DRAW_DUR, 0), 1);
    const successDraw = easeOutCubic(t2);
    mouthCheckmark.style.strokeDasharray = String(L);
    mouthCheckmark.style.strokeDashoffset = String(L * (1 - successDraw));

    return successDraw;
  };

  return { successEntryRef, checkmarkLengthRef, driveSuccess };
}
