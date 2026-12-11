import { configureStore, createSlice } from "@reduxjs/toolkit";
import { ReduxGenerator } from "@helpers/redux-common";
import type { ListPageReducerState } from "@common/ListPage/ListPage";

/**
 * A list-page slice for the ListPage stories: the filter components and ListPageActions read the list state through
 * `reducer` and write it through the `slice` actions (`setByPath`, `setFilters`, `setFiltersModified`).
 */
type ListPageStoryState = Required<ListPageReducerState>;

const initialState: ListPageStoryState = {
  initialLoad: false,
  itemsRequestLoading: false,
  itemsRequestError: false,
  filters: {},
  filtersModified: false,
};

const listPageStorySlice = createSlice({
  name: "ListPageStory",
  initialState,
  reducers: { ...new ReduxGenerator<ListPageStoryState>().genAll(initialState) },
});

export const listPageStoryActions = listPageStorySlice.actions;

export const listPageStoryStore = configureStore({ reducer: { ListPageStory: listPageStorySlice.reducer } });

export const selectListPageStoryState = (state: { ListPageStory: ListPageStoryState }): ListPageStoryState =>
  state.ListPageStory;

/** Story `beforeEach`: starts from the empty list state and restores it afterwards. */
export const resetListPageStoryStore = () => {
  listPageStoryStore.dispatch(listPageStoryActions.setAll(initialState));
  return () => {
    listPageStoryStore.dispatch(listPageStoryActions.setAll(initialState));
  };
};
