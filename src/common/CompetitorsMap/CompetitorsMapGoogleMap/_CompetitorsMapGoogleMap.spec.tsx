import '@testing-library/jest-dom/vitest';
import { act, cleanup, render } from '@testing-library/react';
import { panToOffset } from '@vanguard/GoogleMaps';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  createCompetitorsMapTestStore,
  CompetitorsMapTestProvider as Provider,
} from '../_test/competitors-map-test-store';
import { CompetitorsMapSlice } from '../CompetitorsMap.slice';
import { CompetitorsMapGoogleMap } from './CompetitorsMapGoogleMap';

const { listeners, remove, map, mapOptions, mapIdReceived, googleMapApi } = vi.hoisted(() => {
  const listeners: Record<string, () => void> = {};
  const remove = vi.fn();
  return {
    listeners,
    remove,
    mapOptions: vi.fn(),
    mapIdReceived: vi.fn(),
    googleMapApi: { isLoaded: true, languageCode: 'en', loadError: undefined as Error | undefined },
    map: {
      fitBounds: vi.fn(),
      getDiv: vi.fn(),
      addListener: vi.fn((event: string, callback: () => void) => {
        listeners[event] = callback;
        return { remove };
      }),
    },
  };
});

vi.mock('@vanguard/GoogleMaps', async (importOriginal) => {
  const { useEffect } = await import('react');
  return {
    ...(await importOriginal<typeof import('@vanguard/GoogleMaps')>()),
    GoogleMaps: ({
      onLoad,
      options,
      mapId,
    }: { onLoad: (map: unknown) => void; options: google.maps.MapOptions; mapId?: string }) => {
      mapIdReceived(mapId);
      mapOptions(options);
      useEffect(() => onLoad(map), [onLoad]);
      return null;
    },
    panToOffset: vi.fn(),
  };
});
vi.mock('@vanguard/Render/Render', () => ({ Render: () => null }));

it('omits map controls and interaction listeners in email renders', () => {
  const store = createCompetitorsMapTestStore();
  render(
    <Provider store={store}>
      <CompetitorsMapGoogleMap
        competitors={[]}
        isCompetitorsLoading={false}
        rankedBy="Online reputation"
        isEmailRender
      />
    </Provider>,
  );
  expect(mapOptions).toHaveBeenLastCalledWith(
    expect.objectContaining({
      disableDefaultUI: true,
      zoomControl: false,
      fullscreenControl: false,
      keyboardShortcuts: false,
      gestureHandling: 'none',
      clickableIcons: false,
    }),
  );
  expect(map.addListener).not.toHaveBeenCalled();
});
vi.mock('@custom-hooks/use-google-map-api-loader', () => ({
  useGoogleMapApiLoader: () => googleMapApi,
}));
vi.mock('@config/apiKeys', () => ({ APIKEYS: {} }));
vi.mock('./CompetitorsMapMarker/CompetitorsMapMarker', () => ({ CompetitorsMapMarker: () => null }));
vi.mock('./CompetitorsMapRadius/CompetitorsMapRadius', () => ({ CompetitorsMapRadius: () => null }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  googleMapApi.loadError = undefined;
});

it.each([
  { googleMaps: undefined, expected: 'DEMO_MAP_ID' },
  { googleMaps: { apiKey: 'key-1' }, expected: 'DEMO_MAP_ID' },
  { googleMaps: { mapId: '' }, expected: 'DEMO_MAP_ID' },
  { googleMaps: { mapId: 'host-map-id' }, expected: 'host-map-id' },
])('passes the correct map id for $googleMaps', ({ googleMaps, expected }) => {
  const view = (
    <Provider store={createCompetitorsMapTestStore()}>
      <CompetitorsMapGoogleMap competitors={[]} isCompetitorsLoading={false} rankedBy="Online reputation" />
    </Provider>
  );

  render(googleMaps ? <VanguardEnvironmentProvider value={{ googleMaps }}>{view}</VanguardEnvironmentProvider> : view);
  expect(mapIdReceived).toHaveBeenLastCalledWith(expected);
});

it('keeps capture busy until fitted map tiles are loaded and the map is idle', () => {
  const bounds = { extend: vi.fn(), isEmpty: () => false };
  vi.stubGlobal('google', {
    maps: {
      LatLngBounds: class {
        extend = bounds.extend;
        isEmpty = bounds.isEmpty;
      },
    },
  });
  const store = createCompetitorsMapTestStore();
  store.dispatch(
    CompetitorsMapSlice.setCompetitors([
      {
        id: 'own',
        index: 0,
        position: 1,
        companyName: 'Business',
        isOwnLocation: true,
        lat: 52,
        lng: 13,
        rating: 4,
        reviewsCount: 10,
      },
    ]),
  );
  const { container } = render(
    <Provider store={store}>
      <CompetitorsMapGoogleMap
        competitors={[]}
        isCompetitorsLoading={false}
        rankedBy="Online reputation"
        isEmailRender
      />
    </Provider>,
  );
  expect(map.fitBounds).toHaveBeenCalledWith(bounds);
  expect(container.firstElementChild).toHaveAttribute('aria-busy', 'true');
  act(() => listeners.tilesloaded());
  expect(container.firstElementChild).toHaveAttribute('aria-busy', 'true');
  act(() => listeners.idle());
  expect(container.firstElementChild).toHaveAttribute('aria-busy', 'false');
  act(() => listeners.bounds_changed());
  expect(container.firstElementChild).toHaveAttribute('aria-busy', 'true');
  act(() => listeners.idle());
  expect(container.firstElementChild).toHaveAttribute('aria-busy', 'true');
  act(() => listeners.tilesloaded());
  expect(container.firstElementChild).toHaveAttribute('aria-busy', 'false');
});

