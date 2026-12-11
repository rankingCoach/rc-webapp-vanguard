// @vitest-environment jsdom

import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useLocalStorageState } from './useLocalStorageState';

describe('useLocalStorageState', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('returns default value when nothing stored', async () => {
    const { result } = renderHook(() => useLocalStorageState('test.key', 'default'));
    await waitFor(() => {
      expect(result.current[0]).toBe('default');
    });
  });

  it('reads existing value from storage', async () => {
    window.localStorage.setItem('test.key', JSON.stringify('stored-value'));
    const { result } = renderHook(() => useLocalStorageState<string>('test.key', 'default'));
    await waitFor(() => {
      expect(result.current[0]).toBe('stored-value');
    });
  });

  it('persists writes to localStorage', async () => {
    const { result } = renderHook(() => useLocalStorageState<string>('test.key', 'default'));
    await waitFor(() => {
      expect(result.current[0]).toBe('default');
    });
    act(() => {
      result.current[1]('new-value');
    });
    await waitFor(() => {
      expect(window.localStorage.getItem('test.key')).toBe(JSON.stringify('new-value'));
    });
  });

  it('recovers from corrupt JSON gracefully', async () => {
    window.localStorage.setItem('test.key', '{not valid json');
    const { result } = renderHook(() => useLocalStorageState('test.key', 'fallback'));
    await waitFor(() => {
      expect(result.current[0]).toBe('fallback');
    });
  });
});
