import styles from './AgentShaderBackground.module.scss';
import { useAmbientActive } from '@custom-hooks/use-ambient-active';
import { CSSProperties, useEffect, useRef } from 'react';
import {
  applyCssShaderColors,
  bakeSymbolTexture,
  createDisplacementTexture,
  initShaderProgram,
  P_LIGHT_START,
  SHADER_TIME_PERIOD,
  ShaderParams,
  setShaderUniforms,
  UniformMap,
} from './agentShader';
import displacementUrl from './displacement.png';

// Alpha stays on: until the first draw, after a clear or with a lost context, the host's flat fill shows through.
const WEBGL_CONTEXT_ATTRIBUTES: WebGLContextAttributes = {
  depth: false,
  stencil: false,
  antialias: false,
  powerPreference: 'low-power',
};

export interface AgentShaderBackgroundProps {
  /** Live params — updates take effect immediately without rebuilding the GL program. */
  params?: ShaderParams;
  /**
   * Optional per-frame param resolver. When provided, the render loop calls it
   * every frame instead of reading `params` — used for scroll-driven morphing
   * (e.g. lerpParams(start, end, progress)) without React re-renders.
   */
  resolveParams?: () => ShaderParams;
  /**
   * Optional per-frame wrapper-height resolver (px). When provided (with `fade`),
   * the render loop sets the wrapper height each frame; the ResizeObserver then
   * resizes the canvas. Used for the scroll-driven height morph.
   */
  resolveHeightPx?: () => number;
  /**
   * When set, render as a production background: absolute, anchored to the top
   * of the scroll area, with a gradient-fade overlay that blends the canvas
   * into `--color-conversation-bg` (or `fadeBgRgb` if provided).
   * When false (default), the canvas simply fills its container.
   */
  fade?: boolean;
  /** Wrapper height as a fraction of the viewport height (only used when `fade`). */
  heightVh?: number;
  /**
   * Override the background color the fade overlay blends into, as three
   * 0–255 RGB ints. When omitted, the overlay reads `--ado-shader-fade-bg-rgb`
   * from CSS (set on the chat panel alongside `--color-conversation-bg`), with
   * the light conversation bg `245, 249, 255` as the fallback.
   */
  fadeBgRgb?: number[];
  /** Displacement map to warp the blobs with; defaults to the bundled `displacement.png`. */
  displacementMapUrl?: string;
  /**
   * Backing-store pixels per CSS pixel. Default: the device pixel ratio (capped at 2). A soft gradient does not need
   * more than half resolution, and a full-viewport canvas pays for every pixel.
   */
  renderScale?: number;
  /** Backing-store width cap in pixels; the height keeps the aspect ratio. Default: no cap. */
  maxRenderWidth?: number;
  /** Frames per second cap; default: every animation frame. */
  maxFps?: number;
  /**
   * The host pauses the render loop while the canvas cannot be seen. The last frame stays on the canvas; the loop
   * resumes with an immediate draw. The loop also pauses while the tab is ambient idle.
   */
  paused?: boolean;
  /** Optional className applied to the wrapper for placement overrides. */
  className?: string;
  /** Optional inline style overrides on the wrapper. */
  style?: CSSProperties;
}

/**
 * Animated WebGL gradient canvas used as a soft, painterly background under
 * ado.ai surfaces. Three color blobs orbit and warp via a displacement texture,
 * with an optional brand-mark raster/halftone overlay.
 *
 * Reads the latest params from a ref each frame so a slider drag updates the
 * canvas live without re-creating the GL program. Pair with `resolveParams`
 * for scroll-driven morphing (see `lerpParams` in `agentShader.ts`).
 */
