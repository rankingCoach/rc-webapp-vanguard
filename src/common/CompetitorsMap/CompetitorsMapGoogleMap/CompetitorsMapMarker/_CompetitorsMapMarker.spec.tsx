import '@testing-library/jest-dom/vitest';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  createCompetitorsMapTestStore,
  CompetitorsMapTestProvider as Provider,
} from '../../_test/competitors-map-test-store';
import { CompetitorMapItem } from '../../CompetitorsMap.slice';
import { CompetitorsMapContext } from '../../use-competitors-map-state';
import { CompetitorsMapMarker } from './CompetitorsMapMarker';

vi.mock('@vanguard/GoogleMaps', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@vanguard/GoogleMaps')>()),
  GoogleMapsAdvancedMarker: ({ children }: { children: React.ReactNode }) => <div data-testid="marker">{children}</div>,
  defaultMarkerIcon: () => '<svg />',
}));
vi.mock('./CompetitorsMapInfoBox/CompetitorsMapInfoBox', () => ({
  CompetitorsMapInfoBox: ({ title }: { title: string }) => <span>{title}</span>,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('renders sidebar hover above the map, follows marker movement and stops tracking when closed', () => {
  let nextFrame: FrameRequestCallback = () => {};
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn((callback: FrameRequestCallback) => {
      nextFrame = callback;
      return 1;
    }),
  );
  const cancelFrame = vi.fn();
  vi.stubGlobal('cancelAnimationFrame', cancelFrame);
  const overlay = document.createElement('div');
  document.body.appendChild(overlay);
  const store = createCompetitorsMapTestStore();
  const competitor: CompetitorMapItem = {
    index: 0,
    id: 'competitor',
    position: 1,
    rating: 4,
    reviewsCount: 10,
    lat: 52,
    lng: 21,
    companyName: 'Map business',
    isOwnLocation: false,
  };
  const view = (hovered: boolean) => (
    <Provider store={store}>
      <CompetitorsMapContext.Provider
        value={{
          state: { competitors: [competitor], clickedCompetitorIndex: -1, hoveredCompetitorIndex: hovered ? 0 : -1 },
          dispatch: store.dispatch,
          overlay,
        }}
      >
        <CompetitorsMapMarker index={0} competitor={competitor} isJsApiLoaded />
      </CompetitorsMapContext.Provider>
    </Provider>
  );
  const { rerender, unmount } = render(view(true));
  const card = within(overlay).getByText('Map business').parentElement!;
  expect(within(screen.getByTestId('marker')).queryByText('Map business')).toBeNull();
  const marker = screen.getByTestId('marker').firstElementChild!;
  vi.spyOn(marker, 'getBoundingClientRect').mockReturnValue({ right: 180, bottom: 250 } as DOMRect);
  act(() => nextFrame(0));
  expect(card.style.getPropertyValue('--marker-right')).toBe('180px');
  expect(card.style.getPropertyValue('--marker-bottom')).toBe('250px');
  vi.spyOn(marker, 'getBoundingClientRect').mockReturnValue({ right: 210, bottom: 280 } as DOMRect);
  act(() => nextFrame(16));
  expect(card.style.getPropertyValue('--marker-right')).toBe('210px');
  rerender(view(false));
  expect(overlay).toBeEmptyDOMElement();
  expect(cancelFrame).toHaveBeenCalledWith(1);
  unmount();
  overlay.remove();
});

it('hides a popup while its pin is covered and restores it when uncovered', () => {
  let nextFrame: FrameRequestCallback = () => {};
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn((callback: FrameRequestCallback) => {
      nextFrame = callback;
      return 1;
    }),
  );
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const root = document.createElement('div');
  const sidebar = document.createElement('div');
  const sidebarContent = document.createElement('div');
  sidebarContent.setAttribute('data-competitors-map-sidebar', '');
  sidebar.appendChild(sidebarContent);
  const overlay = document.createElement('div');
  root.append(sidebar, overlay);
  document.body.appendChild(root);
  Object.defineProperties(overlay, { offsetWidth: { value: 1000 }, offsetHeight: { value: 600 } });
  vi.spyOn(overlay, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 1000, height: 600 } as DOMRect);
  vi.spyOn(sidebar, 'getBoundingClientRect').mockReturnValue({ left: 0, right: 440, top: 0, bottom: 600 } as DOMRect);
  const store = createCompetitorsMapTestStore();
  const competitor: CompetitorMapItem = {
    index: 0,
    id: 'pin',
    position: 1,
    rating: 4,
    reviewsCount: 10,
    lat: 45,
    lng: -93,
    companyName: 'Covered business',
    isOwnLocation: false,
  };
  const { unmount } = render(
    <Provider store={store}>
      <CompetitorsMapContext.Provider
        value={{
          state: { competitors: [competitor], clickedCompetitorIndex: -1, hoveredCompetitorIndex: 0 },
          dispatch: store.dispatch,
          overlay,
        }}
      >
        <CompetitorsMapMarker index={0} competitor={competitor} isJsApiLoaded />
      </CompetitorsMapContext.Provider>
    </Provider>,
  );
  const marker = screen.getByTestId('marker').firstElementChild!;
  const rect = vi.spyOn(marker, 'getBoundingClientRect');
  rect.mockReturnValue({ left: 140, right: 168, top: 100, bottom: 135, width: 28, height: 35 } as DOMRect);
  const card = within(overlay).getByText('Covered business').parentElement!;
  act(() => nextFrame(0));
  expect(card).not.toBeVisible();
  rect.mockReturnValue({ left: 456, right: 484, top: 100, bottom: 135, width: 28, height: 35 } as DOMRect);
  act(() => nextFrame(16));
  expect(card).toBeVisible();
  rect.mockReturnValue({ left: 430, right: 458, top: 100, bottom: 135, width: 28, height: 35 } as DOMRect);
  act(() => nextFrame(32));
  expect(card).not.toBeVisible();
  unmount();
  root.remove();
});
