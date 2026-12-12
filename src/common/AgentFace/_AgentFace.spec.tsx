import './agent-face-spec-env';
import styles from './AgentFace.module.scss';
import {
  AMBIENT_IDLE_AFTER_MS,
  installAmbientActivity,
  isAmbientActive,
  reportAmbientRunningTurn,
  resetAmbientActivityForTests,
} from '@services/ambient-activity.service';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgentFaceMood } from './AgentFace';
import { AgentFace } from './AgentFace';
import { IDLE, IDLE_STEP_MS, mouthPath } from './geometry';

const FRAME_MS = 16;
// The eye centre in SVG units (useEyeTracking); the screen CTM is the identity in jsdom.
const EYE_CX = 74.33;
const EYE_CY = 130.55;

let frameQueue = new Map<number, FrameRequestCallback>();
let nextFrameId = 1;

const isLoopRunning = () => frameQueue.size > 0;

const runFrame = () =>
  act(() => {
    vi.advanceTimersByTime(FRAME_MS);
    const callbacks = [...frameQueue.values()];
    frameQueue = new Map();
    callbacks.forEach((callback) => callback(performance.now()));
  });

// Runs frames while the loop requests them; returns how many ran.
const runFramesUntilStopped = (maxFrames: number) => {
  let frames = 0;
  while (isLoopRunning() && frames < maxFrames) {
    runFrame();
    frames++;
  }
  return frames;
};

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

const movePointer = (clientX: number, clientY: number) =>
  act(() => void window.dispatchEvent(new MouseEvent('pointermove', { clientX, clientY })));

const renderFace = (mood: AgentFaceMood) => {
  const { container, unmount } = render(<AgentFace mood={mood} />);
  const eye = container.querySelector<SVGPathElement>(`.${styles.eye}`)!;
  const mouthCurve = container.querySelector<SVGPathElement>(`.${styles.mouthCurve}`)!;
  const mouthArrow = container.querySelector<SVGPathElement>(`.${styles.mouthArrow}`)!;
  return { eye, eyeTrack: eye.parentElement!, mouthCurve, mouthArrow, unmount };
};

// A fresh clock per run, so two runs see the same frame timestamps.
const startClock = () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'] });
  frameQueue = new Map();
  nextFrameId = 1;
};

// Per frame: whether the loop asked for another frame, plus every geometry the loop writes.
const traceTurnMood = (mood: AgentFaceMood, isActive: boolean) => {
  resetAmbientActivityForTests();
  vi.useRealTimers();
  startClock();
  installAmbientActivity();
  const releaseTurn = isActive ? reportAmbientRunningTurn() : () => {};
  advance(AMBIENT_IDLE_AFTER_MS);
  expect(isAmbientActive()).toBe(isActive);

  const { eyeTrack, mouthCurve, mouthArrow, unmount } = renderFace(mood);
  const trace: string[] = [];
  for (let frame = 0; frame < 300; frame++) {
    runFrame();
    trace.push(
      [
        isLoopRunning(),
        mouthCurve.getAttribute('d'),
        eyeTrack.getAttribute('transform'),
        mouthArrow.getAttribute('transform'),
      ].join('|'),
    );
  }
  unmount();
  releaseTurn();
  return trace;
};

