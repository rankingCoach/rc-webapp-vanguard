import { isDateObject } from '@helpers/_internal/legacy-date';
import { DateFormatType, formatDateBasedOnLocale } from '@helpers/format-date-based-on-locale';
import { useFormattingEnvironment } from '@vanguard/VanguardEnvironment/missing-environment-warning';

// ISO 8601 date, optional time, optional zone: the forms moment parses without a format string.
const ISO_DATE =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3})\d*)?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i;

/**
 * moment's overflow check for ISO parts: month 1-12, a day that exists in that month (leap years included), hour 0-23
 * or exactly 24:00:00.000 (the next midnight), minute and second 0-59. Out of range → invalid, never rolled over.
 */
const isInRangeLikeMoment = (
  year: number,
  month: number,
  day: number,
  hours: number,
  minutes: number,
  seconds: number,
  millis: number,
): boolean => {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth) return false;
  if (hours === 24) return minutes === 0 && seconds === 0 && millis === 0;
  return hours <= 23 && minutes <= 59 && seconds <= 59;
};

/**
 * Reads a date string the way rc-webapp's hook did with moment, without moment:
 * 1. `parseUtcToLocal` false (`moment(value)`): a zone-less value is local time, a value with a zone is that instant.
 * 2. `parseUtcToLocal` true (`moment.utc(value).local()`): a zone-less value is UTC.
 * Strings that are not ISO 8601 go to the Date parser (moment's own fallback). Invalid → undefined.
 */
export const parseDateInput = (value: string, parseUtcToLocal: boolean): Date | undefined => {
  const match = ISO_DATE.exec(value.trim());
  if (!match) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
  }
  const [, year, month, day, hours = '0', minutes = '0', seconds = '0', millis = '0', zone] = match;
  if (
    !isInRangeLikeMoment(
      Number(year),
      Number(month),
      Number(day),
      Number(hours),
      Number(minutes),
      Number(seconds),
      Number(millis),
    )
  ) {
    return undefined;
  }
  const parts = [
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hours),
    Number(minutes),
    Number(seconds),
    Number(millis.padEnd(3, '0')),
  ] as const;
  let time: number;
  if (zone) {
    const offset =
      zone.toUpperCase() === 'Z'
        ? 0
        : (zone.startsWith('-') ? -1 : 1) * (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(-2)));
    time = Date.UTC(...parts) - offset * 60_000;
  } else if (parseUtcToLocal) {
    time = Date.UTC(...parts);
  } else {
    time = new Date(...parts).getTime();
  }
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

/**
 * rc-webapp's `@custom-hooks/use-format-date-based-on-locale` (same signature, same output), with the locale from the
 * VanguardEnvironment instead of `state.Location.locale`, and without moment. A value that is missing or invalid
 * formats the current moment, as in rc-webapp. A `timeZone` argument wins over the environment's.
 */
export const useFormatDateBasedOnLocale = (): ((
  value?: Date | string,
  type?: DateFormatType,
  parseUtcToLocal?: boolean,
  timeZone?: string,
) => string) => {
  const environment = useFormattingEnvironment('useFormatDateBasedOnLocale', ['locale']);

  return (value, type = 'date', parseUtcToLocal = false, timeZone) => {
    let dateToFormat: Date | undefined;

    if (typeof value === 'string') {
      dateToFormat = parseDateInput(value, parseUtcToLocal);
    } else if (isDateObject(value)) {
      dateToFormat = value;
    }

    if (!dateToFormat) {
      dateToFormat = new Date(); // fallback if invalid
    }

    return formatDateBasedOnLocale(dateToFormat, {
      locale: environment.locale,
      type,
      timeZone: timeZone ?? environment.timeZone,
    });
  };
};
