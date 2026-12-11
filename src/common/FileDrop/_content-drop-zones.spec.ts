// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useAnnounceContentDropZone, useIsAnyContentDropZoneMounted } from './content-drop-zones';

describe('content drop zones', () => {
  it('one is on screen for as long as a host that takes drops is mounted', () => {
    const reader = renderHook(() => useIsAnyContentDropZoneMounted());
    expect(reader.result.current).toBe(false);

    const browser = renderHook((takesDrops: boolean) => useAnnounceContentDropZone(takesDrops), {
      initialProps: true,
    });
    const vault = renderHook(() => useAnnounceContentDropZone(true));
    expect(reader.result.current).toBe(true);

    browser.rerender(false);
    expect(reader.result.current).toBe(true);

    vault.unmount();
    expect(reader.result.current).toBe(false);
  });
});
