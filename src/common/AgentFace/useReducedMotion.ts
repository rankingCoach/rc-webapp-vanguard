import { useEffect, useRef, useState } from 'react';

/**
 * Reactively tracks the `prefers-reduced-motion: reduce` media query.
 * Updates synchronously on mount and whenever the user changes their
 * system preference mid-session.
 */
export function useReducedMotion(): boolean {
  const mq = useRef<MediaQueryList | null>(null);
  const [matches, setMatches] = useState(() => {
    if (typeof window === 'undefined') return false;
    mq.current = window.matchMedia('(prefers-reduced-motion: reduce)');
    return mq.current.matches;
  });

  useEffect(() => {
    const query = mq.current ?? window.matchMedia('(prefers-reduced-motion: reduce)');
    mq.current = query;
    setMatches(query.matches);

    const onChange = (e: MediaQueryListEvent) => setMatches(e.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return matches;
}
