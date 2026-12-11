import { useCallback, useMemo } from 'react';
import { useDebouncedValue } from './hooks/useDebouncedValue';
import { useInfiniteAccumulator } from './hooks/useInfiniteAccumulator';
import { useInfiniteScrollSentinel } from './hooks/useInfiniteScrollSentinel';
import { useLocalStorageState } from './hooks/useLocalStorageState';
import { usePaginatedList } from './hooks/usePaginatedList';
import { usePersistedFilters } from './hooks/usePersistedFilters';
import {
  buildColumnFilters,
  buildColumnSearchesKey,
  buildSearchFilters,
  buildStaticArgsKey,
  combineFilters,
  detectActiveFulltextField,
} from './odata-filters';
import type { ColumnDef, DisplayMode, EntityListConfig, SortState, UseListQueryHook } from './types';

const itemMatchesTerm = <TItem>(item: TItem, accessor: ((item: TItem) => unknown) | undefined, term: string): boolean =>
  String(accessor?.(item) ?? '')
    .toLowerCase()
    .includes(term);

const compareByAccessor = <TItem>(a: TItem, b: TItem, accessor: (item: TItem) => unknown): number => {
  const aValue = accessor(a);
  const bValue = accessor(b);
  if (typeof aValue === 'number' && typeof bValue === 'number') return aValue - bValue;
  return String(aValue ?? '').localeCompare(String(bValue ?? ''), undefined, { numeric: true });
};

const filterAndSortClientSide = <TItem>(
  items: TItem[],
  columns: ColumnDef<TItem>[],
  searchFields: { field: string }[],
  globalSearch: string,
  columnSearches: Record<string, string>,
  sort: SortState,
): TItem[] => {
  let result = items;

  const global = globalSearch.trim().toLowerCase();
  if (global) {
    result = result.filter((item) =>
      searchFields.some((sf) => {
        const column = columns.find((c) => c.key === sf.field);
        return itemMatchesTerm(item, column?.accessor, global);
      }),
    );
  }

  for (const [key, rawValue] of Object.entries(columnSearches)) {
    const term = rawValue.trim().toLowerCase();
    if (!term) continue;
    const column = columns.find((c) => c.key === key);
    if (!column?.accessor) continue;
    result = result.filter((item) => itemMatchesTerm(item, column.accessor, term));
  }

  // Mirror EntityListTableHeader, which emits `sortField ?? key` as the active sort key.
  const sortColumn = sort.key ? columns.find((c) => (c.sortField ?? c.key) === sort.key) : undefined;
  if (sortColumn?.accessor) {
    const direction = sort.direction === 'desc' ? -1 : 1;
    const accessor = sortColumn.accessor;
    result = [...result].sort((a, b) => compareByAccessor(a, b, accessor) * direction);
  }

  return result;
};

