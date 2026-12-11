import { useEffect, useRef } from 'react';
import type { Pt } from './geometry';

export interface EyeTrackingRefs {
  targetEXRef: React.RefObject<number>;
  targetEYRef: React.RefObject<number>;
  currentEXRef: React.RefObject<number>;
  currentEYRef: React.RefObject<number>;
}

/**
 * Attaches pointermove/pointerleave listeners only while `eyeTracking` is true,
 * detaching immediately when it flips false. Exposes mutable refs that the rAF
 * loop reads each frame to drive the eye-tracking translate.
 *
 * Every target change calls `onTargetChangeRef` — the rAF loop stops once the eye
 * has settled and must ease toward the new target.
 */
export function useEyeTracking(
  svgRef: React.RefObject<SVGSVGElement | null>,
  eyeTracking: boolean,
  onTargetChangeRef: React.RefObject<() => void>,
): EyeTrackingRefs {
  const targetEXRef = useRef(0);
  const targetEYRef = useRef(0);
  const currentEXRef = useRef(0);
  const currentEYRef = useRef(0);

  useEffect(() => {
    if (!eyeTracking) {
      targetEXRef.current = 0;
      targetEYRef.current = 0;
      onTargetChangeRef.current();
      return;
    }

    const svg = svgRef.current;
    if (!svg) return;

    const EYE_CX = 74.33;
    const EYE_CY = 130.55;
    const MAX_FOLLOW = 5;

    const svgPoint = (clientX: number, clientY: number): Pt => {
      const ctm = svg.getScreenCTM();
      if (!ctm) return [0, 0];
      const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
      return [p.x, p.y];
    };

    const onMove = (e: PointerEvent) => {
      const [mx, my] = svgPoint(e.clientX, e.clientY);
      const dx = mx - EYE_CX;
      const dy = my - EYE_CY;
      const dist = Math.hypot(dx, dy) || 1;
      const pull = MAX_FOLLOW * Math.min(1, dist / 120);
      targetEXRef.current = (dx / dist) * pull;
      targetEYRef.current = (dy / dist) * pull;
      onTargetChangeRef.current();
    };

    const onLeave = () => {
      targetEXRef.current = 0;
      targetEYRef.current = 0;
      onTargetChangeRef.current();
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerleave', onLeave);

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      targetEXRef.current = 0;
      targetEYRef.current = 0;
    };
  }, [eyeTracking]);

  return { targetEXRef, targetEYRef, currentEXRef, currentEYRef };
}
