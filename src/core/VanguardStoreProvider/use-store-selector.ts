import { useCallback, useRef, useSyncExternalStore } from 'react';
import { useVanguardStore } from './VanguardStoreProvider';

const noSubscribe = () => () => undefined;

/**
 * `useSelector` without react-redux (Redux removal, Option A): reads the VanguardStoreProvider store through
 * useSyncExternalStore. Like react-redux (useSyncExternalStoreWithSelector) the selection is memoized on the store's
 * state reference, so a selector that builds a new object renders only when the state changes, never in a loop.
 * Without a selector or a store it returns `undefined`.
 */
export const useStoreSelector = <S, R>(selector: ((state: S) => R) | undefined): R | undefined => {
  const store = useVanguardStore();
  const memo = useRef<{ state: unknown; selector: unknown; value: R | undefined } | null>(null);
  const subscribe = useCallback((listener: () => void) => (store ? store.subscribe(listener) : noSubscribe()), [store]);
  const getSnapshot = () => {
    if (!store || !selector) return undefined;
    const state = store.getState();
    if (memo.current && memo.current.state === state && memo.current.selector === selector) return memo.current.value;
    const value = selector(state as S);
    memo.current = { state, selector, value };
    return value;
  };
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
};