export const useEntityList = <THook extends UseListQueryHook, TItem>(config: EntityListConfig<THook, TItem>) => {
  const {
    id,
    useListQuery,
    extractItems,
    searchFields,
    buildSearchFilter: customSearchBuilder,
    sortOptions,
    defaultSort,
    pageSize = 50,
    staticArgs,
    skip: skipQuery,
    layoutStorageKey,
    filterStorageKey,
    defaultDisplayMode,
    debounceMs = 350,
    clientFilter = false,
  } = config;

  const noOp = useCallback(() => {}, []);

  const storageKey = layoutStorageKey ?? `entityList.${id}.layout`;
  const filtersStorageKey = filterStorageKey ?? `entityList.${id}.filters`;
  const defaultMode: DisplayMode = defaultDisplayMode ?? 'table';
  const [storedDisplayMode, setDisplayMode] = useLocalStorageState<DisplayMode>(storageKey, defaultMode);
  // `gridOnly` locks the list to the card grid (the toggle is hidden) — ignore any stored table preference.
  const displayMode: DisplayMode = config.gridOnly && config.gridCard ? 'grid' : storedDisplayMode;

  const defaultSortValue: SortState =
    defaultSort ??
    (sortOptions.length > 0 ? { key: sortOptions[0].key, direction: 'asc' } : { key: '', direction: 'asc' });

  const filters = usePersistedFilters({
    storageKey: filtersStorageKey,
    defaultSort: defaultSortValue,
  });

  const debouncedGlobalSearch = useDebouncedValue(filters.globalSearch.trim(), debounceMs);
  const debouncedColumnSearches = useDebouncedValue(filters.columnSearches, debounceMs);
  const debouncedSort = useDebouncedValue(filters.sort, debounceMs);

  const staticArgsKey = useMemo(
    () => buildStaticArgsKey(staticArgs as Record<string, unknown> | undefined),
    [staticArgs],
  );
  const columnSearchesKey = useMemo(() => buildColumnSearchesKey(debouncedColumnSearches), [debouncedColumnSearches]);
  const resetKey = useMemo(
    () =>
      // In clientFilter mode search/sort never hit the query, so they must not
      // trigger a re-fetch — only staticArgs (e.g. fetchVersion) drives a reset.
      clientFilter
        ? staticArgsKey
        : [debouncedGlobalSearch, columnSearchesKey, debouncedSort.key, debouncedSort.direction, staticArgsKey].join(
            '|',
          ),
    [clientFilter, debouncedGlobalSearch, columnSearchesKey, debouncedSort.key, debouncedSort.direction, staticArgsKey],
  );

  // clientFilter mode filters + sorts locally, so it sends only the caller's
  // static filters and never rebuilds on a keystroke (deps: staticArgs only).
  const clientQueryArgs = useMemo(() => {
    const staticFilters = (staticArgs as { filters?: string } | undefined)?.filters;
    return { ...staticArgs, filters: staticFilters };
  }, [staticArgs]);

  const serverQueryArgs = useMemo(() => {
    const globalFilter = buildSearchFilters(debouncedGlobalSearch, searchFields, customSearchBuilder);
    const colFilter = displayMode === 'table' ? buildColumnFilters(debouncedColumnSearches, config.columns) : undefined;
    const staticFilters = (staticArgs as { filters?: string } | undefined)?.filters;
    const odataFilters = combineFilters(staticFilters, globalFilter, colFilter);

    const activeFulltextField = detectActiveFulltextField(
      debouncedGlobalSearch,
      searchFields,
      debouncedColumnSearches,
      config.columns,
      displayMode,
    );
    const orderBy = activeFulltextField
      ? `${activeFulltextField}Score desc, id asc`
      : debouncedSort.key
        ? debouncedSort.key === 'id'
          ? `${debouncedSort.key} ${debouncedSort.direction}`
          : `${debouncedSort.key} ${debouncedSort.direction}, id asc`
        : 'id asc';

    return {
      ...staticArgs,
      filters: odataFilters,
      orderBy,
    };
  }, [
    debouncedGlobalSearch,
    debouncedColumnSearches,
    debouncedSort.key,
    debouncedSort.direction,
    staticArgs,
    searchFields,
    customSearchBuilder,
    displayMode,
    config.columns,
  ]);

  const queryArgs = clientFilter ? clientQueryArgs : serverQueryArgs;

  const paginationMode = config.pagination?.mode ?? 'infinite';
  const isPrevNext = paginationMode === 'prev-next';

  // For prev-next mode, prefer the pagination-specific `defaultPageSize` so the
  // selector dropdown starts at the right value. Falls back to the top-level
  // `pageSize` for backwards compatibility.
  const paginationDefaultPageSize = isPrevNext
    ? ((config.pagination as { defaultPageSize?: number }).defaultPageSize ?? pageSize)
    : pageSize;
  const pageSizeOptions = isPrevNext
    ? ((config.pagination as { pageSizeOptions?: number[] }).pageSizeOptions ?? [])
    : [];

  // We call BOTH hooks unconditionally to keep React's hook order stable
  // (rules-of-hooks), but only one is wired to the network — the other gets
  // `skip: true` and is otherwise inert. Reviewers: do NOT try to "optimize"
  // by conditionalizing one of these calls; it'll break on every mode flip.
  const accumulator = useInfiniteAccumulator<THook, TItem>({
    useListQuery,
    queryArgs,
    extractItems,
    pageSize,
    resetKey,
    skip: skipQuery || isPrevNext,
  });

  const paginated = usePaginatedList<THook, TItem>({
    useListQuery,
    queryArgs,
    extractItems,
    defaultPageSize: paginationDefaultPageSize,
    resetKey,
    skip: skipQuery || !isPrevNext,
  });

  const sentinelRef = useInfiniteScrollSentinel(accumulator.loadMore);

  const hasColumnSearches = Object.values(debouncedColumnSearches).some((v) => v.trim().length > 0);
  const isSearchActive = debouncedGlobalSearch.length > 0 || (displayMode === 'table' && hasColumnSearches);

  // clientFilter mode: the query returned the full set; filter + sort it here.
  const clientItems = useMemo(() => {
    if (!clientFilter) return accumulator.items;
    return filterAndSortClientSide(
      accumulator.items,
      config.columns,
      searchFields,
      debouncedGlobalSearch,
      displayMode === 'table' ? debouncedColumnSearches : {},
      debouncedSort,
    );
  }, [
    clientFilter,
    accumulator.items,
    config.columns,
    searchFields,
    debouncedGlobalSearch,
    debouncedColumnSearches,
    displayMode,
    debouncedSort,
  ]);

  if (isPrevNext) {
    return {
      items: paginated.items,
      isLoading: paginated.isLoading,
      isRefetching: paginated.isRefetching,
      // prev-next mode shows a table-wide skeleton during page changes via
      // `isRefetching`, so we deliberately don't surface `isFetchingMore`
      // here — otherwise EntityListBody would stack a second set of "loading
      // more" rows below the skeleton table.
      isFetchingMore: false,
      isError: paginated.isError,
      error: paginated.error,
      hasMore: false,
      isEmpty: paginated.isEmpty,
      isSearchActive,

      refetch: paginated.refetch,
      loadMore: () => {},

      globalSearch: filters.globalSearch,
      setGlobalSearch: filters.setGlobalSearch,
      columnSearches: filters.columnSearches,
      setColumnSearch: filters.setColumnSearch,
      clearAllSearches: filters.clearAllSearches,

      sort: filters.sort,
      setSort: filters.setSort,
      toggleSort: filters.toggleSort,

      displayMode,
      setDisplayMode,

      sentinelRef,

      // Pager-only fields. Read by EntityListPage when pagination.mode === "prev-next".
      paginationMode: 'prev-next' as const,
      pageSize: paginated.pageSize,
      pageSizeOptions,
      hasNextPage: paginated.hasNextPage,
      hasPrevPage: paginated.hasPrevPage,
      nextPage: paginated.nextPage,
      prevPage: paginated.prevPage,
      setPageSize: paginated.setPageSize,
    };
  }

  return {
    items: clientItems,
    isLoading: accumulator.isLoading,
    isRefetching: accumulator.isRefetching,
    // clientFilter fetches a single full page — no "load more".
    isFetchingMore: clientFilter ? false : accumulator.isFetchingMore,
    isError: accumulator.isError,
    error: accumulator.error,
    hasMore: clientFilter ? false : accumulator.hasMore,
    // In clientFilter mode isEmpty must reflect the DISPLAYED items so that
    // "no results" shows when a search filters everything out.
    isEmpty: clientFilter
      ? !accumulator.isLoading && !accumulator.isRefetching && !accumulator.isError && clientItems.length === 0
      : accumulator.isEmpty,
    isSearchActive,

    refetch: accumulator.refetch,
    loadMore: clientFilter ? noOp : accumulator.loadMore,

    globalSearch: filters.globalSearch,
    setGlobalSearch: filters.setGlobalSearch,
    columnSearches: filters.columnSearches,
    setColumnSearch: filters.setColumnSearch,
    clearAllSearches: filters.clearAllSearches,

    sort: filters.sort,
    setSort: filters.setSort,
    toggleSort: filters.toggleSort,

    displayMode,
    setDisplayMode,

    sentinelRef,

    paginationMode: 'infinite' as const,
    pageSize,
    pageSizeOptions: [] as number[],
    hasNextPage: false,
    hasPrevPage: false,
    nextPage: () => {},
    prevPage: () => {},
    setPageSize: () => {},
  };
};
