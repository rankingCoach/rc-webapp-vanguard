import '@testing-library/jest-dom/vitest';
import { deviceService } from '@services/device.service';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createCompetitorsMapTestStore,
  CompetitorsMapTestProvider as Provider,
} from './_test/competitors-map-test-store';
import { CompetitorsMap, type CompetitorsMapCompetitor as LocationCompetitor } from './CompetitorsMap';

vi.mock('@vanguard/ComponentContainer/ComponentContainer', () => ({
  ComponentContainer: ({ children, testId, className }: any) => (
    <div data-testid={testId} className={className}>
      {children}
    </div>
  ),
}));
vi.mock('@vanguard/Render/Render', () => ({ Render: ({ children, if: visible }: any) => (visible ? children : null) }));
vi.mock('@vanguard/Skeleton/Skeleton', () => ({ Skeleton: () => <div>Loading</div>, SkeletonTypes: { fill: 'fill' } }));
vi.mock('@vanguard/Text/Text', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@vanguard/Text/Text')>()),
  Text: ({ children }: any) => <span>{children}</span>,
}));
vi.mock('@vanguard/ListItems/ListItems', () => ({
  ListItems: ({ items, onClick, onHover, activeIndex }: any) => (
    <ul data-testid="sidebar" data-selected={activeIndex}>
      {items.map(({ element }: any, index: number) => (
        <li key={element.id}>
          <button onClick={() => onClick(element, index)} onMouseEnter={() => onHover(element, index, true)}>
            {element.companyName} #{element.position}
          </button>
        </li>
      ))}
    </ul>
  ),
}));
vi.mock('@services/device.service', () => ({ deviceService: { isDesktop: vi.fn(() => true) } }));
vi.mock('@common/InfoIcon/InfoIcon', () => ({ InfoIcon: () => null }));
vi.mock('@services/translation.service', () => ({
  translationService: { get: (value: string) => ({ value }) },
  hostWritingStyle: () => 'personal',
}));
vi.mock('./_helpers/map-competitor-items', () => ({
  mapCompetitorsEntityAsListItems: (competitors: unknown[]) => competitors.map((element) => ({ element })),
}));
// Replace only the Google SDK rendering; read the same instance state as the real map and markers.
vi.mock('./CompetitorsMapGoogleMap/CompetitorsMapGoogleMap', async () => {
  const { useCompetitorsMapState } = await import('./use-competitors-map-state');
  return {
    CompetitorsMapGoogleMap: () => {
      const { ownBusiness, clickedCompetitorIndex, hoveredCompetitorIndex } = useCompetitorsMapState();
      return (
        <div data-testid="google-map" data-selected={clickedCompetitorIndex} data-hovered={hoveredCompetitorIndex}>
          {ownBusiness ? `Own rank #${ownBusiness.position}` : 'No own business'}
        </div>
      );
    },
  };
});

const competitorsWithOwnRank = (rank: number): LocationCompetitor[] =>
  Array.from(
    { length: rank },
    (_, index) =>
      ({
        externalId: String(index),
        isOwnLocation: index === rank - 1,
        company: { legalEntity: { fullName: index === rank - 1 ? 'Lily tests' : `Competitor ${index + 1}` } },
      }) as LocationCompetitor,
  );

const reputation = competitorsWithOwnRank(2);
const visibility = competitorsWithOwnRank(92);
const createStore = () => createCompetitorsMapTestStore();
const maps = (store: ReturnType<typeof createStore>, widgetData: LocationCompetitor[], loading = false) => (
  <Provider store={store}>
    <CompetitorsMap testId="page" competitors={reputation} isCompetitorsLoading={false} rankedBy="Online reputation" />
    <CompetitorsMap testId="ado" competitors={widgetData} isCompetitorsLoading={loading} rankedBy="Online visibility" />
  </Provider>
);

afterEach(() => {
  cleanup();
  vi.mocked(deviceService.isDesktop).mockReturnValue(true);
});

it('renders the real map branch at mobile email width while regular mobile stays a sidebar', () => {
  vi.mocked(deviceService.isDesktop).mockReturnValue(false);
  const { rerender } = render(
    <Provider store={createStore()}>
      <CompetitorsMap competitors={reputation} isCompetitorsLoading={false} rankedBy="Online reputation" />
    </Provider>,
  );
  expect(screen.queryByTestId('google-map')).not.toBeInTheDocument();
  rerender(
    <Provider store={createStore()}>
      <CompetitorsMap
        competitors={reputation}
        isCompetitorsLoading={false}
        rankedBy="Online reputation"
        isEmailRender
      />
    </Provider>,
  );
  expect(screen.getByTestId('google-map')).toBeInTheDocument();
});

