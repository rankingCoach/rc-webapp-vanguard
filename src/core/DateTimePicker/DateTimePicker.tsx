import { DatePicker, type DatePickerValueChangeDetails } from '@vanguard/DatePicker/DatePicker';
import { TimePicker, TimePickerChangeDetails } from '@vanguard/TimePicker/TimePicker';
import { formatLegacy, isValidDate, parseWithFormat } from '@helpers/_internal/legacy-date';
import { getUnixTime, startOfDay } from 'date-fns';
import React, { MutableRefObject, useEffect, useRef, useState } from 'react';

import {
  createChangeDetails,
  type NonCancelableChangeDetails,
  type ValueChangeHandler,
  withoutCancel,
} from '../../primitives/core/change-details';

import styles from './DateTimePicker.module.scss';

type DateTimePickerChangeReason = DatePickerValueChangeDetails['reason'] | TimePickerChangeDetails['reason'];

/** A notification after either field changes. The date is local midnight, in Unix seconds. */
export type DateTimePickerChangeDetails = NonCancelableChangeDetails<DateTimePickerChangeReason> & {
  date?: number;
  time?: string;
};

export interface DateTimePickerProps {
  date?: number;
  time?: string;
  onValueChange?: ValueChangeHandler<Date | null, DateTimePickerChangeDetails>;
  minDate?: number;
  maxDate?: number;
  minTime?: string;
  maxTime?: string;
  pickerRef?: MutableRefObject<HTMLDivElement | null>;
  disablePast?: boolean;
  labelDate?: string;
  labelTime?: string;
  freeSolo?: boolean;
  showAmPm?: boolean;
  locale: string;
}

/** `date.clone().set({ hour, minute })` as moment: an invalid time (NaN parts) leaves the date's fields unchanged. */
const withTimeOf = (date: Date, time?: Date): Date => {
  const result = new Date(date.getTime());
  if (!time || !isValidDate(time) || !isValidDate(result)) return result;
  result.setHours(time.getHours()); // moment sets the hour, then the minute
  result.setMinutes(time.getMinutes());
  return result;
};

export const DateTimePicker: React.FC<DateTimePickerProps> = (props) => {
  const {
    date,
    time,
    onValueChange,
    minDate,
    maxDate,
    minTime,
    maxTime,
    pickerRef,
    disablePast,
    labelDate,
    freeSolo,
    labelTime,
    showAmPm,
    locale,
  } = props;

  const [innerDate, setInnerDate] = useState<Date | undefined>(
    date !== undefined ? startOfDay(new Date(date * 1000)) : undefined,
  ); // "YYYY-MM-DD"

  const [innerTime, setInnerTime] = useState<Date | undefined>(
    time !== undefined ? parseWithFormat(time, 'HH:mm') : undefined,
  ); // "HH:mm"

  const change = useRef<NonCancelableChangeDetails<DateTimePickerChangeReason> | null>(null);

  useEffect(() => {
    const details = change.current ?? withoutCancel(createChangeDetails('imperative'));
    change.current = null;
    if (onValueChange) {
      const unixDate = innerDate ? getUnixTime(innerDate) : undefined;
      const formattedTime = innerTime ? formatLegacy(innerTime, 'HH:mm') : undefined;
      const dateTime = unixDate && formattedTime && innerDate ? withTimeOf(innerDate, innerTime) : null;
      onValueChange(dateTime, { ...details, date: unixDate, time: formattedTime });
    }
  }, [innerDate, innerTime]);

  const handleDateChange = (newDate: number | null | undefined, details: DatePickerValueChangeDetails) => {
    if (newDate) {
      change.current = details;
      setInnerDate(startOfDay(new Date(newDate)));
    }
  };

  const handleTimeChange = (_value: string, { option, ...details }: TimePickerChangeDetails) => {
    const newTime = option?.value;
    if (typeof newTime === 'string') {
      change.current = details;
      const format = newTime.includes('AM') || newTime.includes('PM') ? 'hh:mm A' : 'HH:mm';
      setInnerTime(parseWithFormat(newTime, format));
    }
  };

  /**
   * Return view
   * ---
   */
  return (
    <div data-slot="date-time-picker" ref={pickerRef} className={styles.container}>
      <DatePicker
        label={labelDate ?? 'Start date'}
        locale={locale}
        disablePast={disablePast}
        onValueChange={handleDateChange}
        value={innerDate?.valueOf()}
        minDate={minDate}
        maxDate={maxDate}
        required={true}
      />
      <TimePicker
        value={innerTime ? formatLegacy(innerTime, 'HH:mm') : ''}
        label={labelTime ?? 'Start time'}
        showAmPm={!!showAmPm}
        hourListType={'half'}
        onValueChange={handleTimeChange}
        min={minTime}
        freeSolo={freeSolo}
        max={maxTime}
      />
    </div>
  );
};
