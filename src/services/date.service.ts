import { formatLegacy, parseLegacy } from '@helpers/_internal/legacy-date';
import { subDays, subHours, subMilliseconds, subMinutes, subMonths, subSeconds, subWeeks, subYears } from 'date-fns';

/** The units moment's `subtract(amount, unit)` accepted here (singular, plural and short forms). */
export type DateServiceUnit =
  | 'year'
  | 'years'
  | 'y'
  | 'quarter'
  | 'quarters'
  | 'Q'
  | 'month'
  | 'months'
  | 'M'
  | 'week'
  | 'weeks'
  | 'w'
  | 'day'
  | 'days'
  | 'd'
  | 'hour'
  | 'hours'
  | 'h'
  | 'minute'
  | 'minutes'
  | 'm'
  | 'second'
  | 'seconds'
  | 's'
  | 'millisecond'
  | 'milliseconds'
  | 'ms';

const SUBTRACT: Record<string, (date: Date, amount: number) => Date> = {
  y: subYears,
  Q: (date, amount) => subMonths(date, amount * 3),
  M: subMonths,
  w: subWeeks,
  d: subDays,
  h: subHours,
  m: subMinutes,
  s: subSeconds,
  ms: subMilliseconds,
};
const UNIT_KEY: Record<DateServiceUnit, string> = {
  year: 'y',
  years: 'y',
  y: 'y',
  quarter: 'Q',
  quarters: 'Q',
  Q: 'Q',
  month: 'M',
  months: 'M',
  M: 'M',
  week: 'w',
  weeks: 'w',
  w: 'w',
  day: 'd',
  days: 'd',
  d: 'd',
  hour: 'h',
  hours: 'h',
  h: 'h',
  minute: 'm',
  minutes: 'm',
  m: 'm',
  second: 's',
  seconds: 's',
  s: 's',
  millisecond: 'ms',
  milliseconds: 'ms',
  ms: 'ms',
};

class DateService {
  now(): string {
    return new Date().toISOString().split('T')[0];
  }

  /** `moment().subtract(amount, unit)`; a numeric string counts as its number, null/undefined as 0. */
  subtract(amount: number | string | null | undefined, unit: DateServiceUnit): string {
    const value = amount == null || Number.isNaN(+amount) ? 0 : +amount;
    return SUBTRACT[UNIT_KEY[unit]](new Date(), value).toISOString().split('T')[0];
  }

  serverFormat(date: Date): string {
    return formatLegacy(parseLegacy(date?.toISOString()), 'YYYY-MM-DD');
  }

  dateFormat(date: Date): string {
    return formatLegacy(parseLegacy(date?.toISOString()), 'MM/DD/YYYY');
  }
  dateAndTimeFormat(date: Date): string {
    // 'MM' after the hour is the month (kept as it was)
    return formatLegacy(parseLegacy(date?.toISOString()), 'DD MMM, HH:MM');
  }
  dayAndMonthFormat(date: Date): string {
    return formatLegacy(parseLegacy(date?.toISOString()), 'DD MMM');
  }
}

export const dateService = new DateService();
