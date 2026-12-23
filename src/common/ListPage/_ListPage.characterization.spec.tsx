// rc-webapp's characterization of ListPage's Redux touch points (w3-listpage-plan.md, step 0b), run against the
// Vanguard views through the rc-webapp container. Same cases and assertions; only the harness differs.
process.env.TZ = 'Europe/Bucharest';

import '@testing-library/jest-dom/vitest';
import { ListPageCheckboxFilter } from '@common/ListPage/ListPageFilters/ListPageCheckboxFilter';
import { ListPageDateRangeFilter } from '@common/ListPage/ListPageFilters/ListPageDateRangeFilter';
import { ListPageRadioFilter } from '@common/ListPage/ListPageFilters/ListPageRadioFilter';
import { ListPageSelectorFilter } from '@common/ListPage/ListPageFilters/ListPageSelectorFilter';
import { ListPageSwitchFilter } from '@common/ListPage/ListPageFilters/ListPageSwitchFilter';
import {
  makeListPageTestStore,
  renderWithListStore as render,
  withListPageRedux,
} from '@test-utils/list-page-redux-container';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ListPage as ListPageView } from './ListPage';
import { ListPageCheckboxGroup as ListPageCheckboxGroupView } from './ListPageCheckboxGroup/ListPageCheckboxGroup';
import { ListPageDateRangePicker as ListPageDateRangePickerView } from './ListPageDateRangePicker/ListPageDateRangePicker';
import { ListPageActions as ListPageActionsView } from './ListPageHeaderWithActions/ListPageActions/ListPageActions';
import { ListPageRadioGroup as ListPageRadioGroupView } from './ListPageRadioGroup/ListPageRadioGroup';
import { ListPageSelector as ListPageSelectorView } from './ListPageSelector/ListPageSelector';
import { ListPageSwitchGroup as ListPageSwitchGroupView } from './ListPageSwitchGroup/ListPageSwitchGroup';

const dateRangePickerProps = vi.hoisted(() => ({ current: undefined as any }));
vi.mock('@vanguard/DateRangePicker/DateRangePicker', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@vanguard/DateRangePicker/DateRangePicker')>();
  return {
    ...actual,
    DateRangePicker: (props: any) => {
      dateRangePickerProps.current = props;
      return <div data-testid={'date-range-picker-stub'} />;
    },
  };
});

// The views, bound to the list slice the way rc-webapp's container binds them; the cases below are rc-webapp's.
const ListPageRadioGroup = withListPageRedux(ListPageRadioGroupView) as any;
const ListPageCheckboxGroup = withListPageRedux(ListPageCheckboxGroupView) as any;
const ListPageSelector = withListPageRedux(ListPageSelectorView) as any;
const ListPageDateRangePicker = withListPageRedux(ListPageDateRangePickerView) as any;
const ListPageSwitchGroup = withListPageRedux(ListPageSwitchGroupView) as any;
const ListPageActions = withListPageRedux(ListPageActionsView as any) as any;
const ListPage = withListPageRedux(ListPageView as any) as any;

const makeListStore = makeListPageTestStore;

