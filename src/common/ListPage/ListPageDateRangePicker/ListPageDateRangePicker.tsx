import styles from './ListPageDateRangePicker.module.scss';
import { ListPageDateRangeFilter } from '@common/ListPage/ListPageFilters/ListPageDateRangeFilter';
import { useAppDispatch } from '@custom-hooks/use-app-dispatch';
import { useFilterDisabledState } from '@custom-hooks/useFilterDisabledState';
import { parseWithFormat } from '@helpers/_internal/legacy-date';
import { formatForStore } from '@helpers/date-helpers';
import { endOfDay, startOfDay } from 'date-fns';
import { DateRangePicker, DateRangePickerProps } from '@vanguard/DateRangePicker';
import React, { Suspense, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';

export interface ListPageDateRangePickerProps {
  filter?: ListPageDateRangeFilter;
  reducer?: any;
  slice?: any;
}

/** A created-filter bound: local start of the first day (`from`), local end of the last day (`to`). */
const CREATED_FILTER_BOUNDS = { from: startOfDay, to: endOfDay };
/** Store value of a created-filter bound. */
export const createdFilterBound = (date: Date, bound: keyof typeof CREATED_FILTER_BOUNDS): string =>
  formatForStore(CREATED_FILTER_BOUNDS[bound](date));

/** The picker date of a stored created-filter bound ('YYYY-MM-DD…'). */
export const createdFilterDate = (value: unknown): Date => parseWithFormat(String(value), 'YYYY-MM-DD');

export const ListPageDateRangePicker = (props: ListPageDateRangePickerProps) => {
  const { filter, reducer, slice } = props;

  const { setByPath } = slice;

  const [dateRangePickerProps, setRangePickerProps] = useState<DateRangePickerProps>();
  const reducerValue = useSelector(reducer) as any; // TODO fix reducer typings
  const { filters: stateFilters, created } = reducerValue;
  const dispatch = useAppDispatch();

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
      dispatch(
        setByPath({
          path: `filters.${filter?.queryParam}`,
          value: {
            from: startDate ? createdFilterBound(startDate, 'from') : null,
            to: endDate ? createdFilterBound(endDate, 'to') : null,
          },
        }),
      );
    }
  };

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

  return (
    <Suspense fallback={<span />}>
      <DateRangePicker
        {...dateRangePickerProps}
        onDateRangeSelected={handleDateRangeChange}
        ranges={filter.ranges}
        minDate={filter.min}
        maxDate={filter.max}
      />
    </Suspense>
  );
};
