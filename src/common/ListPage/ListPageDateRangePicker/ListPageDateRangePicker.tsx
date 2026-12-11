import styles from './ListPageDateRangePicker.module.scss';
import type { ListPageListBinding } from '@common/ListPage/ListPage';
import { ListPageDateRangeFilter } from '@common/ListPage/ListPageFilters/ListPageDateRangeFilter';
import { useFilterDisabledState } from '@custom-hooks/useFilterDisabledState';
import { parseLegacy, parseWithFormat } from '@helpers/_internal/legacy-date';
import { formatForStore } from '@helpers/date-helpers';
import {
  DateRangePicker,
  DateRangePickerProps,
  DateRangePickerReturn,
  DateRangePickerState,
} from '@vanguard/DateRangePicker/DateRangePicker';
import { endOfDay, startOfDay } from 'date-fns';
import React, { Suspense, useEffect, useRef, useState } from 'react';

/** `moment(value, "YYYY-MM-DD")`: a missing bound reads as an invalid date, as moment's did. */
const readStoreDay = (value?: string | null): Date =>
  typeof value === 'string' ? parseWithFormat(value, 'YYYY-MM-DD') : parseLegacy(null);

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
        from: startDate ? formatForStore(startOfDay(parseLegacy(startDate))) : null,
        to: endDate ? formatForStore(endOfDay(parseLegacy(endDate))) : null,
      });
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: rc-webapp's deps, pinned by _ListPage.characterization.spec.tsx
  useEffect(() => {
    setRangePickerProps({
      startDate: stateFilters.created ? readStoreDay(stateFilters.created?.from) : undefined,
      endDate: stateFilters.created ? readStoreDay(stateFilters.created?.to) : undefined,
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
