import './DateRangePickerBase.module.scss';

import { isDateObject } from '@helpers/_internal/legacy-date';
import { classNames } from '@helpers/classNames';
import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import { AnimatedConditional } from '@vanguard/AnimatedConditional/AnimatedConditional';
import { DateRange, DateRangePickerResp, DateRangeView } from '@vanguard/DateRange/DateRange';
import { StaticRangeWithDefault } from '@vanguard/DateRangePicker/DateRangePicker.config';
import { DateRangePickerNavigator } from '@vanguard/DateRangePicker/DateRangePickerBase/DateRangePickerNavigator';
import { ensureIsRealDate } from '@vanguard/DateRangePicker/date-range-picker-utils/date-range-picker-utils';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React, { useEffect, useMemo, useState } from 'react';
import { InputRange, StaticRange } from 'react-date-range';
import { MOMENT_DAY_OF_WEEK_START } from '../../../app-loaders/load-component/moment.config';

export interface DateRangePickerBaseProps {
  condition: boolean;
  view: DateRangeView;
  staticRanges?: StaticRange[];
  initialDate?: { startDate: Date | undefined; endDate: Date | undefined };
  date?: { startDate: Date | undefined; endDate: Date | undefined };
  onChange?: (e: DateRangePickerResp) => void;
  onNativeChange?: (e: DateRangePickerResp, event?: Event) => void;
  onSelectionComplete?: (e: DateRangePickerResp) => void;
  minDate?: Date;
  maxDate?: Date;
  inputRange?: InputRange;
  onDateClick?: (startDate: Date | undefined, endDate: Date | undefined, source: 'single' | 'range') => void;
}

export const DateRangePickerBase = (props: DateRangePickerBaseProps) => {
  const {
    condition,
    view,
    staticRanges,
    onChange,
    onNativeChange,
    initialDate,
    onSelectionComplete,
    date,
    onDateClick,
  } = props;
  const selectedRangeInk = useIsDefaultVanguardLook()
    ? 'var(--p500, var(--vanguard-selected-range-ink))'
    : '--p500';
  const [selectionCount, setSelectionCount] = useState(0);
  const { maxDate, minDate } = props;
  const [value, setValue] = useState<{ startDate: Date | undefined; endDate: Date | undefined }>({
    startDate: initialDate?.startDate,
    endDate: initialDate?.endDate,
  });

  const validatedValue = useMemo(() => {
    let start = value.startDate;
    let end = value.endDate;
    const isInvalidDate = (date: Date | undefined) => isDateObject(date) && isNaN(date.getTime());
    if (isInvalidDate(start) || isInvalidDate(end)) {
      start = new Date();
      end = new Date();
    }
    return { startDate: start, endDate: end };
  }, [value.startDate, value.endDate]);

  const { startDate, endDate } = validatedValue;

  /**
   * Make sure it is always in date format
   * */
  const maxDateAsDate = useMemo(() => ensureIsRealDate(maxDate), [maxDate]);
  const minDateAsDate = useMemo(() => ensureIsRealDate(minDate), [minDate]);

  useEffect(() => {
    if (date && date.startDate && date.endDate) {
      setValue({
        startDate: date.startDate,
        endDate: date.endDate,
      });
    }
  }, [date]);

  const resetSelectionAndNotify = () => {
    onSelectionComplete && onSelectionComplete({ selection: { startDate, endDate } });
    setSelectionCount(0);
  };

  useEffect(() => {
    if (selectionCount >= 2) {
      setTimeout(() => {
        resetSelectionAndNotify();
      }, 0);
    }
  }, [selectionCount]);

  // Determine if this is a startDate or endDate selection based on selection count
  const handleDateClick = (date: Date) => {
    const currentSelectionType = selectionCount === 0 ? 'startDate' : 'endDate';
    // Call parent onDateClick handler if provided
    if (onDateClick && condition) {
      if (currentSelectionType === 'startDate') {
        onDateClick && onDateClick(date, undefined, 'single');
      } else {
        // previousSelectionRef.current.endDate = date;
        onDateClick && onDateClick(undefined, date, 'single');
      }
    }

    setSelectionCount((prev) => prev + 1);
  };

  const handleChange = (e: DateRangePickerResp, event?: Event) => {
    const { startDate, endDate } = e.selection;
    setValue({ startDate, endDate });
    onDateClick?.(startDate, endDate, 'range');
    const change = { selection: { startDate, endDate } };
    onChange?.(change);
    onNativeChange?.(change, event);
  };

  return (
    <AnimatedConditional animation={'none'} condition={condition}>
      <DateRange
        navigatorRenderer={DateRangePickerNavigator}
        dayContentRenderer={(date) => {
          return (
            <span
              className={classNames('notranslate', 'rdr-day-number-rc-btn')}
              onClick={() => {
                handleDateClick(date);
              }}
              style={{ display: 'block', width: 150 }}
            >
              {date.getDate()}
            </span>
          );
        }}
        dragSelectionEnabled={false}
        weekStartsOn={MOMENT_DAY_OF_WEEK_START}
        view={view}
        maxDate={maxDateAsDate}
        minDate={minDateAsDate}
        inputRanges={[]}
        initialValue={validatedValue}
        staticRanges={staticRanges}
        showDateDisplay={false}
        calendarFocus={'backwards'}
        preventSnapRefocus={true}
        showPreview={false}
        fixedHeight={true}
        renderStaticRangeLabel={(val: StaticRangeWithDefault) => {
          const { startDate, endDate } = validatedValue;
          const isRangeSelected = val.isSelected({
            endDate,
            startDate,
          });
          return (
            <div onClick={() => resetSelectionAndNotify()}>
              <Text
                replacements={val.replacements}
                color={isRangeSelected ? selectedRangeInk : undefined}
                type={TextTypes.textHelp}
              >
                {val.label}
              </Text>
            </div>
          );
        }}
        onChange={onNativeChange ? undefined : handleChange}
        onNativeChange={onNativeChange ? handleChange : undefined}
      />
    </AnimatedConditional>
  );
};
