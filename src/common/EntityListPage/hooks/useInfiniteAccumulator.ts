import { useCallback, useEffect, useRef, useState } from 'react';
import type { ListResponseOf, UseListQueryHook, UseQueryResult } from '../types';

interface UseInfiniteAccumulatorOptions<THook extends UseListQueryHook, TItem> {
  useListQuery: THook;

  queryArgs: any;
  extractItems: (data: NonNullable<ListResponseOf<THook>>) => TItem[];
  pageSize: number;
  resetKey: string;
  skip?: boolean;
}

export interface UseInfiniteAccumulatorResult<TItem, TResponse = unknown> {
  items: TItem[];
  /**
   * The most recently settled page response, unchanged. `items` covers the rows; this is here for the values a
   * list endpoint carries NEXT to its rows — e.g. the projects list naming the account's current project — which
   * no per-row accumulation can reach.
   */
  latestPageResponse: TResponse | undefined;
  isLoading: boolean;
  isRefetching: boolean;
  isFetchingMore: boolean;
  isError: boolean;
  error: unknown;
  hasMore: boolean;
  isEmpty: boolean;
  refetch: () => void;
  loadMore: () => void;
}

export const useInfiniteAccumulator = <THook extends UseListQueryHook, TItem>({
  useListQuery,
  queryArgs,
  extractItems,
  pageSize,
  resetKey,
  skip,
}: UseInfiniteAccumulatorOptions<THook, TItem>): UseInfiniteAccumulatorResult<TItem, ListResponseOf<THook>> => {
  const [accumulatedItems, setAccumulatedItems] = useState<TItem[]>([]);
  const [currentSkip, setCurrentSkip] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const generationRef = useRef(0);
  const warnedUnstableExtractRef = useRef(false);

  const prevResetKeyRef = useRef(resetKey);
  if (prevResetKeyRef.current !== resetKey) {
    prevResetKeyRef.current = resetKey;
    generationRef.current += 1;
    setAccumulatedItems([]);
    setCurrentSkip(0);
    setHasMore(false);
    warnedUnstableExtractRef.current = false;
  }

  const argsWithPagination = { ...queryArgs, top: pageSize, skip: currentSkip };
  const queryResult = useListQuery(argsWithPagination, {
    skip,
  }) as UseQueryResult<ListResponseOf<THook>>;

  const prevDataRef = useRef<ListResponseOf<THook> | undefined>(undefined);
  const prevExtractItemsRef = useRef(extractItems);

  useEffect(() => {
    if (!queryResult.data) return;
    const dataChanged = queryResult.data !== prevDataRef.current;
    const extractChanged = extractItems !== prevExtractItemsRef.current;
    if (!dataChanged && !extractChanged) return;

    if (extractChanged && !warnedUnstableExtractRef.current && process.env.NODE_ENV !== 'production') {
      warnedUnstableExtractRef.current = true;

      console.warn(
        '[entity-list] extractItems identity changed between renders. ' +
          'Wrap it in useCallback or define it at module scope to avoid ' +
          'pagination resets and re-renders.',
      );
    }

    prevDataRef.current = queryResult.data;
    prevExtractItemsRef.current = extractItems;
    const capturedGeneration = generationRef.current;
    const newItems = extractItems(queryResult.data as NonNullable<ListResponseOf<THook>>);

    setAccumulatedItems((prev) => {
      if (capturedGeneration !== generationRef.current) return prev;
      if (extractChanged) return newItems;
      if (currentSkip === 0) return newItems;
      return [...prev, ...newItems];
    });

    setHasMore(newItems.length >= pageSize);
  }, [queryResult.data, extractItems, currentSkip, pageSize]);

  useEffect(() => {
    if (queryResult.isError) setHasMore(false);
  }, [queryResult.isError]);

  const loadMore = useCallback(() => {
    if (!hasMore || queryResult.isFetching) return;
    setCurrentSkip((prev) => prev + pageSize);
  }, [hasMore, queryResult.isFetching, pageSize]);

  const isLoading = queryResult.isLoading && currentSkip === 0;
  const isRefetching = queryResult.isFetching && currentSkip === 0 && !queryResult.isLoading;
  const isFetchingMore = queryResult.isFetching && currentSkip > 0;
  const isEmpty =
    !queryResult.isLoading && !queryResult.isFetching && !queryResult.isError && accumulatedItems.length === 0;

  return {
    items: accumulatedItems,
    latestPageResponse: queryResult.data,
    isLoading,
    isRefetching,
    isFetchingMore,
    isError: queryResult.isError,
    error: queryResult.error,
    hasMore,
    isEmpty,
    refetch: queryResult.refetch as () => void,
    loadMore,
  };
};
