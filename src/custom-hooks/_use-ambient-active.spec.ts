import {
  AMBIENT_IDLE_AFTER_MS,
  installAmbientActivity,
  isAmbientActive,
  resetAmbientActivityForTests,
} from '@services/ambient-activity.service';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAmbientActive, useReportAmbientRunningTurn } from './use-ambient-active';

const dispatchPointerMove = () => act(() => void window.dispatchEvent(new Event('pointermove')));

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

const renderAmbientConsumers = (consumerCount: number) => {
  let renderCount = 0;
  const hook = renderHook(() => {
    renderCount += 1;
    installAmbientActivity();
    return Array.from({ length: consumerCount }, () => useAmbientActive());
  });
  return { hook, getRenderCount: () => renderCount };
};

const countPointerMoveListeners = (consumerCount: number) => {
  const windowListenerSpy = vi.spyOn(window, 'addEventListener');
  const { hook } = renderAmbientConsumers(consumerCount);
  const pointerMoveListenerCount = windowListenerSpy.mock.calls.filter(([type]) => type === 'pointermove').length;
  hook.unmount();
  windowListenerSpy.mockRestore();
  resetAmbientActivityForTests();
  return pointerMoveListenerCount;
};

describe('useAmbientActive', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    resetAmbientActivityForTests();
    vi.useRealTimers();
  });

  it('follows the ambient state', () => {
    const { hook } = renderAmbientConsumers(1);
    expect(hook.result.current).toEqual([true]);

    advance(AMBIENT_IDLE_AFTER_MS);
    expect(hook.result.current).toEqual([false]);

    dispatchPointerMove();
    expect(hook.result.current).toEqual([true]);
  });

  it('attaches the input listeners once, with 1 consumer as with 5', () => {
    expect(countPointerMoveListeners(1)).toBe(1);
    expect(countPointerMoveListeners(5)).toBe(1);
  });

  it('does not re-render a consumer for 50 pointer moves while active', () => {
    const { getRenderCount } = renderAmbientConsumers(1);
    const renderCountBeforeInput = getRenderCount();

    for (let index = 0; index < 50; index++) {
      dispatchPointerMove();
    }
    expect(getRenderCount()).toBe(renderCountBeforeInput);
  });
});

describe('useReportAmbientRunningTurn', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    installAmbientActivity();
  });

  afterEach(() => {
    resetAmbientActivityForTests();
    vi.useRealTimers();
  });

  it('keeps the tab active while the turn runs and idles 10 000 ms after it ends', () => {
    const reporter = renderHook(({ isRunning }) => useReportAmbientRunningTurn(isRunning), {
      initialProps: { isRunning: false },
    });
    advance(AMBIENT_IDLE_AFTER_MS);
    expect(isAmbientActive()).toBe(false);

    reporter.rerender({ isRunning: true });
    expect(isAmbientActive()).toBe(true);
    advance(AMBIENT_IDLE_AFTER_MS * 6);
    expect(isAmbientActive()).toBe(true);

    reporter.rerender({ isRunning: false });
    advance(AMBIENT_IDLE_AFTER_MS - 1);
    expect(isAmbientActive()).toBe(true);
    advance(1);
    expect(isAmbientActive()).toBe(false);
  });

  it('releases the turn on unmount and counts every mounted reporter', () => {
    const firstReporter = renderHook(() => useReportAmbientRunningTurn(true));
    const secondReporter = renderHook(() => useReportAmbientRunningTurn(true));

    firstReporter.unmount();
    advance(AMBIENT_IDLE_AFTER_MS * 2);
    expect(isAmbientActive()).toBe(true);

    secondReporter.unmount();
    advance(AMBIENT_IDLE_AFTER_MS);
    expect(isAmbientActive()).toBe(false);
  });
});