it('fails capture when the Google SDK cannot load', () => {
  googleMapApi.loadError = new Error('SDK blocked');
  const fail = vi.fn();
  const readiness = { fail };
  const store = createCompetitorsMapTestStore();
  render(
    <Provider store={store}>
      <CompetitorsMapGoogleMap
        competitors={[]}
        isCompetitorsLoading={false}
        rankedBy="Online reputation"
        isEmailRender
        imageReadiness={readiness}
      />
    </Provider>,
  );
  expect(fail).toHaveBeenCalledWith('MAP_SDK_LOAD_FAILED');
});

it.each(['click', 'dragstart'])('clears selection and sidebar hover on map %s', (event) => {
  const store = createCompetitorsMapTestStore();
  store.dispatch(CompetitorsMapSlice.setClickedCompetitor({ index: 2 }));
  store.dispatch(CompetitorsMapSlice.setHoveredCompetitor({ index: 2, hovered: true }));
  const { unmount } = render(
    <Provider store={store}>
      <CompetitorsMapGoogleMap competitors={[]} isCompetitorsLoading={false} rankedBy="Online reputation" />
    </Provider>,
  );
  act(() => listeners[event]());
  expect(store.getState().clickedCompetitorIndex).toBe(-1);
  expect(store.getState().hoveredCompetitorIndex).toBe(-1);
  unmount();
  expect(remove).toHaveBeenCalledTimes(2);
});

const rect = (box: { left: number; right: number; top: number; bottom: number }) =>
  ({ ...box, width: box.right - box.left, height: box.bottom - box.top }) as DOMRect;

it.each([
  // Stacked below the map: nothing covered, the pins get the plain padding.
  [
    'stacked below the map',
    { left: 0, right: 700, top: 320, bottom: 700 },
    { left: 0, right: 700, top: 0, bottom: 320 },
    48,
    0,
    true,
  ],
  [
    'floating over the map',
    { left: 24, right: 464, top: 16, bottom: 584 },
    { left: 0, right: 1100, top: 0, bottom: 600 },
    512,
    -232,
    true,
  ],
  // Unchanged pre-stacked behaviour: a 440px floating list covers a 400px map whole, so no spot is clear of it.
  [
    'floating over a narrow map',
    { left: 24, right: 464, top: 16, bottom: 584 },
    { left: 0, right: 400, top: 0, bottom: 600 },
    512,
    -232,
    false,
  ],
])(
  'fits and pans the pins beside a sidebar %s',
  (_, sidebarBox, mapBox, expectedLeftPadding, expectedPanX, pinsClear) => {
    vi.useFakeTimers();
    vi.stubGlobal('google', {
      maps: {
        LatLngBounds: class {
          extend = vi.fn();
          isEmpty = () => false;
        },
      },
    });
    const root = document.createElement('div');
    const mapDiv = document.createElement('div');
    const sidebar = document.createElement('div');
    sidebar.setAttribute('data-competitors-map-sidebar', '');
    root.append(mapDiv, sidebar);
    document.body.appendChild(root);
    vi.spyOn(mapDiv, 'getBoundingClientRect').mockReturnValue(rect(mapBox));
    vi.spyOn(sidebar, 'getBoundingClientRect').mockReturnValue(rect(sidebarBox));
    map.getDiv.mockReturnValue(mapDiv);
    const store = createCompetitorsMapTestStore();
    store.dispatch(
      CompetitorsMapSlice.setCompetitors([
        {
          id: 'own',
          index: 0,
          position: 1,
          companyName: 'Business',
          isOwnLocation: true,
          lat: 52,
          lng: 13,
          rating: 4,
          reviewsCount: 10,
        },
      ]),
    );
    try {
      const { unmount } = render(
        <Provider store={store}>
          <CompetitorsMapGoogleMap competitors={[]} isCompetitorsLoading={false} rankedBy="Online reputation" />
        </Provider>,
      );
      act(() => vi.advanceTimersByTime(0));
      expect(map.fitBounds).toHaveBeenCalledWith(expect.anything(), {
        top: 48,
        right: 48,
        bottom: 48,
        left: expectedLeftPadding,
      });
      act(() => {
        store.dispatch(CompetitorsMapSlice.setClickedCompetitor({ index: 0 }));
      });
      // `+ 0` folds the -0 of a zero offset into 0.
      expect((vi.mocked(panToOffset).mock.calls.at(-1)?.[3]?.x ?? Number.NaN) + 0).toBe(expectedPanX);
      // One pin lands mid-way between the fit paddings, and at the map centre minus the pan offset.
      const pinY = (mapBox.top + mapBox.bottom) / 2;
      const fittedPinX = mapBox.left + (expectedLeftPadding + mapBox.right - mapBox.left - 48) / 2;
      const pannedPinX = (mapBox.left + mapBox.right) / 2 - expectedPanX;
      const isBehindSidebar = (x: number) =>
        x >= sidebarBox.left && x <= sidebarBox.right && pinY >= sidebarBox.top && pinY <= sidebarBox.bottom;
      expect(isBehindSidebar(fittedPinX)).toBe(!pinsClear);
      expect(isBehindSidebar(pannedPinX)).toBe(!pinsClear);
      unmount();
    } finally {
      vi.useRealTimers();
      map.getDiv.mockReset();
      root.remove();
    }
  },
);
