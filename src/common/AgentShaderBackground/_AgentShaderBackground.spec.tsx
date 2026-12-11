import {
  AMBIENT_IDLE_AFTER_MS,
  installAmbientActivity,
  resetAmbientActivityForTests,
} from '@services/ambient-activity.service';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AgentShaderBackground, AgentShaderBackgroundProps } from './AgentShaderBackground';
import { ADO_MODE_SHADER_RENDER_PROPS } from './ado-mode-shader';
import { P_ADO_MODE, P_DARK_START, P_LIGHT_START, setShaderUniforms } from './agentShader';
import { SCROLL_MORPH_SHADER_RENDER_PROPS } from './useShaderScrollMorph';

vi.mock('./agentShader', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./agentShader')>()),
  initShaderProgram: vi.fn(() => ({ prog: {}, u: {} })),
  createDisplacementTexture: vi.fn(() => ({})),
  bakeSymbolTexture: vi.fn(() => ({})),
  applyCssShaderColors: vi.fn((preset) => preset),
  setShaderUniforms: vi.fn(),
}));

const FRAME_MS = 1000 / 60;
const PAUSE_MS = 60_000;
const NO_JUMP_MS = 50;
const CANVAS_CSS_WIDTH = 400;
const RESIZED_CANVAS_CSS_WIDTH = 500;
const WIDE_CANVAS_CSS_WIDTH = 4000;
const CANVAS_CSS_HEIGHT = 200;

const loseContext = vi.fn();
const gl = {
  getExtension: vi.fn(() => ({ loseContext })),
  COLOR_BUFFER_BIT: 0x4000,
  TRIANGLES: 0x0004,
  viewport: vi.fn(),
  clear: vi.fn(),
  drawArrays: vi.fn(),
  deleteProgram: vi.fn(),
  deleteTexture: vi.fn(),
};

const ADO_MODE_PROPS: AgentShaderBackgroundProps = { params: P_ADO_MODE, ...ADO_MODE_SHADER_RENDER_PROPS };
const DARK_MORPH_PROPS: AgentShaderBackgroundProps = {
  params: P_DARK_START,
  resolveParams: () => P_DARK_START,
  resolveHeightPx: () => 300,
  fadeBgRgb: P_DARK_START.bg,
  ...SCROLL_MORPH_SHADER_RENDER_PROPS,
  fade: true,
};

let frameCallbacks = new Map<number, FrameRequestCallback>();
let nextFrameId = 1;
const requestAnimationFrameMock = vi.fn((callback: FrameRequestCallback) => {
  const frameId = nextFrameId++;
  frameCallbacks.set(frameId, callback);
  return frameId;
});
const getContextMock = vi.fn(() => gl);
const cancelAnimationFrameMock = vi.fn((frameId: number) => {
  frameCallbacks.delete(frameId);
});

let intersectionCallback: IntersectionObserverCallback | null = null;
let resizeCallback: ResizeObserverCallback | null = null;
let canvasCssWidth = CANVAS_CSS_WIDTH;
let visibilityState: DocumentVisibilityState = 'visible';

const runFrames = (frameCount: number) => {
  for (let frame = 0; frame < frameCount; frame++) {
    act(() => {
      vi.advanceTimersByTime(FRAME_MS);
      const dueCallbacks = [...frameCallbacks.values()];
      frameCallbacks = new Map();
      dueCallbacks.forEach((callback) => callback(performance.now()));
    });
  }
};

const drawCount = () => gl.drawArrays.mock.calls.length;
const shaderTimes = () => vi.mocked(setShaderUniforms).mock.calls.map(([, , , , frame]) => frame.time);
const lastShaderTime = () => shaderTimes().at(-1)!;
const noJumpTolerance = (speed: number) => NO_JUMP_MS * 0.0001 * speed;

