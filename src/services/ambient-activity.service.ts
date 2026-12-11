export const AMBIENT_IDLE_AFTER_MS = 10_000;
/** Quiet time after the last scroll event before the ambient animations run again. */
export const AMBIENT_SCROLL_SETTLE_MS = 150;

const INPUT_EVENT_TYPES = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'scroll', 'focusin'] as const;
// Capture so input inside elements that stop propagation still counts; scroll does not bubble at all.
const INPUT_LISTENER_OPTIONS: AddEventListenerOptions = { capture: true, passive: true };

type AmbientActivityListener = () => void;

let isInstalled = false;
// Active until installed: without the tracker nothing may freeze.
let isActive = true;
let lastActivityAt = 0;
let runningTurnCount = 0;
let idleTimeoutId: ReturnType<typeof setTimeout> | null = null;
// While the page scrolls the ambient CSS animations hold their frame: an endless animation (the AI glow's angle, the
// face's float) costs a style recalculation and a repaint on every frame, which the scroll then has to wait for.
let isScrolling = false;
let scrollSettleTimeoutId: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<AmbientActivityListener>();

const isTabHidden = (): boolean => document.visibilityState === 'hidden';

const writeAmbientStateToRoot = (): void => {
  const root = document.documentElement;
  root.dataset.ambient = isActive ? 'active' : 'idle';
  root.style.setProperty('--ambient-play-state', isActive && !isScrolling ? 'running' : 'paused');
};

const setActive = (nextIsActive: boolean): void => {
  if (nextIsActive === isActive) {
    return;
  }
  isActive = nextIsActive;
  writeAmbientStateToRoot();
  listeners.forEach((listener) => {
    listener();
  });
};

const clearIdleTimeout = (): void => {
  if (idleTimeoutId !== null) {
    clearTimeout(idleTimeoutId);
    idleTimeoutId = null;
  }
};

const onIdleTimeout = (): void => {
  idleTimeoutId = null;
  evaluate();
};

const evaluate = (): void => {
  if (!isInstalled) {
    return;
  }
  if (isTabHidden()) {
    clearIdleTimeout();
    setActive(false);
    return;
  }
  if (runningTurnCount > 0) {
    setActive(true);
    return;
  }
  const remainingActiveMs = lastActivityAt + AMBIENT_IDLE_AFTER_MS - Date.now();
  if (remainingActiveMs <= 0) {
    setActive(false);
    return;
  }
  setActive(true);
  if (idleTimeoutId === null) {
    idleTimeoutId = setTimeout(onIdleTimeout, remainingActiveMs);
  }
};

const onScrollSettled = (): void => {
  scrollSettleTimeoutId = null;
  isScrolling = false;
  writeAmbientStateToRoot();
};

const onScroll = (): void => {
  if (scrollSettleTimeoutId !== null) {
    clearTimeout(scrollSettleTimeoutId);
  }
  scrollSettleTimeoutId = setTimeout(onScrollSettled, AMBIENT_SCROLL_SETTLE_MS);
  if (!isScrolling) {
    isScrolling = true;
    writeAmbientStateToRoot();
  }
};

// While active a pending timeout or a running turn already covers the new timestamp, so input only records it.
const onInput = (event: Event): void => {
  lastActivityAt = Date.now();
  if (event.type === 'scroll') {
    onScroll();
  }
  if (!isActive) {
    evaluate();
  }
};

/** Whether the page is scrolling right now (the ambient animations are paused for it). */
export const isAmbientScrolling = (): boolean => isScrolling;

const onVisibilityChange = (): void => {
  if (!isTabHidden()) {
    lastActivityAt = Date.now();
  }
  evaluate();
};

export const installAmbientActivity = (): void => {
  if (isInstalled) {
    return;
  }
  isInstalled = true;
  INPUT_EVENT_TYPES.forEach((type) => {
    window.addEventListener(type, onInput, INPUT_LISTENER_OPTIONS);
  });
  document.addEventListener('visibilitychange', onVisibilityChange);
  lastActivityAt = Date.now();
  evaluate();
  writeAmbientStateToRoot();
};

export const isAmbientActive = (): boolean => isActive;

export const subscribeAmbientActivity = (listener: AmbientActivityListener): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const onAmbientActive = (listener: AmbientActivityListener): (() => void) =>
  subscribeAmbientActivity(() => {
    if (isActive) {
      listener();
    }
  });

export const reportAmbientRunningTurn = (): (() => void) => {
  runningTurnCount += 1;
  evaluate();
  let isReleased = false;
  return () => {
    if (isReleased) {
      return;
    }
    isReleased = true;
    runningTurnCount -= 1;
    if (runningTurnCount === 0) {
      // The idle window counts from the turn end as if it were input.
      lastActivityAt = Date.now();
    }
    evaluate();
  };
};

export const resetAmbientActivityForTests = (): void => {
  INPUT_EVENT_TYPES.forEach((type) => {
    window.removeEventListener(type, onInput, INPUT_LISTENER_OPTIONS);
  });
  document.removeEventListener('visibilitychange', onVisibilityChange);
  clearIdleTimeout();
  if (scrollSettleTimeoutId !== null) {
    clearTimeout(scrollSettleTimeoutId);
    scrollSettleTimeoutId = null;
  }
  isScrolling = false;
  isInstalled = false;
  isActive = true;
  lastActivityAt = 0;
  runningTurnCount = 0;
  listeners.clear();
  const root = document.documentElement;
  delete root.dataset.ambient;
  root.style.removeProperty('--ambient-play-state');
};
