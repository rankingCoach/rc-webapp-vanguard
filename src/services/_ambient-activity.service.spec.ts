import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AMBIENT_IDLE_AFTER_MS,
  AMBIENT_SCROLL_SETTLE_MS,
  installAmbientActivity,
  isAmbientActive,
  onAmbientActive,
  reportAmbientRunningTurn,
  resetAmbientActivityForTests,
  subscribeAmbientActivity,
} from './ambient-activity.service';

const INPUT_EVENT_TYPES = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'scroll', 'focusin'];

let visibilityState: DocumentVisibilityState = 'visible';

const setVisibility = (nextVisibilityState: DocumentVisibilityState) => {
  visibilityState = nextVisibilityState;
  document.dispatchEvent(new Event('visibilitychange'));
};

// Dispatched on an element so the window capture listener has to catch it; scroll does not bubble.
const dispatchInput = (type = 'pointermove') => {
  const target = document.createElement('div');
  document.body.append(target);
  const isDispatched = target.dispatchEvent(new Event(type, { bubbles: type !== 'scroll', cancelable: true }));
  target.remove();
  return isDispatched;
};

const advance = (ms: number) => vi.advanceTimersByTime(ms);

const goIdle = () => {
  installAmbientActivity();
  advance(AMBIENT_IDLE_AFTER_MS);
  expect(isAmbientActive()).toBe(false);
};

