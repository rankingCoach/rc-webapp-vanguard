import { useEffect, useState } from 'react';

export const useSessionStorageState = <T>(key: string, initialValue: T) => {
  // Read synchronously on first render so the persisted value is present before the
  // initial query runs. Hydrating in an effect instead would setState after mount and
  // trigger a redundant refetch with the (identical) restored filters/sort.
  const [state, setState] = useState<T>(() => {
    try {
      const stored = window.sessionStorage.getItem(key);
      if (stored) {
        return JSON.parse(stored) as T;
      }
    } catch {
      // ignore
    }
    return initialValue;
  });

  useEffect(() => {
    try {
      window.sessionStorage.setItem(key, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [key, state]);

  return [state, setState] as const;
};
