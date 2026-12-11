import styles from './AgentFace.module.scss';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useEffect, useRef } from 'react';
import type { AgentFaceMood } from './AgentFace';
import type { Pt } from './geometry';
import { mouthPath, PTS, SQ } from './geometry';

export interface DebugDragRefs {
  geomRef: React.RefObject<Record<'happy' | 'thinking', Pt[]>>;
  ptRefs: [
    React.RefObject<SVGRectElement | null>,
    React.RefObject<SVGRectElement | null>,
    React.RefObject<SVGRectElement | null>,
    React.RefObject<SVGRectElement | null>,
  ];
  readoutRef: React.RefObject<HTMLPreElement | null>;
}

/**
 * Manages the debug drag tool: attaches pointermove/pointerup listeners when
 * `debug` is true, exposes the live geometry ref and the 4 debug-point refs,
 * and returns a `startDrag` handler for each point's `onPointerDown`.
 *
 * Also exports `drawStatic` so the mood-transition effect can redraw after
 * the mood changes while in debug mode.
 */
export function useDebugDrag(
  debug: boolean,
  svgRef: React.RefObject<SVGSVGElement | null>,
  mouthCurveRef: React.RefObject<SVGPathElement | null>,
  moodRef: React.RefObject<AgentFaceMood>,
): DebugDragRefs & {
  drawStatic: (m: 'happy' | 'thinking') => void;
  startDrag: (i: number) => (e: ReactPointerEvent) => void;
} {
  const geomRef = useRef<Record<'happy' | 'thinking', Pt[]>>({
    happy: PTS.happy.map((p) => [...p] as Pt),
    thinking: PTS.thinking.map((p) => [...p] as Pt),
  });

  const ptRefs: DebugDragRefs['ptRefs'] = [
    useRef<SVGRectElement>(null),
    useRef<SVGRectElement>(null),
    useRef<SVGRectElement>(null),
    useRef<SVGRectElement>(null),
  ];

  const readoutRef = useRef<HTMLPreElement>(null);
  const dragRef = useRef<{ i: number; ox: number; oy: number } | null>(null);

  const drawStatic = (m: 'happy' | 'thinking') => {
    const pts = geomRef.current[m];
    mouthCurveRef.current?.setAttribute('d', mouthPath(pts));
    pts.forEach((p, i) => {
      const el = ptRefs[i].current;
      if (el) {
        el.setAttribute('x', String(p[0] - SQ / 2));
        el.setAttribute('y', String(p[1] - SQ / 2));
      }
    });
    if (readoutRef.current) {
      readoutRef.current.textContent = pts.map((p, i) => `p${i}  ${Math.round(p[0])}, ${Math.round(p[1])}`).join('\n');
    }
  };

  useEffect(() => {
    if (!debug) return;
    const svg = svgRef.current;
    if (!svg) return;

    const toSvg = (clientX: number, clientY: number): Pt => {
      const ctm = svg.getScreenCTM();
      if (!ctm) return [0, 0];
      const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
      return [p.x, p.y];
    };

    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || moodRef.current === 'waiting') return;
      const [mx, my] = toSvg(e.clientX, e.clientY);
      geomRef.current[moodRef.current as 'happy' | 'thinking'][d.i] = [mx + d.ox, my + d.oy];
      drawStatic(moodRef.current as 'happy' | 'thinking');
    };

    const onUp = () => {
      dragRef.current = null;
      svg.classList.remove(styles.dragging);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [debug]);

  const startDrag = (i: number) => (e: ReactPointerEvent) => {
    if (moodRef.current === 'waiting') return;
    e.preventDefault();
    const svg = svgRef.current!;
    const ctm = svg.getScreenCTM()!;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const pt = geomRef.current[moodRef.current as 'happy' | 'thinking'][i];
    dragRef.current = { i, ox: pt[0] - p.x, oy: pt[1] - p.y };
    svg.classList.add(styles.dragging);
  };

  return { geomRef, ptRefs, readoutRef, drawStatic, startDrag };
}