describe('ambient activity', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    visibilityState = 'visible';
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibilityState });
  });

  afterEach(() => {
    resetAmbientActivityForTests();
    Reflect.deleteProperty(document, 'visibilityState');
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('is active before it is installed, so nothing freezes without the tracker', () => {
    expect(isAmbientActive()).toBe(true);
    advance(AMBIENT_IDLE_AFTER_MS * 3);
    expect(isAmbientActive()).toBe(true);
    expect(document.documentElement.dataset.ambient).toBeUndefined();
  });

  it('starts active on install and goes idle 10 000 ms later', () => {
    installAmbientActivity();
    expect(isAmbientActive()).toBe(true);
    advance(AMBIENT_IDLE_AFTER_MS - 1);
    expect(isAmbientActive()).toBe(true);
    advance(1);
    expect(isAmbientActive()).toBe(false);
  });

  it.each(INPUT_EVENT_TYPES)('%s wakes an idle tab, which stays active for 9 999 ms and idles at 10 000 ms', (type) => {
    goIdle();

    dispatchInput(type);
    expect(isAmbientActive()).toBe(true);

    advance(AMBIENT_IDLE_AFTER_MS - 1);
    expect(isAmbientActive()).toBe(true);
    advance(1);
    expect(isAmbientActive()).toBe(false);
  });

  it('restarts the window on each new input', () => {
    installAmbientActivity();
    advance(6_000);
    dispatchInput('keydown');
    advance(6_000);
    dispatchInput('wheel');

    advance(AMBIENT_IDLE_AFTER_MS - 1);
    expect(isAmbientActive()).toBe(true);
    advance(1);
    expect(isAmbientActive()).toBe(false);
  });

  it('neither cancels nor swallows the input', () => {
    installAmbientActivity();
    const bubbledTypes: string[] = [];
    const recordBubbled = (event: Event) => bubbledTypes.push(event.type);
    window.addEventListener('pointerdown', recordBubbled);

    expect(dispatchInput('pointerdown')).toBe(true);
    expect(bubbledTypes).toEqual(['pointerdown']);
    window.removeEventListener('pointerdown', recordBubbled);
  });

  describe('running turns', () => {
    it('wake an idle tab without input and keep it active past 10 000 ms', () => {
      goIdle();

      const releaseTurn = reportAmbientRunningTurn();
      expect(isAmbientActive()).toBe(true);

      advance(AMBIENT_IDLE_AFTER_MS * 6);
      expect(isAmbientActive()).toBe(true);
      releaseTurn();
    });

    it('idle 10 000 ms after the turn ends when the last input was earlier', () => {
      installAmbientActivity();
      const releaseTurn = reportAmbientRunningTurn();
      dispatchInput();
      advance(30_000);

      releaseTurn();
      advance(AMBIENT_IDLE_AFTER_MS - 1);
      expect(isAmbientActive()).toBe(true);
      advance(1);
      expect(isAmbientActive()).toBe(false);
    });

    it('idle 10 000 ms after the last input when it came after the turn end', () => {
      installAmbientActivity();
      const releaseTurn = reportAmbientRunningTurn();
      advance(30_000);
      releaseTurn();
      advance(4_000);
      dispatchInput();

      advance(AMBIENT_IDLE_AFTER_MS - 1);
      expect(isAmbientActive()).toBe(true);
      advance(1);
      expect(isAmbientActive()).toBe(false);
    });

    it('keep the tab active while any reporter still runs', () => {
      installAmbientActivity();
      const releaseFirstTurn = reportAmbientRunningTurn();
      const releaseSecondTurn = reportAmbientRunningTurn();

      releaseFirstTurn();
      releaseFirstTurn();
      advance(AMBIENT_IDLE_AFTER_MS * 3);
      expect(isAmbientActive()).toBe(true);

      releaseSecondTurn();
      advance(AMBIENT_IDLE_AFTER_MS);
      expect(isAmbientActive()).toBe(false);
    });
  });

  describe('tab visibility', () => {
    it('a hidden tab is idle immediately, even right after input or during a turn', () => {
      installAmbientActivity();
      dispatchInput();
      const releaseTurn = reportAmbientRunningTurn();

      setVisibility('hidden');
      expect(isAmbientActive()).toBe(false);
      expect(vi.getTimerCount()).toBe(0);

      dispatchInput();
      expect(isAmbientActive()).toBe(false);
      releaseTurn();
    });

    it('a tab becoming visible is active for 10 000 ms', () => {
      installAmbientActivity();
      setVisibility('hidden');
      advance(60_000);

      setVisibility('visible');
      expect(isAmbientActive()).toBe(true);
      advance(AMBIENT_IDLE_AFTER_MS - 1);
      expect(isAmbientActive()).toBe(true);
      advance(1);
      expect(isAmbientActive()).toBe(false);
    });

    it('installing in a hidden tab starts idle', () => {
      visibilityState = 'hidden';
      installAmbientActivity();
      expect(isAmbientActive()).toBe(false);
      expect(document.documentElement.dataset.ambient).toBe('idle');
    });
  });

  describe('tracker cost', () => {
    it('attaches passive listeners once, however often it is installed', () => {
      const windowListenerSpy = vi.spyOn(window, 'addEventListener');
      const documentListenerSpy = vi.spyOn(document, 'addEventListener');

      installAmbientActivity();
      installAmbientActivity();

      expect(windowListenerSpy.mock.calls.map(([type]) => type).sort()).toEqual([...INPUT_EVENT_TYPES].sort());
      windowListenerSpy.mock.calls.forEach(([, , options]) => {
        expect(options).toMatchObject({ capture: true, passive: true });
      });
      expect(documentListenerSpy.mock.calls.map(([type]) => type)).toEqual(['visibilitychange']);
    });

    it('keeps one pending timer while active and none while idle', () => {
      installAmbientActivity();
      for (let index = 0; index < 50; index++) {
        dispatchInput();
      }
      expect(vi.getTimerCount()).toBe(1);

      advance(AMBIENT_IDLE_AFTER_MS);
      expect(isAmbientActive()).toBe(false);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('notifies nobody for input while already active', () => {
      installAmbientActivity();
      const listener = vi.fn();
      subscribeAmbientActivity(listener);

      for (let index = 0; index < 50; index++) {
        dispatchInput();
      }
      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('subscribers', () => {
    it('are notified synchronously inside the dispatch of the first input after idle', () => {
      goIdle();
      const seenStates: boolean[] = [];
      subscribeAmbientActivity(() => seenStates.push(isAmbientActive()));

      dispatchInput('pointerdown');
      expect(seenStates).toEqual([true]);
    });

    it('stop being notified after unsubscribing', () => {
      installAmbientActivity();
      const listener = vi.fn();
      const unsubscribe = subscribeAmbientActivity(listener);
      unsubscribe();

      advance(AMBIENT_IDLE_AFTER_MS);
      expect(listener).not.toHaveBeenCalled();
    });

    it('onAmbientActive fires only on the switch to active', () => {
      installAmbientActivity();
      const onActive = vi.fn();
      onAmbientActive(onActive);

      advance(AMBIENT_IDLE_AFTER_MS);
      expect(onActive).not.toHaveBeenCalled();

      dispatchInput();
      expect(onActive).toHaveBeenCalledTimes(1);
    });
  });

  it('writes the state to the root element for CSS consumers', () => {
    const root = document.documentElement;
    installAmbientActivity();
    expect(root.dataset.ambient).toBe('active');
    expect(root.style.getPropertyValue('--ambient-play-state')).toBe('running');

    advance(AMBIENT_IDLE_AFTER_MS);
    expect(root.dataset.ambient).toBe('idle');
    expect(root.style.getPropertyValue('--ambient-play-state')).toBe('paused');

    dispatchInput();
    expect(root.dataset.ambient).toBe('active');
    expect(root.style.getPropertyValue('--ambient-play-state')).toBe('running');
  });

  it('pauses the ambient animations while the page scrolls and runs them again once it stops', () => {
    installAmbientActivity();
    const root = document.documentElement;

    dispatchInput('scroll');
    expect(root.style.getPropertyValue('--ambient-play-state')).toBe('paused');
    expect(isAmbientActive()).toBe(true);

    advance(AMBIENT_SCROLL_SETTLE_MS - 1);
    dispatchInput('scroll');
    advance(AMBIENT_SCROLL_SETTLE_MS - 1);
    expect(root.style.getPropertyValue('--ambient-play-state')).toBe('paused');

    advance(1);
    expect(root.style.getPropertyValue('--ambient-play-state')).toBe('running');
  });
});
