import { useCallback, useEffect } from 'react';
import { sanitizeColumnSearches, sanitizeSearchInput } from '../odata-filters';
import type { SortState } from '../types';
import { useLocalStorageState } from './useLocalStorageState';

interface UsePersistedFiltersOptions {
  storageKey: string;
  defaultSort: SortState;
}

interface PersistedFiltersState {
  globalSearch: string;
  columnSearches: Record<string, string>;
  sort: SortState;
}

export interface UsePersistedFiltersResult {
  globalSearch: string;
  setGlobalSearch: (value: string) => void;
  columnSearches: Record<string, string>;
  setColumnSearch: (key: string, value: string) => void;
  sort: SortState;
  setSort: (sort: SortState) => void;
  toggleSort: (columnKey: string) => void;
  clearAllSearches: () => void;
}

export const usePersistedFilters = ({
  storageKey,
  defaultSort,
}: UsePersistedFiltersOptions): UsePersistedFiltersResult => {
  const [persistedFilters, setPersistedFilters] = useLocalStorageState<PersistedFiltersState>(storageKey, {
    globalSearch: '',
    columnSearches: {},
    sort: defaultSort,
  });

  const sanitize = useCallback(
    (filters: PersistedFiltersState): PersistedFiltersState => ({
      globalSearch: sanitizeSearchInput(filters.globalSearch),
      columnSearches: sanitizeColumnSearches(filters.columnSearches),
      sort: filters.sort,
    }),
    [],
  );

  useEffect(() => {
    const sanitized = sanitize(persistedFilters);
    const sanitizedColumnsKey = Object.keys(sanitized.columnSearches)
      .sort()
      .map((k) => `${k}=${sanitized.columnSearches[k]}`)
      .join('&');
    const currentColumnsKey = Object.keys(persistedFilters.columnSearches)
      .sort()
      .map((k) => `${k}=${persistedFilters.columnSearches[k]}`)
      .join('&');

    const hasChanges =
      sanitized.globalSearch !== persistedFilters.globalSearch ||
      sanitized.sort.key !== persistedFilters.sort.key ||
      sanitized.sort.direction !== persistedFilters.sort.direction ||
      sanitizedColumnsKey !== currentColumnsKey;

    if (hasChanges) setPersistedFilters(sanitized);
  }, [persistedFilters, sanitize, setPersistedFilters]);

  const setGlobalSearch = useCallback(
    (value: string) => {
      setPersistedFilters((prev) => ({
        ...prev,
        globalSearch: sanitizeSearchInput(value),
      }));
    },
    [setPersistedFilters],
  );

  const setColumnSearch = useCallback(
    (columnKey: string, value: string) => {
      const sanitizedValue = sanitizeSearchInput(value);
      setPersistedFilters((prev) => {
        if (sanitizedValue) {
          return {
            ...prev,
            columnSearches: {
              ...prev.columnSearches,
              [columnKey]: sanitizedValue,
            },
          };
        }
        const { [columnKey]: _removed, ...rest } = prev.columnSearches;
        return { ...prev, columnSearches: rest };
      });
    },
    [setPersistedFilters],
  );

  const setSort = useCallback(
    (newSort: SortState) => {
      setPersistedFilters((prev) => ({ ...prev, sort: newSort }));
    },
    [setPersistedFilters],
  );

  const toggleSort = useCallback(
    (columnKey: string) => {
      setPersistedFilters((prev) => {
        const prevSort = prev.sort;
        const newSort: SortState =
          prevSort.key === columnKey
            ? {
                key: columnKey,
                direction: prevSort.direction === 'asc' ? 'desc' : 'asc',
              }
            : { key: columnKey, direction: 'asc' };
        return { ...prev, sort: newSort };
      });
    },
    [setPersistedFilters],
  );

  const clearAllSearches = useCallback(() => {
    setPersistedFilters((prev) => ({
      ...prev,
      globalSearch: '',
      columnSearches: {},
    }));
  }, [setPersistedFilters]);

  return {
    globalSearch: persistedFilters.globalSearch,
    setGlobalSearch,
    columnSearches: persistedFilters.columnSearches,
    setColumnSearch,
    sort: persistedFilters.sort,
    setSort,
    toggleSort,
    clearAllSearches,
  };
};
