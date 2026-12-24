import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useGoogleMapApiLoader } from './use-google-map-api-loader';

// Hoisted spies shared between the vi.mock factory and the assertions.
const { loaderCtorSpy, loadMock } = vi.hoisted(() => ({
  loaderCtorSpy: vi.fn(),
  loadMock: vi.fn(),
}));

vi.mock('@googlemaps/js-api-loader', () => ({
  Loader: class {
    constructor(options: unknown) {
      loaderCtorSpy(options);
    }
    load = loadMock;
  },
}));

describe('useGoogleMapApiLoader', () => {
  beforeEach(() => {
    localStorage.clear();
    loaderCtorSpy.mockReset();
    // Pending by default so isLoaded stays false unless a test resolves it.
    loadMock.mockReset().mockReturnValue(new Promise(() => undefined));
    delete (window as any).google;
  });

  it('passes the languageCode param through to the Loader', () => {
    renderHook(() => useGoogleMapApiLoader([], 'test-key', 'fr'));

    expect(loaderCtorSpy).toHaveBeenCalledWith({
      id: 'google-map-script',
      apiKey: 'test-key',
      version: 'weekly',
      libraries: ['places', 'marker'],
      language: 'fr',
      region: 'US',
      mapIds: [],
      nonce: '',
      authReferrerPolicy: 'origin',
    });
  });

  it("defaults to 'en' when no languageCode is given", () => {
    renderHook(() => useGoogleMapApiLoader([], 'test-key'));

    expect(loaderCtorSpy.mock.calls[0][0]).toMatchObject({ language: 'en' });
  });

  it("defaults to 'en' when languageCode is an empty string", () => {
    renderHook(() => useGoogleMapApiLoader([], 'test-key', ''));

    expect(loaderCtorSpy.mock.calls[0][0]).toMatchObject({ language: 'en' });
  });

  it('ignores app-level state: a userService localStorage entry does not influence the language', () => {
    localStorage.setItem('userService', JSON.stringify({ languageCode: 'de' }));

    renderHook(() => useGoogleMapApiLoader([], 'test-key'));

    expect(loaderCtorSpy.mock.calls[0][0]).toMatchObject({ language: 'en' });
  });

  it('does nothing while enabled=false, then loads once enabled flips to true', async () => {
    loadMock.mockResolvedValue(undefined);

    const { result, rerender } = renderHook(
      ({ enabled }) => useGoogleMapApiLoader([], 'test-key', undefined, enabled),
      { initialProps: { enabled: false } },
    );

    expect(loaderCtorSpy).not.toHaveBeenCalled();
    expect(result.current.isLoaded).toBe(false);

    rerender({ enabled: true });

    expect(loaderCtorSpy).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(result.current.isLoaded).toBe(true));
  });

  it('reports loaded immediately without constructing a Loader when the script is already present', async () => {
    (window as any).google = { maps: { version: '3.58' } };

    const { result } = renderHook(() => useGoogleMapApiLoader([], 'test-key'));

    await waitFor(() => expect(result.current.isLoaded).toBe(true));
    expect(loaderCtorSpy).not.toHaveBeenCalled();
  });

  it('degrades a constructor options-mismatch throw to loadError instead of crashing the render', async () => {
    const boom = new Error('Loader must not be called again with different options');
    loaderCtorSpy.mockImplementation(() => {
      throw boom;
    });

    const { result } = renderHook(() => useGoogleMapApiLoader([], 'test-key'));

    await waitFor(() => expect(result.current.loadError).toBe(boom));
    expect(result.current.isLoaded).toBe(false);
  });

  it('surfaces a load() rejection as loadError', async () => {
    const boom = new Error('script failed');
    loadMock.mockRejectedValue(boom);

    const { result } = renderHook(() => useGoogleMapApiLoader([], 'test-key'));

    await waitFor(() => expect(result.current.loadError).toBe(boom));
  });

  describe('MooTools window.Event', () => {
    type FakeEventConstructor = (() => void) & { Keys?: Record<string, number> };
    const fakeEventConstructor = (): FakeEventConstructor => () => undefined;
    const keys = { enter: 13 };
    let jsdomEvent: typeof window.Event;
    let nativeEvent: FakeEventConstructor;
    let mooToolsEvent: FakeEventConstructor;

    const installMooTools = (): void => {
      (window as any).Browser = { Event: nativeEvent };
      (window as any).Event = mooToolsEvent;
    };

    beforeEach(() => {
      jsdomEvent = window.Event;
      nativeEvent = fakeEventConstructor();
      mooToolsEvent = Object.assign(fakeEventConstructor(), { Keys: keys });
    });

    afterEach(() => {
      window.Event = jsdomEvent;
      delete (window as any).Browser;
    });

    it('restores the native Event, keeping its Keys, before the Loader is constructed', () => {
      let eventAtLoaderConstruction: unknown;
      loaderCtorSpy.mockImplementation(() => {
        eventAtLoaderConstruction = window.Event;
      });
      installMooTools();

      renderHook(() => useGoogleMapApiLoader([], 'test-key'));

      expect(window.Event).toBe(nativeEvent);
      expect(nativeEvent.Keys).toBe(keys);
      expect(eventAtLoaderConstruction).toBe(nativeEvent);
    });

    it('restores the native Event when the script is already loaded', () => {
      (window as any).google = { maps: { version: '3.58' } };
      installMooTools();

      renderHook(() => useGoogleMapApiLoader([], 'test-key'));

      expect(window.Event).toBe(nativeEvent);
      expect(nativeEvent.Keys).toBe(keys);
      expect(loaderCtorSpy).not.toHaveBeenCalled();
    });

    it('leaves window.Event alone while enabled=false, then restores it once enabled', () => {
      installMooTools();

      const { rerender } = renderHook(({ enabled }) => useGoogleMapApiLoader([], 'test-key', undefined, enabled), {
        initialProps: { enabled: false },
      });

      expect(window.Event).toBe(mooToolsEvent);
      expect(nativeEvent.Keys).toBeUndefined();

      rerender({ enabled: true });

      expect(window.Event).toBe(nativeEvent);
    });

    it('leaves window.Event unchanged without MooTools', () => {
      expect(() => renderHook(() => useGoogleMapApiLoader([], 'test-key'))).not.toThrow();

      expect(window.Event).toBe(jsdomEvent);
    });

    it('writes no Keys when window.Event already is the native constructor', () => {
      (window as any).Browser = { Event: nativeEvent };
      (window as any).Event = nativeEvent;

      renderHook(() => useGoogleMapApiLoader([], 'test-key'));

      expect(window.Event).toBe(nativeEvent);
      expect('Keys' in nativeEvent).toBe(false);
    });

    it('is idempotent across rerenders and a second mount', () => {
      installMooTools();

      const { rerender } = renderHook(() => useGoogleMapApiLoader([], 'test-key'));
      rerender();
      expect(() => renderHook(() => useGoogleMapApiLoader([], 'test-key'))).not.toThrow();

      expect(window.Event).toBe(nativeEvent);
      expect(nativeEvent.Keys).toBe(keys);
    });
  });
});