export const AgentShaderBackground = (props: AgentShaderBackgroundProps) => {
  const {
    params = P_LIGHT_START,
    resolveParams,
    resolveHeightPx,
    fade = false,
    heightVh = 40,
    fadeBgRgb,
    displacementMapUrl = displacementUrl,
    renderScale,
    maxRenderWidth,
    maxFps,
    paused = false,
    className,
    style,
  } = props;

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const resolveParamsRef = useRef(resolveParams);
  resolveParamsRef.current = resolveParams;
  const resolveHeightRef = useRef(resolveHeightPx);
  resolveHeightRef.current = resolveHeightPx;
  const isAmbientActive = useAmbientActive();
  const isPaused = paused || !isAmbientActive;
  const pausedRef = useRef(isPaused);
  pausedRef.current = isPaused;
  const syncRenderLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    const gl = (canvas.getContext('webgl', WEBGL_CONTEXT_ATTRIBUTES) ||
      canvas.getContext('experimental-webgl', WEBGL_CONTEXT_ATTRIBUTES)) as WebGLRenderingContext | null;
    if (!gl) return;

    // GL objects die with the context, so they are (re)built here on mount and again after a context restore.
    let prog: WebGLProgram;
    let u: UniformMap;
    let dispTex: WebGLTexture;
    let symbolTex: WebGLTexture;
    const buildGlResources = () => {
      ({ prog, u } = initShaderProgram(gl));
      dispTex = createDisplacementTexture(gl, displacementMapUrl);
      symbolTex = bakeSymbolTexture(gl);
    };
    buildGlResources();

    // The shader adds the seed to u_time, so it stays small too: see SHADER_TIME_PERIOD.
    const randSeed = Math.random() * 100;

    // Resizing the backing store clears the canvas. The next frame must draw even when the fps cap would skip it,
    // otherwise the canvas shows blank for up to one capped frame (visible while the scroll morph grows the height).
    let backingStoreCleared = false;
    const resize = () => {
      const scale = renderScale ?? Math.min(window.devicePixelRatio || 1, 2);
      let w = Math.max(1, Math.round(canvas.clientWidth * scale));
      let h = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (maxRenderWidth && w > maxRenderWidth) {
        h = Math.max(1, Math.round((h * maxRenderWidth) / w));
        w = maxRenderWidth;
      }
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        backingStoreCleared = true;
      }
    };

    resize();

    // Accessibility: when the user prefers reduced motion, freeze the time
    // uniform so the blobs stop animating — but keep the render loop running
    // so scroll-driven morph (height + lerpParams) still updates per frame.
    const prefersReducedMotion =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Static-params path: resolve the preset's colors from CSS once per source
    // preset (cached by identity), scoped to the wrapper so it inherits the
    // `--agent-shader-*-rgb` tokens. The morph path resolves inside resolveParams.
    let staticSrc: ShaderParams | null = null;
    let staticOut: ShaderParams | null = null;
    const resolveStaticParams = () => {
      const src = paramsRef.current;
      if (src !== staticSrc) {
        staticSrc = src;
        staticOut = applyCssShaderColors(src, wrapper);
      }
      return staticOut!;
    };

    let lastH = -1;
    let raf = 0;
    let nextFrameTimeout: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    let contextLost = false;
    let lastDrawn = 0;
    const minFrameMs = maxFps ? 1000 / maxFps - 4 : 0;

    // Shader time advances only while the loop runs and a stop rewinds it to the drawn frame, so a resume continues from
    // the held frame whatever paused it, also at a low fps cap.
    let elapsedBeforeRunMs = 0;
    let drawnElapsedMs = 0;
    let runStartedAt: number | null = null;
    const getShaderElapsedMs = () =>
      elapsedBeforeRunMs + (runStartedAt === null ? 0 : performance.now() - runStartedAt);

    const applyMorphHeight = () => {
      if (!resolveHeightRef.current) return;
      const h = Math.round(resolveHeightRef.current());
      if (h !== lastH) {
        wrapper.style.height = `${h}px`;
        resize();
        lastH = h;
      }
    };

    const draw = () => {
      lastDrawn = performance.now();
      drawnElapsedMs = getShaderElapsedMs();
      backingStoreCleared = false;
      const P = resolveParamsRef.current ? resolveParamsRef.current() : resolveStaticParams();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      setShaderUniforms(gl, u, canvas, P, {
        time: prefersReducedMotion ? 0 : (drawnElapsedMs * 0.0001 * P.speed) % SHADER_TIME_PERIOD,
        rand: randSeed,
        dispTex,
        symbolTex,
      });
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    // The height morph needs every animation frame; a capped loop without it sleeps until its next draw is due.
    const scheduleNextFrame = () => {
      const msUntilDue = lastDrawn + minFrameMs - performance.now();
      if (minFrameMs && !resolveHeightRef.current && msUntilDue > 0) {
        nextFrameTimeout = setTimeout(() => {
          nextFrameTimeout = undefined;
          raf = requestAnimationFrame(render);
        }, msUntilDue);
        return;
      }
      raf = requestAnimationFrame(render);
    };

    const render = () => {
      raf = 0;
      if (cancelled || contextLost) return;
      applyMorphHeight();
      if (!minFrameMs || backingStoreCleared || performance.now() - lastDrawn >= minFrameMs) {
        draw();
      }
      scheduleNextFrame();
    };

    const stopRenderLoop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (nextFrameTimeout !== undefined) clearTimeout(nextFrameTimeout);
      nextFrameTimeout = undefined;
      if (runStartedAt !== null) {
        elapsedBeforeRunMs = drawnElapsedMs;
        runStartedAt = null;
      }
    };

    // The loop runs only while the canvas can be seen: a visible tab, a live context, not paused (host or ambient idle)
    // and on screen. Every change goes through here; a resume draws at once, since the wrapper may have resized meanwhile.
    let isIntersecting = true;
    const syncRenderLoop = () => {
      const shouldRun =
        !cancelled && !contextLost && document.visibilityState === 'visible' && !pausedRef.current && isIntersecting;
      if (!shouldRun) {
        stopRenderLoop();
        return;
      }
      if (runStartedAt !== null) return;
      runStartedAt = performance.now();
      backingStoreCleared = true;
      render();
    };
    // A canvas whose loop may not run (paused, or a hidden tab) still shows a picture: draw one frame.
    const drawHeldFrameIfStopped = () => {
      if (runStartedAt !== null || contextLost) return;
      applyMorphHeight();
      draw();
    };
    syncRenderLoopRef.current = syncRenderLoop;
    syncRenderLoop();
    drawHeldFrameIfStopped();

    // ResizeObserver owns canvas sizing for the STATIC case (no resolveHeightPx).
    // For the DYNAMIC morph case, the observer fires async on the next paint —
    // too late to keep the canvas backing-store in sync with the wrapper height
    // we just mutated in the render loop, which causes a 1–2 frame stretch /
    // stutter while scrolling. So we also call resize() inline in the same frame
    // a height change is applied. The h-changed guard means we only pay the
    // forced layout cost on actual change, not every frame.
    // A resize clears the canvas: a stopped loop redraws the held frame, a sleeping capped loop draws at the next frame.
    const ro = new ResizeObserver(() => {
      resize();
      if (!backingStoreCleared || cancelled || contextLost) return;
      if (runStartedAt === null) {
        draw();
        return;
      }
      if (nextFrameTimeout !== undefined) {
        clearTimeout(nextFrameTimeout);
        nextFrameTimeout = undefined;
        raf = requestAnimationFrame(render);
      }
    });
    ro.observe(wrapper);

    document.addEventListener('visibilitychange', syncRenderLoop);

    // Display:none, zero size or scrolled off screen. Without IntersectionObserver (jsdom) the canvas counts as on screen.
    const io =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            (entries) => {
              isIntersecting = entries[entries.length - 1].isIntersecting;
              syncRenderLoop();
            },
            { root: null, threshold: 0 },
          );
    io?.observe(wrapper);

    // Sleep/wake, a GPU process crash or a driver reset takes the context away. preventDefault() asks the browser to
    // restore it; until then every GL call fails, so the loop stops. On restore, rebuild the GL objects and resume.
    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      syncRenderLoop();
    };
    const onContextRestored = () => {
      if (cancelled) return;
      contextLost = false;
      buildGlResources();
      syncRenderLoop();
      drawHeldFrameIfStopped();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    return () => {
      cancelled = true;
      syncRenderLoopRef.current = null;
      stopRenderLoop();
      document.removeEventListener('visibilitychange', syncRenderLoop);
      io?.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      ro.disconnect();
      gl.deleteProgram(prog);
      gl.deleteTexture(dispTex);
      gl.deleteTexture(symbolTex);
      // A removed canvas keeps its context until the garbage collector runs, and the browser caps live contexts: hand it back now.
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  useEffect(() => {
    syncRenderLoopRef.current?.();
  }, [isPaused]);

  if (fade) {
    // The fade overlay reads `--ado-shader-fade-bg-rgb` from CSS, falling back
    // to the light conversation bg in the SCSS rule. The `fadeBgRgb` prop
    // overrides via an inline CSS variable, keeping a single source of truth
    // in the stylesheet and no runtime string-built gradient.
    const fadeStyle: CSSProperties = { height: `${heightVh}vh`, ...style };
    if (fadeBgRgb) {
      (fadeStyle as Record<string, string>)['--ado-shader-fade-bg-rgb'] = fadeBgRgb.join(', ');
    }
    return (
      <div ref={wrapperRef} aria-hidden className={`${styles.fadeRoot} ${className ?? ''}`.trim()} style={fadeStyle}>
        <canvas ref={canvasRef} className={styles.canvas} />
        <div className={styles.fadeOverlay} />
      </div>
    );
  }

  return (
    <div ref={wrapperRef} aria-hidden className={`${styles.root} ${className ?? ''}`.trim()} style={style}>
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
};
