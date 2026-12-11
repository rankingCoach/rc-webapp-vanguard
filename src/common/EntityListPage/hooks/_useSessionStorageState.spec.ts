// @vitest-environment jsdom

import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useSessionStorageState } from './useSessionStorageState';

describe('useSessionStorageState', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('returns default value when nothing stored', async () => {
    const { result } = renderHook(() => useSessionStorageState('session.key', { count: 0 }));
    await waitFor(() => {
      expect(result.current[0]).toEqual({ count: 0 });
    });
  });

  it('reads existing value from session storage', async () => {
    window.sessionStorage.setItem('session.key', JSON.stringify({ count: 5 }));
    const { result } = renderHook(() => useSessionStorageState<{ count: number }>('session.key', { count: 0 }));
    await waitFor(() => {
      expect(result.current[0]).toEqual({ count: 5 });
    });
  });

  it('persists writes', async () => {
    const { result } = renderHook(() => useSessionStorageState('session.key', 'initial'));
    await waitFor(() => {
      expect(result.current[0]).toBe('initial');
    });
    act(() => {
      result.current[1]('updated');
    });
    await waitFor(() => {
      expect(window.sessionStorage.getItem('session.key')).toBe(JSON.stringify('updated'));
    });
  });

  it('recovers from corrupt JSON gracefully', async () => {
    window.sessionStorage.setItem('session.key', 'garbage{}');
    const { result } = renderHook(() => useSessionStorageState('session.key', 'fallback'));
    await waitFor(() => {
      expect(result.current[0]).toBe('fallback');
    });
  });
});
