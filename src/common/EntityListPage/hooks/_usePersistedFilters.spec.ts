// @vitest-environment jsdom

import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SortState } from '../types';
import { usePersistedFilters } from './usePersistedFilters';

const DEFAULT_SORT: SortState = { key: 'id', direction: 'asc' };

describe('usePersistedFilters', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('starts with default values', async () => {
    const { result } = renderHook(() =>
      usePersistedFilters({ storageKey: 'test.persisted.default', defaultSort: DEFAULT_SORT }),
    );
    await waitFor(() => {
      expect(result.current.globalSearch).toBe('');
      expect(result.current.columnSearches).toEqual({});
      expect(result.current.sort).toEqual(DEFAULT_SORT);
    });
  });

  it('setGlobalSearch sanitizes leading whitespace', async () => {
    const { result } = renderHook(() =>
      usePersistedFilters({ storageKey: 'test.persisted.global', defaultSort: DEFAULT_SORT }),
    );
    act(() => {
      result.current.setGlobalSearch('   hello');
    });
    await waitFor(() => {
      expect(result.current.globalSearch).toBe('hello');
    });
  });

  it('setColumnSearch adds the column', async () => {
    const { result } = renderHook(() =>
      usePersistedFilters({ storageKey: 'test.persisted.col', defaultSort: DEFAULT_SORT }),
    );
    act(() => {
      result.current.setColumnSearch('name', 'foo');
    });
    await waitFor(() => {
      expect(result.current.columnSearches).toEqual({ name: 'foo' });
    });
  });

  it('setColumnSearch removes key when value goes empty', async () => {
    const { result } = renderHook(() =>
      usePersistedFilters({ storageKey: 'test.persisted.col.empty', defaultSort: DEFAULT_SORT }),
    );
    act(() => {
      result.current.setColumnSearch('name', 'foo');
    });
    await waitFor(() => {
      expect(result.current.columnSearches).toEqual({ name: 'foo' });
    });
    act(() => {
      result.current.setColumnSearch('name', '');
    });
    await waitFor(() => {
      expect(result.current.columnSearches).toEqual({});
    });
  });

  it('toggleSort flips direction on same key', async () => {
    const { result } = renderHook(() =>
      usePersistedFilters({ storageKey: 'test.persisted.toggle', defaultSort: { key: 'name', direction: 'asc' } }),
    );
    act(() => {
      result.current.toggleSort('name');
    });
    await waitFor(() => {
      expect(result.current.sort).toEqual({ key: 'name', direction: 'desc' });
    });
    act(() => {
      result.current.toggleSort('name');
    });
    await waitFor(() => {
      expect(result.current.sort).toEqual({ key: 'name', direction: 'asc' });
    });
  });

  it('toggleSort resets to asc on new key', async () => {
    const { result } = renderHook(() =>
      usePersistedFilters({ storageKey: 'test.persisted.newkey', defaultSort: { key: 'name', direction: 'desc' } }),
    );
    act(() => {
      result.current.toggleSort('budget');
    });
    await waitFor(() => {
      expect(result.current.sort).toEqual({ key: 'budget', direction: 'asc' });
    });
  });

  it('clearAllSearches resets globalSearch and columnSearches', async () => {
    const { result } = renderHook(() =>
      usePersistedFilters({ storageKey: 'test.persisted.clear', defaultSort: DEFAULT_SORT }),
    );
    act(() => {
      result.current.setGlobalSearch('hello');
      result.current.setColumnSearch('name', 'foo');
    });
    await waitFor(() => {
      expect(result.current.globalSearch).toBe('hello');
      expect(result.current.columnSearches).toEqual({ name: 'foo' });
    });
    act(() => {
      result.current.clearAllSearches();
    });
    await waitFor(() => {
      expect(result.current.globalSearch).toBe('');
      expect(result.current.columnSearches).toEqual({});
    });
  });
});
