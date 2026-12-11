import { ListPageDateRangeFilter } from '@common/ListPage/ListPageFilters/ListPageDateRangeFilter';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { ListPageDateRangePicker } from './ListPageDateRangePicker';

const filter = new ListPageDateRangeFilter({ name: 'Created', queryParam: 'created', hidden: false });

// R1-12 F5: `listState` and its `filters` are optional in the view's props.
describe('ListPageDateRangePicker without list state', () => {
  it('renders with just a date filter', () => {
    render(<ListPageDateRangePicker filter={filter} />);
    expect(screen.getByTestId('list-page-date-range')).toBeInTheDocument();
  });

  it('renders with a list state that has no filters', () => {
    render(<ListPageDateRangePicker filter={filter} listState={{ itemsRequestLoading: false }} />);
    expect(screen.getByTestId('list-page-date-range')).toBeInTheDocument();
  });

  it('renders nothing, without throwing, with no filter and no list state', () => {
    const { container } = render(<ListPageDateRangePicker />);
    expect(container).toBeEmptyDOMElement();
  });
});