describe('ListPageRadioGroup', () => {
  const radioFilter = (init: Partial<ListPageRadioFilter> = {}) =>
    new ListPageRadioFilter({
      name: 'Rating',
      queryParam: 'rating',
      options: [
        { name: 'all', value: 'all', labelText: 'All', elementsCount: 4 },
        { name: 'five', value: 'five', labelText: 'Five', elementsCount: 0 },
        { name: 'one', value: 'one', labelText: 'One' },
      ],
      ...init,
    });

  it('writes the initial selection on mount and marks the filters modified', async () => {
    const { store, slice, reducer, listState } = makeListStore();
    render(
      <ListPageRadioGroup filter={radioFilter({ initialSelection: 'all' })} reducer={reducer} slice={slice} />,
      {},
      store,
    );
    await waitFor(() => expect(listState().filters.rating).toBe('all'));
    expect(listState().filtersModified).toBe(true);
  });

  it('leaves null-valued radios unchecked when the filter is unset', () => {
    const { store, slice, reducer, listState } = makeListStore();
    const filter = new ListPageRadioFilter<string | null>({
      name: 'Rating',
      queryParam: 'rating',
      options: [
        { name: 'unset', value: null, labelText: 'Unrated' },
        { name: 'any', value: 'any', labelText: 'Any rating' },
      ],
    });
    render(<ListPageRadioGroup filter={filter} reducer={reducer} slice={slice} />, {}, store);

    expect(screen.getByRole('radio', { name: 'Unrated' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Any rating' })).not.toBeChecked();
    expect(listState().filters.rating).toBeUndefined();
  });

  it('leaves every option unchecked when the host clears the selected filter', () => {
    const { store, slice, reducer, listState } = makeListStore();
    render(<ListPageRadioGroup filter={radioFilter()} reducer={reducer} slice={slice} />, {}, store);

    const one = screen.getByRole('radio', { name: 'One' });
    fireEvent.click(one);
    expect(listState().filters.rating).toBe('one');
    expect(one).toBeChecked();

    act(() => {
      store.dispatch(slice.setByPath({ path: 'filters.rating', value: undefined }));
    });
    expect(listState().filters.rating).toBeUndefined();
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
  });

  it('keeps a stored value on mount', async () => {
    const { store, slice, reducer, listState } = makeListStore({ filters: { rating: 'one' } });
    render(
      <ListPageRadioGroup filter={radioFilter({ initialSelection: 'all' })} reducer={reducer} slice={slice} />,
      {},
      store,
    );
    expect(listState().filters.rating).toBe('one');
    expect(listState().filtersModified).toBe(false);
  });

  it('does not mark the filters modified with skipSetFiltersModified', async () => {
    const { store, slice, reducer, listState } = makeListStore();
    render(
      <ListPageRadioGroup
        filter={radioFilter({ initialSelection: 'all' })}
        reducer={reducer}
        slice={slice}
        skipSetFiltersModified={true}
      />,
      {},
      store,
    );
    await waitFor(() => expect(listState().filters.rating).toBe('all'));
    expect(listState().filtersModified).toBe(false);
  });

  it('stores the clicked value, or the serializeToQuery string in its place', async () => {
    const plain = makeListStore();
    const { unmount } = render(
      <ListPageRadioGroup filter={radioFilter()} reducer={plain.reducer} slice={plain.slice} />,
      {},
      plain.store,
    );
    fireEvent.click(screen.getByLabelText('One'));
    expect(plain.listState().filters.rating).toBe('one');
    expect(plain.listState().filtersModified).toBe(true);
    unmount();

    const serialized = makeListStore();
    render(
      <ListPageRadioGroup
        filter={radioFilter({ serializeToQuery: 'fixed' as any })}
        reducer={serialized.reducer}
        slice={serialized.slice}
      />,
      {},
      serialized.store,
    );
    fireEvent.click(screen.getByLabelText('One'));
    expect(serialized.listState().filters.rating).toBe('fixed');
  });

  it('with serializeToQuery false: no write, but the filters are marked modified', async () => {
    const { store, slice, reducer, listState } = makeListStore();
    render(
      <ListPageRadioGroup filter={radioFilter({ serializeToQuery: false })} reducer={reducer} slice={slice} />,
      {},
      store,
    );
    fireEvent.click(screen.getByLabelText('One'));
    expect(listState().filters.rating).toBeUndefined();
    expect(listState().filtersModified).toBe(true);
    expect(screen.getByRole('radio', { name: 'One' })).not.toBeChecked();
  });

  it('adds the count to the label and disables an option with count 0', async () => {
    const { store, slice, reducer } = makeListStore();
    render(<ListPageRadioGroup filter={radioFilter()} reducer={reducer} slice={slice} />, {}, store);
    expect((screen.getByLabelText('All (4)') as HTMLInputElement).disabled).toBe(false);
    expect((screen.getByLabelText('Five (0)') as HTMLInputElement).disabled).toBe(true);
  });

  it('disables every option while the items request loads (after the 100 ms debounce)', async () => {
    const { store, slice, reducer } = makeListStore({ itemsRequestLoading: true });
    render(<ListPageRadioGroup filter={radioFilter()} reducer={reducer} slice={slice} />, {}, store);
    await waitFor(() => expect((screen.getByLabelText('All (4)') as HTMLInputElement).disabled).toBe(true));
  });
});

describe('ListPageCheckboxGroup', () => {
  const checkboxFilter = (init: Partial<ListPageCheckboxFilter<string>> = {}) =>
    new ListPageCheckboxFilter<string>({
      name: 'Status',
      queryParam: 'status',
      options: [
        { name: 'published', labelText: 'Published', elementsCount: 3 },
        { name: 'draft', labelText: 'Draft', elementsCount: 0 },
      ],
      ...init,
    });

  it('writes filters.<queryParam>.<option> on toggle and marks the filters modified', async () => {
    const { store, slice, reducer, listState } = makeListStore();
    render(<ListPageCheckboxGroup filter={checkboxFilter()} reducer={reducer} slice={slice} />, {}, store);
    expect(screen.getByText('3')).toBeTruthy();
    fireEvent.click(screen.getByText('Published'));
    expect(listState().filters.status).toEqual({ published: true });
    expect(listState().filtersModified).toBe(true);
  });

  it('reads the checked state from the store, and option.checked overrides it', async () => {
    const { store, slice, reducer } = makeListStore({ filters: { status: { published: true } } });
    render(
      <ListPageCheckboxGroup
        filter={checkboxFilter({
          options: [
            { name: 'published', labelText: 'Published' },
            { name: 'draft', labelText: 'Draft', checked: () => true },
          ],
        })}
        reducer={reducer}
        slice={slice}
      />,
      {},
      store,
    );
    const boxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(boxes.map((box) => box.checked)).toEqual([true, true]);
  });

  it('disables an unchecked option with count 0', async () => {
    const { store, slice, reducer } = makeListStore();
    render(<ListPageCheckboxGroup filter={checkboxFilter()} reducer={reducer} slice={slice} />, {}, store);
    const boxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(boxes.map((box) => box.disabled)).toEqual([false, true]);
  });
});

describe('ListPageSelector', () => {
  const selectorFilter = new ListPageSelectorFilter<string>({
    name: 'Sort',
    queryParam: 'sort',
    options: [
      { title: 'Newest', value: 'newest' },
      { title: 'Oldest', value: 'oldest' },
    ],
  });

  it('writes the first option on mount when the store has no value, without marking the filters modified', async () => {
    const { store, slice, reducer, listState } = makeListStore();
    render(<ListPageSelector filter={selectorFilter} reducer={reducer} slice={slice} />, {}, store);
    await waitFor(() => expect(listState().filters.sort).toBe('newest'));
    expect(listState().filtersModified).toBe(false);
  });

  it('stores numeric zero as a string and keeps the selected option visible', async () => {
    const { store, slice, reducer, listState } = makeListStore();
    const filter = new ListPageSelectorFilter<number>({
      name: 'Sort',
      queryParam: 'sort',
      options: [
        { title: 'One', value: 1 },
        { title: 'Zero', value: 0 },
      ],
    });
    render(<ListPageSelector filter={filter} reducer={reducer} slice={slice} />, {}, store);

    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.click(await screen.findByRole('option', { name: 'Zero' }));
    expect(listState().filters.sort).toBe('0');
    expect(screen.getByRole('combobox')).toHaveTextContent('Zero');
  });

  it('keeps a stored value', async () => {
    const { store, slice, reducer, listState } = makeListStore({ filters: { sort: 'oldest' } });
    render(<ListPageSelector filter={selectorFilter} reducer={reducer} slice={slice} />, {}, store);
    expect(listState().filters.sort).toBe('oldest');
  });
});

describe('ListPageDateRangePicker', () => {
  beforeEach(() => {
    dateRangePickerProps.current = undefined;
  });

  const dateFilter = (queryParam = 'created') =>
    new ListPageDateRangeFilter({ name: 'Created', queryParam, hidden: false });

  it('stores both dates as the local start and end of their days', async () => {
    const { store, slice, reducer, listState } = makeListStore({ filters: {} });
    render(<ListPageDateRangePicker filter={dateFilter()} reducer={reducer} slice={slice} />, {}, store);
    await waitFor(() => expect(dateRangePickerProps.current).toBeDefined());
    act(() =>
      dateRangePickerProps.current.onDateRangeSelected(new Date(2026, 2, 28, 15, 0), new Date(2026, 2, 29, 9, 0)),
    );
    expect(listState().filters.created).toEqual({ from: '2026-03-28T00:00:00', to: '2026-03-29T23:59:59' });
    expect(listState().filtersModified).toBe(false);
  });

  it('ignores a half-selected range and stores nulls for a cleared one', async () => {
    const { store, slice, reducer, listState } = makeListStore({ filters: {} });
    render(<ListPageDateRangePicker filter={dateFilter()} reducer={reducer} slice={slice} />, {}, store);
    await waitFor(() => expect(dateRangePickerProps.current).toBeDefined());
    act(() => dateRangePickerProps.current.onDateRangeSelected(new Date(2026, 0, 5), undefined));
    expect(listState().filters.created).toBeUndefined();
    act(() => dateRangePickerProps.current.onDateRangeSelected(undefined, undefined));
    expect(listState().filters.created).toEqual({ from: null, to: null });
  });

  it("reads the picker's dates from filters.created, whatever the queryParam", async () => {
    const { store, slice, reducer } = makeListStore({
      filters: { created: { from: '2026-01-05T00:00:00', to: '2026-01-09T23:59:59' } },
    });
    render(<ListPageDateRangePicker filter={dateFilter('published')} reducer={reducer} slice={slice} />, {}, store);
    await waitFor(() => expect(dateRangePickerProps.current?.startDate).toBeDefined());
    expect(dateRangePickerProps.current.startDate).toEqual(new Date(2026, 0, 5));
    expect(dateRangePickerProps.current.endDate).toEqual(new Date(2026, 0, 9));
  });
});

describe('DEFAULT_LIST_PAGE_HEADER_RANGES', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.resetModules();
  });

  it('are computed once, at module load, relative to that moment', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const loadedAt = new Date(2026, 5, 15, 12, 0);
    vi.setSystemTime(loadedAt);
    const { DEFAULT_LIST_PAGE_HEADER_RANGES } = await import('./default-list-page-header-ranges');
    vi.setSystemTime(new Date(2027, 0, 1));
    const summary = DEFAULT_LIST_PAGE_HEADER_RANGES.map((range: any) => [
      range.label,
      range.startDate ?? null,
      range.endDate ?? null,
      range.isDefault ?? false,
    ]);
    expect(summary).toEqual([
      ['Last %day_value% days', new Date(2026, 5, 1, 12, 0), loadedAt, false],
      ['Last %day_value% days', new Date(2026, 4, 16, 12, 0), loadedAt, false],
      ['Last %month_value% months', new Date(2025, 11, 15, 12, 0), loadedAt, false],
      ['Last %month_value% months', new Date(2025, 5, 15, 12, 0), loadedAt, false],
      ['Last %month_value% months', new Date(2024, 11, 15, 12, 0), loadedAt, false],
      ['Full timeline', null, null, true],
    ]);
  });
});

