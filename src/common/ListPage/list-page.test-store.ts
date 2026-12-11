import { configureStore, createSlice } from "@reduxjs/toolkit";
import { ReduxGenerator } from "@helpers/redux-common";

export type ListPageTestState = {
  filters: Record<string, any>;
  filtersModified: boolean;
  itemsRequestLoading: boolean;
  initialLoad: boolean;
};

/** A list slice wired like a page's own (`genAll`), in a store of its own: specs only. */
export const makeListPageTestStore = (overrides: Partial<ListPageTestState> = {}) => {
  const initialState: ListPageTestState = {
    filters: {},
    filtersModified: false,
    itemsRequestLoading: false,
    initialLoad: false,
    ...overrides,
  };
  const listSlice = createSlice({
    name: "listPageTest",
    initialState,
    reducers: new ReduxGenerator<ListPageTestState>().genAll(initialState) as any,
  });
  const store = configureStore({ reducer: { list: listSlice.reducer } });
  const reducer = (state: { list: ListPageTestState }) => state.list;
  const listState = () => store.getState().list as ListPageTestState;
  return { store, slice: listSlice.actions as any, reducer, listState };
};
