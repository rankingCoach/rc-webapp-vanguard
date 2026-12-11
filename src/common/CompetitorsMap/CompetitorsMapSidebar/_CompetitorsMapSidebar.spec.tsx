import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import { screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, test } from 'vitest';
import { CompetitorsMapTestProvider, createCompetitorsMapTestStore } from '../_test/competitors-map-test-store';
import { type CompetitorMapItem, CompetitorsMapSlice } from '../CompetitorsMap.slice';
import { CompetitorsMapSidebarContainer } from './CompetitorsMapSidebar';

const own: CompetitorMapItem = {
  index: 0,
  id: 'own',
  position: 1,
  rating: 4,
  reviewsCount: 10,
  lat: 52,
  lng: 13,
  companyName: 'Own business',
  isOwnLocation: true,
};

const renderSidebar = (props: { cityName?: string; isEmailRender?: boolean }, ownBusiness?: CompetitorMapItem) => {
  const store = createCompetitorsMapTestStore();
  store.dispatch(CompetitorsMapSlice.setCompetitors(ownBusiness ? [ownBusiness] : []));
  store.dispatch(CompetitorsMapSlice.setOwnBusiness(ownBusiness));
  return render(
    <CompetitorsMapTestProvider store={store}>
      <CompetitorsMapSidebarContainer
        competitors={[]}
        isCompetitorsLoading={false}
        rankedBy="Online reputation"
        {...props}
      />
    </CompetitorsMapTestProvider>,
  );
};

const headline = () => screen.getByTestId('competitors-map-sidebar-component-label-testid');

describe('CompetitorsMapSidebar headline location', () => {
  test("names the host's city when the own business has none", () => {
    renderSidebar({ cityName: 'Warsaw' }, own);

    expect(headline()).toHaveTextContent('in the area of Warsaw');
  });

  test("prefers the own business's city", () => {
    renderSidebar({ cityName: 'Warsaw' }, { ...own, cityName: 'Krakow' });

    expect(headline()).toHaveTextContent('in the area of Krakow');
  });

  test('falls back to "your business" without any city', () => {
    renderSidebar({});

    expect(headline()).toHaveTextContent('in the area of your business');
  });
});

describe('CompetitorsMapSidebar email render', () => {
  test('shows the category source info outside email renders', () => {
    renderSidebar({});

    expect(screen.getByTestId('competitors-map-sidebar-category-source-info-testid')).toBeInTheDocument();
  });

  test('leaves the category source info out of email renders', () => {
    renderSidebar({ isEmailRender: true });

    expect(screen.queryByTestId('competitors-map-sidebar-category-source-info-testid')).not.toBeInTheDocument();
  });
});