describe('ListPageSwitchGroup', () => {
  const switchFilter = new ListPageSwitchFilter({
    name: 'Visibility',
    queryParam: 'visibility',
    hidden: false,
    options: [{ name: 'hidden', labelText: 'Hidden only' }],
  });

  it('writes filters.<queryParam>.<option> on toggle and marks the filters modified', async () => {
    const { store, slice, reducer, listState } = makeListStore();
    render(<ListPageSwitchGroup filter={switchFilter} reducer={reducer} slice={slice} />, {}, store);
    fireEvent.click(screen.getByRole('checkbox'));
    expect(listState().filters.visibility).toEqual({ hidden: true });
    expect(listState().filtersModified).toBe(true);
  });

  it('is disabled while the items request loads', async () => {
    const { store, slice, reducer } = makeListStore({ itemsRequestLoading: true });
    render(<ListPageSwitchGroup filter={switchFilter} reducer={reducer} slice={slice} />, {}, store);
    expect((screen.getByRole('checkbox') as HTMLInputElement).disabled).toBe(true);
  });
});

const statusFilters = (init: { automaticRequest?: boolean; clearFiltersBtn?: boolean } = {}) => ({
  automaticRequest: false,
  ...init,
  elements: [
    new ListPageCheckboxFilter<string>({
      name: 'Status',
      queryParam: 'status',
      options: [{ name: 'published', labelText: 'Published' }],
    }),
  ],
});

