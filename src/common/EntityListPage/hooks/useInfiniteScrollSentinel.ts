import { useCallback, useEffect, useRef } from 'react';

interface UseInfiniteScrollSentinelOptions {
  rootMargin?: string;
}

// Walks up from the sentinel to find the nearest scrollable ancestor. The list
// table renders inside a `max-height; overflow: auto` container, so the observer
// must watch the sentinel relative to that container rather than the viewport —
// otherwise a sentinel that sits permanently inside the viewport (below a capped
// container) reports "intersecting" forever and triggers an endless loadMore loop.
const findScrollParent = (node: HTMLElement | null): HTMLElement | null => {
  let el: HTMLElement | null = node?.parentElement ?? null;
  while (el) {
    const { overflowY } = getComputedStyle(el);
    if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight) {
      return el;
    }
    el = el.parentElement;
  }
  return null;
};

export const useInfiniteScrollSentinel = (
  onIntersect: () => void,
  { rootMargin = '200px' }: UseInfiniteScrollSentinelOptions = {},
) => {
  const observerRef = useRef<IntersectionObserver | null>(null);

  const sentinelRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (observerRef.current) observerRef.current.disconnect();
      if (!node) return;

      observerRef.current = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) onIntersect();
        },
        { root: findScrollParent(node), rootMargin },
      );

      observerRef.current.observe(node);
    },
    [onIntersect, rootMargin],
  );

  useEffect(() => {
    return () => observerRef.current?.disconnect();
  }, []);

  return sentinelRef;
};
