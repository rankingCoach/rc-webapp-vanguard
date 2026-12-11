// Calendar operations adapted from @mui/x-date-pickers@9.17.0 AdapterMoment (MIT), on Date + date-fns.
//
// Each operation reproduces what moment 2.30.1 did for the same call (pinned against the old moment adapter in
// `_calendar-adapter.differential.spec.ts`). All operations return new Dates; inputs are never mutated.
//
// Locale: shipped code passes none, which is moment's default `en` exactly as Vanguard's bundled moment always ran it
// (week starts Sunday; English names). A date-fns `Locale` may be passed (tests only today): it sets the week start
// and the names (`formatLegacy` hands it to date-fns).
import { formatLegacy, isValidDate } from '@helpers/_internal/legacy-date';
import { addDays as addDaysFns, addMonths as addMonthsFns, addYears as addYearsFns, type Locale } from 'date-fns';

export type CalendarUnit = 'day' | 'month' | 'year';

const invalid = () => new Date(Number.NaN);
const isLeapYear = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

/** moment's `startOfDate(y, m, d)`: local midnight of a calendar day (years 0–99 kept as such). */
const localMidnight = (year: number, month: number, day: number) => {
  const result = new Date(2000, 0, 1);
  result.setFullYear(year, month, day);
  result.setHours(0, 0, 0, 0);
  return result;
};

/** Strict `moment(text, format, true)` for the field formats (MM, DD, YYYY and literal separators). */
const parseStrict = (text: string, format: string): Date => {
  const order: string[] = [];
  const source = format.replace(/(YYYY|MM|DD)|([.*+?^${}()|[\]\\/-])|(.)/g, (_, token, special, plain) => {
    if (token) {
      order.push(token);
      return token === 'YYYY' ? '(\\d{4})' : '(\\d\\d)';
    }
    return special ? `\\${special}` : plain;
  });
  const match = new RegExp(`^${source}$`).exec(text);
  if (!match || order.length === 0) return invalid();
  const part = (token: string) => {
    const index = order.indexOf(token);
    return index < 0 ? undefined : Number(match[index + 1]);
  };
  const now = new Date();
  const year = part('YYYY') ?? now.getFullYear();
  const month = (part('MM') ?? 1) - 1;
  const day = part('DD') ?? 1;
  if (month < 0 || month > 11) return invalid();
  const daysInMonth = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month];
  if (day < 1 || day > daysInMonth) return invalid();
  return localMidnight(year, month, day);
};