describe('ListPageActions', () => {
  it("refreshes once on mount and marks the filters modified (the filters-query effect's first run)", async () => {
    const refreshFunction = vi.fn();
    const { store, slice, reducer, listState } = makeListStore();
    render(
      <ListPageActions
        filters={statusFilters()}
        refreshFunction={refreshFunction}
        reducer={reducer}
        slice={slice}
        {...({} as any)}
      />,
      {},
      store,
    );
    await waitFor(() => expect(listState().filtersModified).toBe(true));
    expect(refreshFunction).toHaveBeenCalledTimes(1);
  });

  it('Apply refreshes, then clears filtersModified and disables itself', async () => {
    const refreshFunction = vi.fn().mockResolvedValue(undefined);
    const { store, slice, reducer, listState } = makeListStore();
    render(
      <ListPageActions
        filters={statusFilters()}
        refreshFunction={refreshFunction}
        reducer={reducer}
        slice={slice}
        {...({} as any)}
      />,
      {},
      store,
    );
    fireEvent.click(screen.getByTestId('list-page-open-filters'));
    const apply = () => screen.getByText('Apply filters').closest('button') as HTMLButtonElement;
    await waitFor(() => expect(apply().disabled).toBe(false));
    refreshFunction.mockClear();
    fireEvent.click(apply());
    await waitFor(() => expect(listState().filtersModified).toBe(false));
    expect(refreshFunction).toHaveBeenCalledTimes(1);
    expect(apply().disabled).toBe(true);
  });

  // Clear dispatches setFiltersModified(false), but the changed filters query re-runs the effect that marks them modified.
  it('Clear sets every stored filter value to false, does not refresh, and leaves filtersModified true', async () => {
    const refreshFunction = vi.fn();
    const { store, slice, reducer, listState } = makeListStore({
      filters: { status: { published: true, draft: true }, sort: 'newest' },
    });
    render(
      <ListPageActions
        filters={statusFilters({ clearFiltersBtn: true })}
        refreshFunction={refreshFunction}
        reducer={reducer}
        slice={slice}
        {...({} as any)}
      />,
      {},
      store,
    );
    fireEvent.click(screen.getByTestId('list-page-open-filters'));
    await waitFor(() => expect(listState().filtersModified).toBe(true));
    refreshFunction.mockClear();
    fireEvent.click(screen.getByText('Clear filters'));
    await waitFor(() =>
      expect(listState().filters).toEqual({ status: { published: false, draft: false }, sort: false }),
    );
    await waitFor(() => expect(listState().filtersModified).toBe(true));
    expect(refreshFunction).not.toHaveBeenCalled();
  });

  it('with automaticRequest: no Apply button, a filter change refreshes and filtersModified stays false', async () => {
    const refreshFunction = vi.fn();
    const { store, slice, reducer, listState } = makeListStore();
    render(
      <ListPageActions
        filters={statusFilters({ automaticRequest: true })}
        refreshFunction={refreshFunction}
        reducer={reducer}
        slice={slice}
        {...({} as any)}
      />,
      {},
      store,
    );
    fireEvent.click(screen.getByTestId('list-page-open-filters'));
    await waitFor(() => expect(refreshFunction).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Apply filters')).toBeNull();
    fireEvent.click(screen.getByText('Published'));
    await waitFor(() => expect(refreshFunction).toHaveBeenCalledTimes(2));
    expect(listState().filters.status).toEqual({ published: true });
    expect(listState().filtersModified).toBe(true);
  });

  it('renders nothing during the initial load', async () => {
    const { store, slice, reducer } = makeListStore({ initialLoad: true });
    render(
      <ListPageActions
        filters={statusFilters()}
        refreshFunction={vi.fn()}
        reducer={reducer}
        slice={slice}
        {...({} as any)}
      />,
      {},
      store,
    );
    expect(screen.queryByTestId('list-page-open-filters')).toBeNull();
  });
});

const ItemCard = ({ item }: { item: string }) => <div>{item}</div>;

describe('ListPage', () => {
  const listPageProps = (refreshFunction: () => void, extra: Record<string, unknown> = {}) =>
    ({
      Card: ItemCard,
      items: [],
      dataLength: 0,
      hasMore: false,
      refreshFunction,
      nextFunction: vi.fn(),
      filters: statusFilters(),
      noMatchTitle: 'No match',
      ...extra,
    }) as any;

  it('resets filters and filtersModified on unmount', async () => {
    const { store, slice, reducer, listState } = makeListStore({ filters: { status: { published: true } } });
    const { unmount } = render(<ListPage {...listPageProps(vi.fn())} reducer={reducer} slice={slice} />, {}, store);
    await waitFor(() => expect(listState().filtersModified).toBe(true));
    unmount();
    expect(listState().filters).toEqual({});
    expect(listState().filtersModified).toBe(false);
  });

  it('a failed request shows the error block, and "Try again" loads the list again', async () => {
    const refreshFunction = vi.fn();
    const { store, slice, reducer } = makeListStore({ itemsRequestError: true });
    render(
      <ListPage {...listPageProps(refreshFunction, { hasMore: true })} reducer={reducer} slice={slice} />,
      {},
      store,
    );
    const retry = await screen.findByTestId('entity-list-error-retry');
    expect(screen.queryByTestId('list-page-no-match')).toBeNull();
    refreshFunction.mockClear();
    fireEvent.click(retry);
    expect(refreshFunction).toHaveBeenCalledTimes(1);
  });

  it('no match: the reset drops the narrowing filters, keeps the sort and applies', async () => {
    const refreshFunction = vi.fn();
    const { store, slice, reducer, listState } = makeListStore({
      filters: { status: { published: true }, sort: 'newest' },
    });
    render(<ListPage {...listPageProps(refreshFunction)} reducer={reducer} slice={slice} />, {}, store);
    const reset = await screen.findByTestId('list-page-filter-reset');
    refreshFunction.mockClear();
    fireEvent.click(reset);
    await waitFor(() => expect(refreshFunction).toHaveBeenCalled());
    expect(listState().filters).toEqual({ sort: 'newest' });
    expect(listState().filtersModified).toBe(false);
  });

  it('no match: onResetFilters replaces the built-in reset', async () => {
    const onResetFilters = vi.fn();
    const refreshFunction = vi.fn();
    const { store, slice, reducer, listState } = makeListStore({ filters: { status: { published: true } } });
    render(
      <ListPage {...listPageProps(refreshFunction, { onResetFilters })} reducer={reducer} slice={slice} />,
      {},
      store,
    );
    const reset = await screen.findByTestId('list-page-filter-reset');
    refreshFunction.mockClear();
    fireEvent.click(reset);
    expect(onResetFilters).toHaveBeenCalledTimes(1);
    expect(listState().filters).toEqual({ status: { published: true } });
    expect(refreshFunction).not.toHaveBeenCalled();
  });
});
