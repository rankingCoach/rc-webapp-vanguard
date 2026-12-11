import { DatePicker } from '@vanguard/DatePicker/DatePicker';
import { SelectOnChange, SelectOptionProp } from '@vanguard/Select/Select';
import { TimePicker } from '@vanguard/TimePicker/TimePicker';
import { formatLegacy, isValidDate, parseWithFormat } from '@helpers/_internal/legacy-date';
import { getUnixTime, startOfDay } from 'date-fns';
import React, { ChangeEvent, MutableRefObject, useEffect, useState } from 'react';

import styles from './DateTimePicker.module.scss';

export interface DateTimePickerProps {
  date?: number;
  time?: string;
  onChange?: (date?: number, time?: string, dateTime?: Date | null | undefined) => void;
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
    onChange,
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

  useEffect(() => {
    if (onChange) {
      const unixDate = innerDate ? getUnixTime(innerDate) : undefined;
      const formattedTime = innerTime ? formatLegacy(innerTime, 'HH:mm') : undefined;

      let dateTime: undefined | Date = undefined;
      if (unixDate && formattedTime && innerDate) {
        dateTime = withTimeOf(innerDate, innerTime);
      }

      onChange(unixDate, formattedTime, dateTime);
    }
  }, [innerDate, innerTime]);

  const handleDateChange = (newDate?: number) => {
    if (newDate) {
      setInnerDate(startOfDay(new Date(newDate)));
    }
  };

  const handleTimeChange: SelectOnChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    selectedOpt: SelectOptionProp,
  ) => {
    const newTime = selectedOpt?.value;
    if (typeof newTime === 'string') {
      if (newTime.includes('AM') || newTime.includes('PM')) {
        setInnerTime(parseWithFormat(newTime, 'hh:mm A'));
      } else {
        setInnerTime(parseWithFormat(newTime, 'HH:mm'));
      }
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
        onChange={handleDateChange}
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
        onChange={handleTimeChange}
        min={minTime}
        freeSolo={freeSolo}
        max={maxTime}
      />
    </div>
  );
};
