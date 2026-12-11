import type { ListPageListActions, ListPageListState } from '@common/ListPage/ListPage';
import { useSyncExternalStore } from 'react';

/**
 * The list state of the ListPage stories, in a plain external store: the stories hand ListPage `listState` and
 * `listActions` as an rc-webapp container does, and their plays read and write the state directly.
 */
type ListPageStoryState = Required<ListPageListState>;

const initialState: ListPageStoryState = {
  initialLoad: false,
  itemsRequestLoading: false,
  itemsRequestError: false,
  filters: {},
  filtersModified: false,
};

/** The slice's `setByPath` under `filters`: a dotted path, missing objects created on the way. */
const setByPath = (filters: Record<string, any>, path: string, value: unknown): Record<string, any> => {
  const [head, ...rest] = path.split('.');
  if (!rest.length) {
    return { ...filters, [head]: value };
  }
  const child = filters[head] && typeof filters[head] === 'object' ? filters[head] : {};
  return { ...filters, [head]: setByPath(child, rest.join('.'), value) };
};

let state: ListPageStoryState = initialState;
const listeners = new Set<() => void>();

const setState = (next: ListPageStoryState) => {
  state = next;
  for (const listener of listeners) {
    listener();
  }
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getListPageStoryState = (): ListPageStoryState => state;

/** Replaces the given keys, as the slice's `setAll` did. */
export const setListPageStoryState = (patch: Partial<ListPageStoryState>) => setState({ ...state, ...patch });

export const listPageStoryActions: ListPageListActions = {
  setFilter: (path, value) => setState({ ...state, filters: setByPath(state.filters, path, value) }),
  setFilters: (filters) => setState({ ...state, filters }),
  setFiltersModified: (filtersModified) => setState({ ...state, filtersModified }),
};

/** The story's `listState` / `listActions`. */
export const useListPageStoryBinding = () => ({
  listState: useSyncExternalStore(subscribe, getListPageStoryState),
  listActions: listPageStoryActions,
});

/** Story `beforeEach`: starts from the empty list state and restores it afterwards. */
export const resetListPageStoryStore = () => {
  setState(initialState);
  return () => setState(initialState);
};
