import { ListPageCheckboxFilter } from '@common/ListPage/ListPageFilters/ListPageCheckboxFilter';
import { act, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ListPageActions } from './ListPageActions';

const listProps = {
  filters: {
    automaticRequest: false,
    elements: [
      new ListPageCheckboxFilter<string>({
        name: 'Status',
        queryParam: 'status',
        options: [{ name: 'published', labelText: 'Published' }],
      }),
    ],
  },
  refreshFunction: vi.fn(),
  listState: { filters: {} },
  listActions: { setFilter: vi.fn(), setFilters: vi.fn(), setFiltersModified: vi.fn() },
};

// The filter panel's open state: ListPage binds it to the `showFilters` query param itself (4.0), unless the host
// owns it through `onShowFiltersChange`.
describe('ListPageActions showFilters ownership', () => {
  let replaceState: ReturnType<typeof vi.spyOn>;
  let pushState: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    window.history.replaceState(null, '', '/list');
    replaceState = vi.spyOn(window.history, 'replaceState');
    pushState = vi.spyOn(window.history, 'pushState');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '/');
  });

  it('without onShowFiltersChange writes showFilters to the URL, as in 4.0', async () => {
    render(<ListPageActions {...({} as any)} {...listProps} />);
    await act(async () => fireEvent.click(screen.getByText('Open filters')));

    expect(replaceState).toHaveBeenCalledWith(null, '', '/list?showFilters=true');
    expect(window.location.search).toBe('?showFilters=true');
    expect(screen.getByText('Close filters')).toBeInTheDocument();
  });

  it('with onShowFiltersChange hands the host the new value and leaves the URL alone', async () => {
    const onShowFiltersChange = vi.fn();
    const { rerender } = render(
      <ListPageActions {...({} as any)} {...listProps} showFilters={false} onShowFiltersChange={onShowFiltersChange} />,
    );
    await act(async () => fireEvent.click(screen.getByText('Open filters')));

    expect(onShowFiltersChange).toHaveBeenCalledExactlyOnceWith(true);
    expect(replaceState).not.toHaveBeenCalled();
    expect(pushState).not.toHaveBeenCalled();
    expect(window.location.search).toBe('');
    expect(screen.getByText('Open filters')).toBeInTheDocument();

    rerender(
      <ListPageActions {...({} as any)} {...listProps} showFilters={true} onShowFiltersChange={onShowFiltersChange} />,
    );
    expect(screen.getByText('Close filters')).toBeInTheDocument();
  });
});
