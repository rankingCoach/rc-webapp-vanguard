import { formatLegacy, parseLegacy, parseWithFormat } from '@helpers/_internal/legacy-date';
import { addDays, getUnixTime, isAfter, isValid, setHours, setMinutes, setSeconds, startOfDay } from 'date-fns';

/** Hour and minute of `moment(time, 'HH:mm')` (local) or `moment.utc(time, 'HH:mm')`; NaN when invalid. */
const timeOf = (time: string, utc = false): [number, number] => {
  const parsed = parseWithFormat(time, 'HH:mm', utc);
  return utc ? [parsed.getUTCHours(), parsed.getUTCMinutes()] : [parsed.getHours(), parsed.getMinutes()];
};

/** `.local().hour(h).minute(m).second(0)`: like moment, a NaN value leaves that field unchanged. */
const withLocalTime = (date: Date, [hours, minutes]: [number, number]): Date => {
  let result = new Date(date.getTime());
  if (!isValid(result)) return result;
  if (!Number.isNaN(hours)) result = setHours(result, hours);
  if (!Number.isNaN(minutes)) result = setMinutes(result, minutes);
  return setSeconds(result, 0);
};

const toMs = (date: number) => (String(date).length === 10 ? date * 1000 : date);

/**
 *
 * BACKEND ---> FRONTEND
 *
 * Backend provides date in format: YYYY-MM-DD HH:mm:ss (php: Y-m-d H:s:i)
 * Our DateTimePicker component requires format:
 *  - date: unix timestamp (seconds)
 *  - time: HH:mm (24h format)
 */
export const mapBackendDateToDateTimePicker = (date: string) => {
  // Parse the input date string as UTC
  const dateTime = parseWithFormat(date, 'YYYY-MM-DD HH:mm:ss', true);

  return {
    // Start of the day in local time, in seconds
    date: getUnixTime(startOfDay(dateTime)),

    // Time in "HH:mm" format in local time
    time: formatLegacy(dateTime, 'HH:mm'),

    // Date and time in "YYYY-MM-DD HH:mm" format in local time
    dateTime: formatLegacy(dateTime, 'YYYY-MM-DD HH:mm'),
  };
};

export const isBackendDateAfterNow = (date: string) => {
  return isAfter(parseWithFormat(date, 'YYYY-MM-DD HH:mm:ss'), new Date());
};

export const mapToBackendDate = (date: number, time: string = '00:00') => {
  return formatLegacy(withLocalTime(new Date(toMs(date)), timeOf(time, true)), 'YYYY-MM-DD HH:mm:ss');
};

/**
 * FRONTEND ---> BACKEND
 */
export const mapDateTimePickerToBackendDate = (date: number, time: string = '00:00') => {
  return formatLegacy(withLocalTime(new Date(toMs(date)), timeOf(time)), 'YYYY-MM-DD HH:mm:ss', true);
};

/**
 * FRONTEND ---> BACKEND + 1 DAY
 */
export const mapDateTimePickerToBackendDatePlusOneDay = (date: number, time: string = '00:00') => {
  return formatLegacy(addDays(withLocalTime(new Date(toMs(date)), timeOf(time)), 1), 'YYYY-MM-DD HH:mm:ss', true);
};

/**
 * FRONTEND ---> UNIX
 *
 * Useful for comparisons
 */
export const mapDateTimePickerToUnix = (date: number, time: string = '00:00') => {
  return getUnixTime(withLocalTime(new Date(date * 1000), timeOf(time)));
};

/**
 * FRONTEND ---> toLocaleString()
 */
export const mapDateTimePickerToLocaleString = (date: string) => {
  return new Date(date).toLocaleString();
};

export const isDateTimePickerAfterNow = (date: number, time: string = '00:00') => {
  // round trip through moment's default format (drops milliseconds), as before
  const dateTime = formatLegacy(withLocalTime(new Date(date * 1000), timeOf(time)));
  return isAfter(parseLegacy(dateTime), new Date());
};
