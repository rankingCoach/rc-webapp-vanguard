import { useAppDispatch } from "@custom-hooks/use-app-dispatch";
import { useCallback, useEffect, useState } from "react";

/** The two actions of a list page's slice this hook needs (every ListPage slice has them through `genAll`). */
type ListPageFiltersSlice = {
  setFiltersModified?: (filtersModified: boolean) => { type: string; payload: boolean };
};

/**
 * Applies filters a control wrote straight into the list's slice (the quick filter of P11, the reset of P12): marks
 * them as applied (`filtersModified` false) and calls the list's refresh once the render with the new filters has
 * committed. A list owner's refresh reads the filters of its own render, so calling it right after the dispatch would
 * fetch with the old ones. Used by ListPage, the parent of ListPageActions: its effect runs after the filter row's
 * effect, which marks every filter change as modified, so "Apply filters" stays disabled after a quick filter.
 */
export const useApplyListPageFilters = (refreshFunction: () => void, slice?: ListPageFiltersSlice) => {
  const dispatch = useAppDispatch();
  const [isApplyPending, setIsApplyPending] = useState(false);

  useEffect(() => {
    if (!isApplyPending) {
      return;
    }
    setIsApplyPending(false);
    if (slice?.setFiltersModified) {
      dispatch(slice.setFiltersModified(false));
    }
    refreshFunction();
  }, [isApplyPending, dispatch, refreshFunction, slice]);

  return useCallback(() => setIsApplyPending(true), []);
};