describe('AgentFace', () => {
  beforeEach(() => {
    startClock();
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      const id = nextFrameId++;
      frameQueue.set(id, callback);
      return id;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frameQueue.delete(id));
    vi.stubGlobal(
      'DOMPoint',
      class {
        constructor(
          public x: number,
          public y: number,
        ) {}
        matrixTransform = () => ({ x: this.x, y: this.y });
      },
    );
    installAmbientActivity();
  });

  afterEach(() => {
    resetAmbientActivityForTests();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('stops requesting frames within 15 frames when idle with eye tracking and no pointer events', () => {
    renderFace('idle');

    expect(runFramesUntilStopped(200)).toBeLessThanOrEqual(15);
    expect(isLoopRunning()).toBe(false);
  });

  it('restarts the loop on pointermove, eases the eye as before and stops within 120 frames', () => {
    const { eyeTrack } = renderFace('idle');
    runFramesUntilStopped(200);

    movePointer(EYE_CX + 200, EYE_CY);
    expect(isLoopRunning()).toBe(true);

    // Base lerp: the eye covers 8% of the remaining distance to the cursor target (5, 0) every frame.
    let expectedX = 0;
    for (let frame = 0; frame < 5; frame++) {
      runFrame();
      expectedX += (5 - expectedX) * 0.08;
      expect(eyeTrack.getAttribute('transform')).toBe(`translate(${expectedX.toFixed(3)}, 0.000)`);
    }

    expect(runFramesUntilStopped(200)).toBeLessThanOrEqual(120 - 5);
    expect(isLoopRunning()).toBe(false);
  });

  it('freezes the idle cycle while ambient-idle and resumes from the current expression', () => {
    // The face mounts 3 s into the 10 s activity window: ambient idle falls on its "right" expression.
    advance(3_000);
    const { eye, mouthCurve } = renderFace('idle');
    advance(AMBIENT_IDLE_AFTER_MS - 3_000);
    runFramesUntilStopped(300);

    expect(isAmbientActive()).toBe(false);
    expect(mouthCurve.getAttribute('d')).toBe(mouthPath(IDLE.right.pts));
    expect(vi.getTimerCount()).toBe(0);

    const eyeTransform = eye.style.transform;
    for (let second = 0; second < 60; second++) {
      advance(1_000);
      expect(isLoopRunning()).toBe(false);
    }
    expect(mouthCurve.getAttribute('d')).toBe(mouthPath(IDLE.right.pts));
    expect(eye.style.transform).toBe(eyeTransform);
    expect(vi.getTimerCount()).toBe(0);

    movePointer(0, 0);
    expect(isAmbientActive()).toBe(true);
    expect(mouthCurve.getAttribute('d')).toBe(mouthPath(IDLE.right.pts));

    // "right" dwells, then the cycle continues with "center" (a restart would show "left" first).
    advance(IDLE_STEP_MS.right + 100);
    expect(mouthCurve.getAttribute('d')).toBe(mouthPath(IDLE.center.pts));
    advance(IDLE_STEP_MS.center + 100);
    expect(mouthCurve.getAttribute('d')).toBe(mouthPath(IDLE.left.pts));
  });

  it.each<AgentFaceMood>(['thinking', 'waiting', 'reading', 'success'])(
    'drives the %s mood the same while ambient-idle as while active',
    (mood) => {
      expect(traceTurnMood(mood, false)).toEqual(traceTurnMood(mood, true));
    },
  );

  it.each<[AgentFaceMood, (face: ReturnType<typeof renderFace>) => string | null]>([
    ['waiting', ({ mouthCurve }) => mouthCurve.getAttribute('d')],
    ['reading', ({ eyeTrack }) => eyeTrack.getAttribute('transform')],
    ['success', ({ mouthCurve }) => mouthCurve.getAttribute('d')],
  ])('keeps the %s mood animating while ambient-idle', (mood, readGeometry) => {
    const face = renderFace(mood);
    advance(AMBIENT_IDLE_AFTER_MS);
    expect(isAmbientActive()).toBe(false);

    runFrame();
    const firstGeometry = readGeometry(face);
    const geometries = new Set<string | null>();
    for (let frame = 0; frame < 300; frame++) {
      runFrame();
      expect(isLoopRunning()).toBe(true);
      geometries.add(readGeometry(face));
    }
    expect(geometries.size).toBeGreaterThan(1);
    expect(firstGeometry).not.toBeNull();
  });

  // rc-webapp asserts the placement without reaching into this stylesheet (W3 §1.2): the classes stay as they were
  it.each([
    ['above', []],
    ['aboveRight', [styles.bubbleAboveRight]],
    ['left', [styles.bubbleLeft]],
  ] as const)('marks a %s bubble with data-placement and keeps its placement class', (placement, classes) => {
    const { getByRole } = render(<AgentFace bubbleText={'Hi'} bubblePlacement={placement} />);
    const bubble = getByRole('status');

    expect(bubble.getAttribute('data-placement')).toBe(placement);
    expect([...bubble.classList].filter((c) => c !== styles.bubble && c !== styles.bubbleInteractive)).toEqual(classes);
  });
});
