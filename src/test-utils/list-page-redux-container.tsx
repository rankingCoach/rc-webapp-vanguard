import type { ListPageListActions, ListPageListBinding, ListPageListState } from '@common/ListPage/ListPage';
import { ReduxGenerator } from '@helpers/redux-common';
import { configureStore, createSlice } from '@reduxjs/toolkit';
import { render, type RenderResult } from '@testing-library/react';
import React, { useMemo } from 'react';
import { Provider, useDispatch, useSelector } from 'react-redux';

/**
 * The rc-webapp ListPage container, for specs: a list page's slice (`genAll`: `setByPath`, `setFilters`,
 * `setFiltersModified`) mapped to the `listState` / `listActions` every ListPage part takes. rc-webapp's own
 * container is this binding as it stands.
 */
export const useListPageReduxBinding = (
  reducer: (state: any) => ListPageListState,
  slice?: any,
): Required<ListPageListBinding> | { listState: ListPageListState; listActions: undefined } => {
  const listState = useSelector(reducer);
  const dispatch = useDispatch();
  // Stable across renders: ListPage resets the filters in the cleanup of an effect that depends on it.
  const listActions = useMemo<ListPageListActions | undefined>(
    () =>
      slice
        ? {
            setFilter: (path, value) => dispatch(slice.setByPath({ path: `filters.${path}`, value })),
            setFilters: (filters) => dispatch(slice.setFilters(filters)),
            setFiltersModified: (filtersModified) => dispatch(slice.setFiltersModified(filtersModified)),
          }
        : undefined,
    [dispatch, slice],
  );
  return { listState, listActions } as Required<ListPageListBinding>;
};

type ReduxBoundProps = { reducer: (state: any) => ListPageListState; slice?: any };

/** Renders a ListPage part bound to a slice, as an rc-webapp screen does: `<Bound reducer={…} slice={…} … />`. */
export const withListPageRedux = <P extends ListPageListBinding>(Component: React.ComponentType<P>) => {
  const Bound = (props: Omit<P, keyof ListPageListBinding> & ReduxBoundProps) => {
    const { reducer, slice, ...rest } = props;
    const binding = useListPageReduxBinding(reducer, slice);
    return <Component {...(rest as unknown as P)} {...binding} />;
  };
  return Bound;
};

export type ListPageTestState = {
  filters: Record<string, any>;
  filtersModified: boolean;
  itemsRequestLoading: boolean;
  itemsRequestError: boolean;
  initialLoad: boolean;
};

/** A list slice wired like a page's own (`genAll`), in a store of its own. */
export const makeListPageTestStore = (overrides: Partial<ListPageTestState> = {}) => {
  const initialState: ListPageTestState = {
    filters: {},
    filtersModified: false,
    itemsRequestLoading: false,
    itemsRequestError: false,
    initialLoad: false,
    ...overrides,
  };
  const listSlice = createSlice({
    name: 'listPageTest',
    initialState,
    reducers: new ReduxGenerator<ListPageTestState>().genAll(initialState) as any,
  });
  const store = configureStore({ reducer: { list: listSlice.reducer } });
  const reducer = (state: { list: ListPageTestState }) => state.list;
  const listState = () => store.getState().list as ListPageTestState;
  return { store, slice: listSlice.actions as any, reducer, listState };
};

/** `render` inside the list store's Provider; the third argument mirrors rc-webapp's `render(ui, options, store)`. */
export const renderWithListStore = (
  ui: React.ReactElement,
  _options?: unknown,
  store?: ReturnType<typeof makeListPageTestStore>['store'],
): RenderResult => {
  const target = store ?? makeListPageTestStore().store;
  const result = render(<Provider store={target}>{ui}</Provider>);
  return {
    ...result,
    rerender: (next: React.ReactElement) => result.rerender(<Provider store={target}>{next}</Provider>),
  };
};
