import { useCallback, useEffect, useRef, useState } from 'react';
import type { ListResponseOf, UseListQueryHook, UseQueryResult } from '../types';

interface UsePaginatedListOptions<THook extends UseListQueryHook, TItem> {
  useListQuery: THook;
  queryArgs: any;
  extractItems: (data: NonNullable<ListResponseOf<THook>>) => TItem[];
  /** Default page size when first rendered (or when no user override is active). */
  defaultPageSize: number;
  resetKey: string;
  skip?: boolean;
}

export interface UsePaginatedListResult<TItem> {
  items: TItem[];
  isLoading: boolean;
  isRefetching: boolean;
  isError: boolean;
  error: unknown;
  /** Active page size — either the default or the user's override. */
  pageSize: number;
  /** True when a next page is likely available (last fetch returned a full page). */
  hasNextPage: boolean;
  /** True when there's a previous page (i.e. currentPage > 1). */
  hasPrevPage: boolean;
  /** True when the server reported zero items (vs. still loading). */
  isEmpty: boolean;
  refetch: () => void;
  nextPage: () => void;
  prevPage: () => void;
  setPageSize: (size: number) => void;
}

/**
 * Prev/next pagination counterpart to `useInfiniteAccumulator`. Tracks a
 * 1-based `currentPage` and translates it into `skip`/`top` for the
 * underlying list query. Resets to page 1 whenever `resetKey` changes
 * (filters, sort, staticArgs, etc.). Items are NOT accumulated across pages —
 * the view shows exactly the current page.
 *
 * Deliberately does NOT compute a total/pageCount. The "is there a next
 * page?" signal is heuristic: if the last fetch returned a full page worth of
 * rows, assume there's more. The first partial page disables "next". This
 * keeps the backend contract small (no count query required).
 */
export const usePaginatedList = <THook extends UseListQueryHook, TItem>({
  useListQuery,
  queryArgs,
  extractItems,
  defaultPageSize,
  resetKey,
  skip,
}: UsePaginatedListOptions<THook, TItem>): UsePaginatedListResult<TItem> => {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(defaultPageSize);
  // Remember the row count from the latest successful fetch so the "next"
  // affordance doesn't flicker while a refetch is mid-flight.
  const [lastFetchedCount, setLastFetchedCount] = useState<number | undefined>(undefined);

  const prevResetKeyRef = useRef(resetKey);
  if (prevResetKeyRef.current !== resetKey) {
    prevResetKeyRef.current = resetKey;
    setCurrentPage(1);
    setLastFetchedCount(undefined);
  }

  // Resync if the consumer's default page size changes between renders.
  const prevDefaultRef = useRef(defaultPageSize);
  if (prevDefaultRef.current !== defaultPageSize) {
    prevDefaultRef.current = defaultPageSize;
    setPageSizeState(defaultPageSize);
    setCurrentPage(1);
  }

  const argsWithPagination = { ...queryArgs, top: pageSize, skip: (currentPage - 1) * pageSize };
  const queryResult = useListQuery(argsWithPagination, { skip }) as UseQueryResult<ListResponseOf<THook>>;

  const items = queryResult.data ? extractItems(queryResult.data as NonNullable<ListResponseOf<THook>>) : [];

  useEffect(() => {
    if (!queryResult.data) return;
    setLastFetchedCount(items.length);
    // `items` is stable across renders only when the query is — depending on
    // `queryResult.data` is enough to track when a fresh page lands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryResult.data]);

  const nextPage = useCallback(() => {
    setCurrentPage((p) => p + 1);
  }, []);

  const prevPage = useCallback(() => {
    setCurrentPage((p) => Math.max(1, p - 1));
  }, []);

  const setPageSize = useCallback(
    (size: number) => {
      if (size <= 0 || size === pageSize) return;
      setPageSizeState(size);
      setCurrentPage(1);
    },
    [pageSize],
  );

  const isLoading = queryResult.isLoading;
  const isRefetching = !queryResult.isLoading && queryResult.isFetching;
  const isEmpty =
    !queryResult.isLoading &&
    !queryResult.isFetching &&
    !queryResult.isError &&
    items.length === 0 &&
    currentPage === 1;

  // "Next" is enabled when the most recent settled fetch returned a full page.
  // While a refetch is in flight we keep the previous value to avoid the
  // button flickering disabled→enabled→disabled.
  const referenceCount = lastFetchedCount ?? items.length;
  const hasNextPage = referenceCount >= pageSize;
  const hasPrevPage = currentPage > 1;

  return {
    items,
    isLoading,
    isRefetching,
    isError: queryResult.isError,
    error: queryResult.error,
    pageSize,
    hasNextPage,
    hasPrevPage,
    isEmpty,
    refetch: queryResult.refetch as () => void,
    nextPage,
    prevPage,
    setPageSize,
  };
};
