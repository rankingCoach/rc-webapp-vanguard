import { DateFormatType, formatDateBasedOnLocale } from '@helpers/format-date-based-on-locale';
import { useVanguardEnvironment } from '@vanguard/VanguardEnvironment/VanguardEnvironment';

// ISO 8601 date, optional time, optional zone: the forms moment parses without a format string.
const ISO_DATE =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3})\d*)?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i;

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
  return Number.isNaN(date.getTime()) || Number(month) > 12 || Number(day) > 31 ? undefined : date;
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
  const environment = useVanguardEnvironment();

  return (value, type = 'date', parseUtcToLocal = false, timeZone) => {
    let dateToFormat: Date | undefined;

    if (typeof value === 'string') {
      dateToFormat = parseDateInput(value, parseUtcToLocal);
    } else if (value instanceof Date) {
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
