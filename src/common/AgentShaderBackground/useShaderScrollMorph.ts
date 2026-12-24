import { RefObject, useCallback, useEffect, useRef } from 'react';
import type { AgentShaderBackgroundProps } from './AgentShaderBackground';
import { applyCssShaderColors, lerpParams, ShaderParams } from './agentShader';

/** How the scroll morph renders: draws capped at 30fps at the default render scale; the height still morphs every frame. */
export const SCROLL_MORPH_SHADER_RENDER_PROPS = {
  maxFps: 30,
} satisfies Pick<AgentShaderBackgroundProps, 'maxFps'>;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export interface UseShaderScrollMorphOptions {
  /** Preset to morph from (no scroll). */
  start: ShaderParams;
  /** Preset to morph to (after the morph completes). */
  end: ShaderParams;
  /**
   * Fraction of the scrollable's clientHeight the shader covers at the start
   * of the morph (progress = 0). Default 0.4 — matches the prototype.
   */
  startHeightFrac?: number;
  /** Fraction at progress = 1. Default 0.9. */
  endHeightFrac?: number;
  /**
   * Scroll distance over which the morph completes, as a fraction of the
   * scrollable's clientHeight. Smaller = snappier morph. Default 0.5 — i.e.
   * the morph completes over roughly half a screen of scrolling.
   */
  span?: number;
  /** Pixels of scroll before the morph begins. Default 0. */
  delayPx?: number;
}

export interface UseShaderScrollMorphResult<T extends HTMLElement> {
  /** Attach to the scrollable container whose scroll position drives the morph. */
  scrollRef: RefObject<T | null>;
  /** Pass to `AgentShaderBackground`'s `resolveParams` prop. */
  resolveParams: () => ShaderParams;
  /** Pass to `AgentShaderBackground`'s `resolveHeightPx` prop. */
  resolveHeightPx: () => number;
}

/**
 * Scroll-driven START → END morph for `AgentShaderBackground`. The hook
 * owns the listener wiring (scroll + ResizeObserver) and exposes the two
 * resolver callbacks the shader's render loop reads each frame.
 *
 * Updates flow:
 *   scroll/resize → ref.progress  ───┐
 *                                    ├──► resolveParams()    ─► shader (per rAF)
 *                                    └──► resolveHeightPx()  ─► shader (per rAF)
 *
 * Nothing in this loop triggers React re-renders, so the morph runs at 60 fps.
 * Tweak `span`/`delayPx` to start the morph later or change its rate.
 */
export function useShaderScrollMorph<T extends HTMLElement = HTMLDivElement>(
  options: UseShaderScrollMorphOptions,
): UseShaderScrollMorphResult<T> {
  const { start, end, startHeightFrac = 0.4, endHeightFrac = 0.9, span = 0.5, delayPx = 400 } = options;

  const scrollRef = useRef<T>(null);
  const progressRef = useRef(0);
  const convHRef = useRef(0);

  // Refs over the latest start/end so consumers can pass new presets between
  // renders (e.g. theme switch) without re-attaching the scroll listener.
  const startRef = useRef(start);
  startRef.current = start;
  const endRef = useRef(end);
  endRef.current = end;

  // Same for the morph shaping params, so a slider in a debug panel can retune
  // span/delay without re-binding the listener.
  const spanRef = useRef(span);
  spanRef.current = span;
  const delayRef = useRef(delayPx);
  delayRef.current = delayPx;
  const startFracRef = useRef(startHeightFrac);
  startFracRef.current = startHeightFrac;
  const endFracRef = useRef(endHeightFrac);
  endFracRef.current = endHeightFrac;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => {
      const h = el.clientHeight || 1;
      convHRef.current = h;
      const denom = Math.max(1, spanRef.current * h);
      progressRef.current = clamp01((el.scrollTop - delayRef.current) / denom);
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      ro.disconnect();
    };
  }, []);

  // Resolve start/end colors from CSS (`--agent-shader-*-rgb` tokens) once per source preset
  // (cached by identity), scoped to the scroll element, then lerp the resolved presets.
  // Falls back to the raw presets until the element mounts / when no token is set.
  const resolvedStartRef = useRef<{ src: ShaderParams; out: ShaderParams } | null>(null);
  const resolvedEndRef = useRef<{ src: ShaderParams; out: ShaderParams } | null>(null);
  const resolveParams = useCallback(() => {
    const scope = scrollRef.current;
    const start = startRef.current;
    const end = endRef.current;
    if (!scope) return lerpParams(start, end, progressRef.current);
    if (!resolvedStartRef.current || resolvedStartRef.current.src !== start) {
      resolvedStartRef.current = { src: start, out: applyCssShaderColors(start, scope) };
    }
    if (!resolvedEndRef.current || resolvedEndRef.current.src !== end) {
      resolvedEndRef.current = { src: end, out: applyCssShaderColors(end, scope) };
    }
    return lerpParams(resolvedStartRef.current.out, resolvedEndRef.current.out, progressRef.current);
  }, []);
  const resolveHeightPx = useCallback(() => {
    const h = convHRef.current || (typeof window !== 'undefined' ? window.innerHeight : 800);
    return (startFracRef.current + (endFracRef.current - startFracRef.current) * progressRef.current) * h;
  }, []);

  return { scrollRef, resolveParams, resolveHeightPx };
}
