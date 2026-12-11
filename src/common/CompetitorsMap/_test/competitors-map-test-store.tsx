import React, { type ReactNode, useSyncExternalStore } from 'react';
import { type CompetitorsMapAction, CompetitorsMapReducer } from '../CompetitorsMap.slice';
import { CompetitorsMapContext } from '../use-competitors-map-state';

/** A store outside any map, standing in for rc-webapp's Redux store in the specs. */
export const createCompetitorsMapTestStore = () => {
  let state = CompetitorsMapReducer(undefined, { type: '@@INIT' });
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    dispatch: (action: CompetitorsMapAction) => {
      state = CompetitorsMapReducer(state, action);
      for (const listener of listeners) listener();
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};

export type CompetitorsMapTestStore = ReturnType<typeof createCompetitorsMapTestStore>;

export const CompetitorsMapTestProvider = (props: { store: CompetitorsMapTestStore; children: ReactNode }) => {
  const { store, children } = props;
  const state = useSyncExternalStore(store.subscribe, store.getState);
  return (
    <CompetitorsMapContext.Provider value={{ state, dispatch: store.dispatch }}>
      {children}
    </CompetitorsMapContext.Provider>
  );
};