export const createCalendarAdapter = (locale?: Locale) => {
  const weekStartsOn = locale?.options?.weekStartsOn ?? 0;

  const isValid = (value: Date) => isValidDate(value);
  const copy = (value: Date) => new Date(value.getTime());
  /** Apply `fn` to a copy; invalid stays invalid (moment's setters are no-ops on an invalid moment). */
  const edit = (value: Date, fn: (date: Date) => void) => {
    const result = copy(value);
    if (isValid(result)) fn(result);
    return result;
  };

  const start = (value: Date, unit: CalendarUnit) => {
    if (!isValid(value)) return copy(value);
    const [y, m, d] = [value.getFullYear(), value.getMonth(), value.getDate()];
    return unit === 'day' ? localMidnight(y, m, d) : unit === 'month' ? localMidnight(y, m, 1) : localMidnight(y, 0, 1);
  };
  const end = (value: Date, unit: CalendarUnit) => {
    if (!isValid(value)) return copy(value);
    const [y, m, d] = [value.getFullYear(), value.getMonth(), value.getDate()];
    const next =
      unit === 'day'
        ? localMidnight(y, m, d + 1)
        : unit === 'month'
          ? localMidnight(y, m + 1, 1)
          : localMidnight(y + 1, 0, 1);
    return new Date(next.getTime() - 1);
  };
  const weekday = (value: Date) => (value.getDay() - weekStartsOn + 7) % 7;
  const startOfWeek = (value: Date) =>
    isValid(value)
      ? localMidnight(value.getFullYear(), value.getMonth(), value.getDate() - weekday(value))
      : copy(value);
  const endOfWeek = (value: Date) =>
    isValid(value)
      ? new Date(
          localMidnight(value.getFullYear(), value.getMonth(), value.getDate() - weekday(value) + 7).getTime() - 1,
        )
      : copy(value);
  const addDays = (value: Date, amount: number) => addDaysFns(value, amount);

  const getWeekArray = (value: Date) => {
    const last = endOfWeek(end(value, 'month'));
    const weeks: Date[][] = [];
    for (let day = startOfWeek(start(value, 'month')); day.getTime() < last.getTime(); ) {
      const week: Date[] = [];
      for (let index = 0; index < 7; index++) {
        week.push(day);
        const next = addDays(day, 1);
        // A clock change at midnight can make the addition end on the same calendar day.
        day = next.getDate() === day.getDate() ? start(new Date(next.getTime() + 12 * 3_600_000), 'day') : next;
      }
      weeks.push(week);
    }
    return weeks;
  };

  // moment's isBefore / isAfter / isSame with a unit: false when either side is invalid.
  const isBefore = (value: Date, other: Date, unit: CalendarUnit) =>
    isValid(value) && isValid(other) && end(value, unit).getTime() < other.getTime();
  const isAfter = (value: Date, other: Date, unit: CalendarUnit) =>
    isValid(value) && isValid(other) && other.getTime() < start(value, unit).getTime();
  const isSame = (value: Date, other: Date, unit: CalendarUnit) =>
    isValid(value) &&
    isValid(other) &&
    start(value, unit).getTime() <= other.getTime() &&
    other.getTime() <= end(value, unit).getTime();

  const format = (value: Date, pattern: string) => formatLegacy(value, pattern, false, locale);

  return {
    now: () => new Date(),
    fromTimestamp: (milliseconds: number) => new Date(milliseconds),
    fromUnix: (seconds: number) => new Date(seconds * 1000),
    isValid,
    getYear: (value: Date) => value.getFullYear(),
    format,
    parse: parseStrict,
    setMonth: (value: Date, month: number) =>
      edit(value, (date) => {
        const lastDay = new Date(date.getFullYear(), month + 1, 0).getDate();
        date.setMonth(month, Math.min(date.getDate(), lastDay));
      }),
    daysInMonth: (value: Date) =>
      isValid(value) ? new Date(value.getFullYear(), value.getMonth() + 1, 0).getDate() : Number.NaN,
    start,
    end,
    setDayOfMonth: (value: Date, day: number) => edit(value, (date) => date.setDate(day)),
    setYear: (value: Date, year: number) =>
      edit(value, (date) => {
        const [month, day] = [date.getMonth(), date.getDate()];
        date.setFullYear(year, month, day === 29 && month === 1 && !isLeapYear(year) ? 28 : day);
      }),
    addDays,
    addMonths: (value: Date, amount: number) => addMonthsFns(value, amount),
    addYears: (value: Date, amount: number) => addYearsFns(value, amount),
    startOfWeek,
    endOfWeek,
    getWeekArray,
    isBefore,
    isAfter,
    isSame,
    isSameDay: (value: Date, other: Date) => isSame(value, other, 'day'),
    isSameOrBefore: (value: Date, other: Date, unit: CalendarUnit) =>
      isSame(value, other, unit) || isBefore(value, other, unit),
    isSameOrAfter: (value: Date, other: Date, unit: CalendarUnit) =>
      isSame(value, other, unit) || isAfter(value, other, unit),
    /** moment `isBetween(from, to, unit, '[]')`. */
    isBetweenInclusive: (value: Date, from: Date, to: Date, unit: CalendarUnit) =>
      isValid(value) && isValid(from) && isValid(to) && !isBefore(value, from, unit) && !isAfter(value, to, unit),
    /** `day.hours(h).minutes(m).seconds(s).milliseconds(ms)` from `time`; an invalid time leaves `day` as it is. */
    mergeDateAndTime: (day: Date, time: Date) =>
      edit(day, (date) => {
        if (!isValid(time)) return;
        date.setHours(time.getHours());
        date.setMinutes(time.getMinutes());
        date.setSeconds(time.getSeconds());
        date.setMilliseconds(time.getMilliseconds());
      }),
  };
};