const setIntersecting = (isIntersecting: boolean) =>
  act(() => intersectionCallback!([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver));

const setVisibility = (nextVisibilityState: DocumentVisibilityState) =>
  act(() => {
    visibilityState = nextVisibilityState;
    document.dispatchEvent(new Event('visibilitychange'));
  });

const resizeCanvas = () =>
  act(() => {
    canvasCssWidth = RESIZED_CANVAS_CSS_WIDTH;
    resizeCallback!([], {} as ResizeObserver);
  });

const loseAndRestoreContext = (canvas: HTMLCanvasElement) =>
  act(() => {
    canvas.dispatchEvent(new Event('webglcontextlost'));
    canvas.dispatchEvent(new Event('webglcontextrestored'));
  });

const dispatchPointerMove = () => act(() => void window.dispatchEvent(new Event('pointermove')));

// One frame past the threshold: 600 frames of 1000/60 ms land a float error short of 10 000 ms.
const goAmbientIdle = () => runFrames(Math.ceil(AMBIENT_IDLE_AFTER_MS / FRAME_MS) + 1);

const expectNoWorkWhilePaused = (frameCount: number) => {
  const drawsBefore = drawCount();
  const framesRequestedBefore = requestAnimationFrameMock.mock.calls.length;
  runFrames(frameCount);
  expect(drawCount()).toBe(drawsBefore);
  expect(requestAnimationFrameMock.mock.calls.length).toBe(framesRequestedBefore);
  expect(vi.getTimerCount()).toBe(0);
};

describe('AgentShaderBackground', () => {
  const originalGetContext = HTMLCanvasElement.prototype.getContext;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date', 'performance'] });
    vi.stubGlobal('requestAnimationFrame', requestAnimationFrameMock);
    vi.stubGlobal('cancelAnimationFrame', cancelAnimationFrameMock);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          resizeCallback = callback;
        }
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: IntersectionObserverCallback) {
          intersectionCallback = callback;
        }
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibilityState);
    vi.spyOn(HTMLCanvasElement.prototype, 'clientWidth', 'get').mockImplementation(() => canvasCssWidth);
    vi.spyOn(HTMLCanvasElement.prototype, 'clientHeight', 'get').mockReturnValue(CANVAS_CSS_HEIGHT);
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { configurable: true, value: getContextMock });
    vi.stubGlobal('devicePixelRatio', 3);
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })));
  });

  afterEach(() => {
    resetAmbientActivityForTests();
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: originalGetContext,
    });
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.useRealTimers();
    frameCallbacks = new Map();
    intersectionCallback = null;
    resizeCallback = null;
    canvasCssWidth = CANVAS_CSS_WIDTH;
    visibilityState = 'visible';
  });

  describe('pause', () => {
    it('draws nothing and requests no frame while the host pauses it, then resumes drawing', () => {
      const { rerender } = render(<AgentShaderBackground {...ADO_MODE_PROPS} />);
      runFrames(10);

      rerender(<AgentShaderBackground {...ADO_MODE_PROPS} paused />);
      expectNoWorkWhilePaused(300);

      const drawsBeforeResume = drawCount();
      rerender(<AgentShaderBackground {...ADO_MODE_PROPS} />);
      runFrames(1);
      expect(drawCount()).toBeGreaterThan(drawsBeforeResume);
      runFrames(60);
      expect(drawCount()).toBeGreaterThan(drawsBeforeResume + 15);
    });

    it('draws nothing and requests no frame while the tab is ambient idle, then resumes on input', () => {
      installAmbientActivity();
      render(<AgentShaderBackground {...ADO_MODE_PROPS} />);
      goAmbientIdle();

      expectNoWorkWhilePaused(300);

      const drawsBeforeInput = drawCount();
      dispatchPointerMove();
      runFrames(1);
      expect(drawCount()).toBeGreaterThan(drawsBeforeInput);
      runFrames(60);
      expect(drawCount()).toBeGreaterThan(drawsBeforeInput + 15);
    });

    it('draws exactly one frame when it mounts while idle, and nothing more until active', () => {
      installAmbientActivity();
      act(() => vi.advanceTimersByTime(AMBIENT_IDLE_AFTER_MS));

      render(<AgentShaderBackground {...ADO_MODE_PROPS} />);
      expect(drawCount()).toBe(1);
      expectNoWorkWhilePaused(300);
      expect(drawCount()).toBe(1);

      dispatchPointerMove();
      runFrames(60);
      expect(drawCount()).toBeGreaterThan(15);
    });

    it.each([
      ['ado mode', ADO_MODE_PROPS],
      ['dark morph', DARK_MORPH_PROPS],
    ])('pauses the %s branch on ambient idle', (_branch, props) => {
      installAmbientActivity();
      render(<AgentShaderBackground {...props} />);
      runFrames(60);
      expect(drawCount()).toBeGreaterThan(15);

      goAmbientIdle();
      expectNoWorkWhilePaused(300);
    });
  });

  describe('held frame', () => {
    it('redraws the held frame once when a resize clears the canvas while paused', () => {
      const { container, rerender } = render(<AgentShaderBackground {...ADO_MODE_PROPS} />);
      runFrames(10);
      rerender(<AgentShaderBackground {...ADO_MODE_PROPS} paused />);
      const drawsBeforeResize = drawCount();

      resizeCanvas();

      expect(container.querySelector('canvas')!.width).toBe(RESIZED_CANVAS_CSS_WIDTH * 0.25);
      expect(drawCount()).toBe(drawsBeforeResize + 1);
      expectNoWorkWhilePaused(60);
    });

    it('draws at the next frame when a resize clears the canvas while a capped loop sleeps', () => {
      render(<AgentShaderBackground {...ADO_MODE_PROPS} />);
      // The mount draws, the 20 fps slot draws at frame 3, and the next slot is due at frame 6.
      runFrames(3);
      const drawsBeforeResize = drawCount();

      resizeCanvas();
      runFrames(1);

      expect(drawCount()).toBe(drawsBeforeResize + 1);
    });

    it('draws the held frame once when the context is restored while paused', () => {
      const { container, rerender } = render(<AgentShaderBackground {...ADO_MODE_PROPS} />);
      runFrames(10);
      rerender(<AgentShaderBackground {...ADO_MODE_PROPS} paused />);
      const drawsBeforeRestore = drawCount();

      loseAndRestoreContext(container.querySelector('canvas')!);

      expect(drawCount()).toBe(drawsBeforeRestore + 1);
      expectNoWorkWhilePaused(60);
    });
  });

  describe('no time jump on resume', () => {
    const pauseReasons: [string, (props: AgentShaderBackgroundProps) => (resume: boolean) => void][] = [
      [
        'host paused',
        (props) => {
          const { rerender } = render(<AgentShaderBackground {...props} />);
          return (resume) => rerender(<AgentShaderBackground {...props} paused={!resume} />);
        },
      ],
      [
        'hidden tab',
        (props) => {
          render(<AgentShaderBackground {...props} />);
          return (resume) => setVisibility(resume ? 'visible' : 'hidden');
        },
      ],
      [
        'offscreen',
        (props) => {
          render(<AgentShaderBackground {...props} />);
          return (resume) => setIntersecting(resume);
        },
      ],
    ];

    it.each(pauseReasons)('continues from the held frame after a 60 s pause (%s)', (_reason, mount) => {
      const setRunning = mount(ADO_MODE_PROPS);
      runFrames(120);
      setRunning(false);
      const heldTime = lastShaderTime();

      act(() => vi.advanceTimersByTime(PAUSE_MS));
      runFrames(10);
      setRunning(true);
      runFrames(1);

      expect(Math.abs(lastShaderTime() - heldTime)).toBeLessThanOrEqual(noJumpTolerance(P_ADO_MODE.speed));
    });

    it('continues from the held frame after 60 s of ambient idle', () => {
      installAmbientActivity();
      render(<AgentShaderBackground params={P_LIGHT_START} />);
      goAmbientIdle();
      const heldTime = lastShaderTime();

      act(() => vi.advanceTimersByTime(PAUSE_MS));
      runFrames(10);
      dispatchPointerMove();
      runFrames(1);

      expect(Math.abs(lastShaderTime() - heldTime)).toBeLessThanOrEqual(noJumpTolerance(P_LIGHT_START.speed));
    });

    it('keeps time frozen with reduced motion', () => {
      vi.mocked(window.matchMedia).mockImplementationOnce(
        (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }) as MediaQueryList,
      );
      render(<AgentShaderBackground {...ADO_MODE_PROPS} />);
      runFrames(60);
      expect(new Set(shaderTimes())).toEqual(new Set([0]));
    });
  });

  it('hands its WebGL context back when it unmounts', () => {
    loseContext.mockClear();
    const { unmount } = render(<AgentShaderBackground {...ADO_MODE_PROPS} />);
    expect(loseContext).not.toHaveBeenCalled();
    unmount();
    expect(gl.getExtension).toHaveBeenCalledWith('WEBGL_lose_context');
    expect(loseContext).toHaveBeenCalledOnce();
  });

  it('asks for a lean WebGL context and keeps alpha', () => {
    render(<AgentShaderBackground {...ADO_MODE_PROPS} />);
    expect(getContextMock).toHaveBeenCalledWith('webgl', {
      depth: false,
      stencil: false,
      antialias: false,
      powerPreference: 'low-power',
    });
  });

  describe('frame cap', () => {
    it('keeps the ado mode cadence at 20 fps and sleeps between draws instead of waking every display frame', () => {
      const { container } = render(<AgentShaderBackground {...ADO_MODE_PROPS} />);
      const drawsAtMount = drawCount();
      const framesRequestedAtMount = requestAnimationFrameMock.mock.calls.length;

      runFrames(60);

      const draws = drawCount() - drawsAtMount;
      expect(draws).toBeGreaterThanOrEqual(19);
      expect(draws).toBeLessThanOrEqual(21);
      expect(requestAnimationFrameMock.mock.calls.length - framesRequestedAtMount).toBeLessThanOrEqual(21);
      expect(container.querySelector('canvas')!.width).toBe(CANVAS_CSS_WIDTH * 0.25);
    });

    it('caps the ado mode backing store at 512 px wide and keeps the aspect ratio', () => {
      canvasCssWidth = WIDE_CANVAS_CSS_WIDTH;
      const { container } = render(<AgentShaderBackground {...ADO_MODE_PROPS} />);
      const canvas = container.querySelector('canvas')!;
      expect(canvas.width).toBe(512);
      expect(canvas.height).toBe(Math.round((CANVAS_CSS_HEIGHT * 0.25 * 512) / (WIDE_CANVAS_CSS_WIDTH * 0.25)));
    });

    it('caps the dark morph at 30 fps while it still resolves the height every frame, at the default render scale', () => {
      const resolveHeightPx = vi.fn(() => 300);
      const { container } = render(<AgentShaderBackground {...DARK_MORPH_PROPS} resolveHeightPx={resolveHeightPx} />);
      const drawsAtMount = drawCount();
      const heightResolvesAtMount = resolveHeightPx.mock.calls.length;

      runFrames(60);

      expect(drawCount() - drawsAtMount).toBeLessThanOrEqual(31);
      expect(resolveHeightPx.mock.calls.length - heightResolvesAtMount).toBe(60);
      expect(container.querySelector('canvas')!.width).toBe(CANVAS_CSS_WIDTH * 2);
    });

    it('draws every animation frame without a cap', () => {
      render(<AgentShaderBackground params={P_LIGHT_START} />);
      const drawsAtMount = drawCount();
      runFrames(60);
      expect(drawCount() - drawsAtMount).toBe(60);
    });
  });
});
