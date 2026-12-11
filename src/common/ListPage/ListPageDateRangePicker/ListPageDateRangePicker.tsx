import styles from './ListPageDateRangePicker.module.scss';
import type { ListPageListBinding } from '@common/ListPage/ListPage';
import { ListPageDateRangeFilter } from '@common/ListPage/ListPageFilters/ListPageDateRangeFilter';
import { useFilterDisabledState } from '@custom-hooks/useFilterDisabledState';
import { parseWithFormat } from '@helpers/_internal/legacy-date';
import { formatForStore } from '@helpers/date-helpers';
import {
  DateRangePicker,
  DateRangePickerProps,
  DateRangePickerReturn,
  DateRangePickerState,
} from '@vanguard/DateRangePicker/DateRangePicker';
import { endOfDay, startOfDay } from 'date-fns';
import React, { Suspense, useEffect, useRef, useState } from 'react';

/** A created-filter bound: local start of the first day (`from`), local end of the last day (`to`). */
const CREATED_FILTER_BOUNDS = { from: startOfDay, to: endOfDay };
/** Store value of a created-filter bound. */
export const createdFilterBound = (date: Date, bound: keyof typeof CREATED_FILTER_BOUNDS): string =>
  formatForStore(CREATED_FILTER_BOUNDS[bound](date));

/** The picker date of a stored created-filter bound ('YYYY-MM-DD…'). */
export const createdFilterDate = (value: unknown): Date => parseWithFormat(String(value), 'YYYY-MM-DD');

export interface ListPageDateRangePickerProps extends ListPageListBinding {
  filter?: ListPageDateRangeFilter;
}

export const ListPageDateRangePicker = (props: ListPageDateRangePickerProps) => {
  const { filter, listState, listActions } = props;

  const [dateRangePickerProps, setRangePickerProps] = useState<DateRangePickerProps>();
  const reducerValue = (listState ?? {}) as any;
  const { filters: stateFilters, created } = reducerValue;

  const isDisabled = useFilterDisabledState(
    filter?.disabled,
    reducerValue?.['filters'],
    reducerValue?.['itemsRequestLoading'],
  );

  // Update the handleDateRangeChange function to handle the new type parameter
  const handleDateRangeChange = (startDate: Date, endDate: Date) => {
    if (!filter) {
      return;
    }

    // Only dispatch if we have both dates selected
    if ((startDate && endDate) || (!startDate && !endDate)) {
      listActions?.setFilter(filter.queryParam, {
        from: startDate ? createdFilterBound(startDate, 'from') : null,
        to: endDate ? createdFilterBound(endDate, 'to') : null,
      });
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: rc-webapp's deps, pinned by _ListPage.characterization.spec.tsx
  useEffect(() => {
    setRangePickerProps({
      startDate: stateFilters.created ? createdFilterDate(stateFilters.created?.from) : undefined,
      endDate: stateFilters.created ? createdFilterDate(stateFilters.created?.to) : undefined,
      disabled: isDisabled,
    });
  }, [filter, isDisabled, stateFilters]);

  if (!filter) {
    return null;
  }

  if (filter.hidden) {
    return null;
  }

  // The wrapper carries the QA id and, under the design language below 768 px, lets the field fill the filter row (P11).
  return (
    <div className={styles.dateRange} data-testid={'list-page-date-range'}>
      <Suspense fallback={<span />}>
        <DateRangePicker
          {...dateRangePickerProps}
          onDateRangeSelected={handleDateRangeChange}
          ranges={filter.ranges}
          minDate={filter.min}
          maxDate={filter.max}
        />
      </Suspense>
    </div>
  );
};