it('stacks the map slot above the list only for sidebarPlacement stacked', () => {
  const view = (sidebarPlacement?: 'stacked') => (
    <Provider store={createStore()}>
      <CompetitorsMap
        testId="map"
        competitors={reputation}
        isCompetitorsLoading={false}
        rankedBy="Online reputation"
        sidebarPlacement={sidebarPlacement}
      />
    </Provider>
  );
  const { rerender } = render(view());
  const floatingClassName = screen.getByTestId('map').className;
  // Floating (default): the map is a direct child, the list floats over it.
  expect(screen.getByTestId('google-map').parentElement).toBe(screen.getByTestId('map'));

  rerender(view('stacked'));
  const root = screen.getByTestId('map');
  const mapSlot = screen.getByTestId('google-map').parentElement!;
  const sidebar = root.querySelector('[data-competitors-map-sidebar]')!;
  expect(root.className).not.toBe(floatingClassName);
  expect(mapSlot.parentElement).toBe(root);
  expect(mapSlot.compareDocumentPosition(sidebar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it('hands the rows back their native scrollIntoView when a mounted sidebar leaves stacked', () => {
  const store = createStore();
  const view = (sidebarPlacement: 'stacked' | 'floating') => (
    <Provider store={store}>
      <CompetitorsMap
        testId="map"
        competitors={reputation}
        isCompetitorsLoading={false}
        rankedBy="Online reputation"
        sidebarPlacement={sidebarPlacement}
      />
    </Provider>
  );
  const { rerender } = render(view('stacked'));
  const rows = within(screen.getByTestId('sidebar')).getAllByRole('listitem');
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    expect(Object.keys(row)).toContain('scrollIntoView');
  }

  rerender(view('floating'));
  within(screen.getByTestId('sidebar'))
    .getAllByRole('listitem')
    .forEach((row) => {
      expect(Object.keys(row)).not.toContain('scrollIntoView');
      expect(row.scrollIntoView).toBe(HTMLElement.prototype.scrollIntoView);
    });
});

describe('CompetitorsMap instance isolation', () => {
  it('keeps the page at #2 when the Ado visibility response loads #92', () => {
    const store = createStore();
    const { rerender } = render(maps(store, [], true));
    expect(within(screen.getByTestId('page')).getByText('Lily tests #2')).toBeInTheDocument();

    rerender(maps(store, visibility));
    expect(within(screen.getByTestId('page')).getByText('Lily tests #2')).toBeInTheDocument();
    expect(within(screen.getByTestId('page')).getByText('Own rank #2')).toBeInTheDocument();
    expect(within(screen.getByTestId('ado')).getByText('Lily tests #92')).toBeInTheDocument();
    expect(within(screen.getByTestId('ado')).getByText('Own rank #92')).toBeInTheDocument();
    expect(store.getState().competitors).toEqual([]);
  });

  it('keeps clicks and hover inside the map where they happen', () => {
    render(maps(createStore(), visibility));
    const page = within(screen.getByTestId('page'));
    const ado = within(screen.getByTestId('ado'));
    fireEvent.click(ado.getByText('Lily tests #92'));
    fireEvent.mouseEnter(ado.getByText('Lily tests #92'));
    expect(ado.getByTestId('google-map')).toHaveAttribute('data-selected', '91');
    expect(ado.getByTestId('google-map')).toHaveAttribute('data-hovered', '91');
    expect(page.getByTestId('google-map')).toHaveAttribute('data-selected', '-1');
    expect(page.getByTestId('google-map')).toHaveAttribute('data-hovered', '-1');
    fireEvent.click(page.getByText('Lily tests #2'));
    expect(page.getByTestId('google-map')).toHaveAttribute('data-selected', '1');
    expect(ado.getByTestId('google-map')).toHaveAttribute('data-selected', '91');
  });

  it('clears an empty widget response without leaving stale ranks or changing the page', () => {
    const store = createStore();
    const { rerender } = render(maps(store, visibility));
    rerender(maps(store, []));
    expect(within(screen.getByTestId('ado')).queryByText('Lily tests #92')).not.toBeInTheDocument();
    expect(within(screen.getByTestId('ado')).getByText('No own business')).toBeInTheDocument();
    expect(within(screen.getByTestId('page')).getByText('Lily tests #2')).toBeInTheDocument();
  });
});
