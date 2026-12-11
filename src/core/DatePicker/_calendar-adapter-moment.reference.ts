// TEST-ONLY reference: calendar-adapter.ts as it was on moment (55e17988), plus the moment value methods the
// DatePicker internals called directly. The Date adapter is compared against it in _calendar-adapter.differential.spec.ts.
// Calendar operations adapted from @mui/x-date-pickers@9.17.0 AdapterMoment (MIT).
import moment, { type Moment, type unitOfTime } from 'moment';

export const createMomentCalendarAdapter = (locale: string) => {
  const localize = (value: Moment) => value.clone().locale(locale);
  const startOfWeek = (value: Moment) => localize(value).startOf('week');
  const endOfWeek = (value: Moment) => localize(value).endOf('week');
  const addDays = (value: Moment, amount: number) => value.clone().add(amount, 'days');
  const getWeekArray = (value: Moment) => {
    const end = endOfWeek(value.clone().endOf('month'));
    const weeks: Moment[][] = [];

    for (let day = startOfWeek(value.clone().startOf('month')); day.isBefore(end); ) {
      const week: Moment[] = [];
      for (let index = 0; index < 7; index++) {
        week.push(day);
        const next = addDays(day, 1);
        // A clock change at midnight can make the addition end on the same calendar day.
        day = next.date() === day.date() ? next.add(12, 'hours').startOf('day') : next;
      }
      weeks.push(week);
    }
    return weeks;
  };

  return {
    now: () => moment().locale(locale),
    localize,
    format: (value: Moment, pattern: string) => localize(value).format(pattern),
    parse: (value: string, pattern: string) => moment(value, pattern, locale, true),
    setMonth: (value: Moment, month: number) => value.clone().month(month),
    daysInMonth: (value: Moment) => value.daysInMonth(),
    start: (value: Moment, unit: unitOfTime.StartOf) => value.clone().startOf(unit),
    end: (value: Moment, unit: unitOfTime.StartOf) => value.clone().endOf(unit),
    setDayOfMonth: (value: Moment, day: number) => value.clone().date(day),
    setYear: (value: Moment, year: number) => value.clone().year(year),
    addDays,
    addMonths: (value: Moment, amount: number) => value.clone().add(amount, 'months'),
    addYears: (value: Moment, amount: number) => value.clone().add(amount, 'years'),
    startOfWeek,
    endOfWeek,
    getWeekArray,
    isSameDay: (value: Moment, other: Moment) => value.isSame(other, 'day'),
    mergeDateAndTime: (day: Moment, time: Moment) =>
      day.clone().hours(time.hours()).minutes(time.minutes()).seconds(time.seconds()).milliseconds(time.milliseconds()),
    // value methods the internals called on Moments directly
    isValid: (value: Moment) => value.isValid(),
    fromTimestamp: (value: number) => moment(value),
    fromUnix: (seconds: number) => moment.unix(seconds),
    isBefore: (value: Moment, other: Moment, unit: unitOfTime.StartOf) => value.isBefore(other, unit),
    isAfter: (value: Moment, other: Moment, unit: unitOfTime.StartOf) => value.isAfter(other, unit),
    isSame: (value: Moment, other: Moment, unit: unitOfTime.StartOf) => value.isSame(other, unit),
    getYear: (value: Moment) => value.year(),
    isSameOrBefore: (value: Moment, other: Moment, unit: unitOfTime.StartOf) => value.isSameOrBefore(other, unit),
    isSameOrAfter: (value: Moment, other: Moment, unit: unitOfTime.StartOf) => value.isSameOrAfter(other, unit),
    isBetweenInclusive: (value: Moment, from: Moment, to: Moment, unit: unitOfTime.StartOf) =>
      value.isBetween(from, to, unit, '[]'),
  };
};
