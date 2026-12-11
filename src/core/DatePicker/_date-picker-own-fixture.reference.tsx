/**
 * TEST-ONLY bridge between the Moment-based differential harnesses (which also drive frozen MUI X + AdapterMoment) and
 * the own DateCalendar / DateField, which take and emit Date since moment left Vanguard (watchdog ruling D.1,
 * 2026-12-04).
 *
 * 1. Moment props go in as the same instant (`toDate()`); emitted Dates come back as Moments of the same instant.
 * 2. Object identity survives the round trip: one Date per Moment and one Moment per Date (WeakMaps), so "same
 *    object" checks inside the components and the harness's `identity` field mean what they meant before.
 * 3. Locale: the harness's moment locale name becomes a date-fns locale object (test-only; shipped code passes none).
 *    A Date carries no locale, so a Moment made here from an emitted Date gets the fixture's locale name: our side's
 *    `.locale()` is the fixture's, not the component's (ruling D.1: dropped from our side of the comparison).
 */
import type { Locale } from 'date-fns';
import { de, enGB, ro } from 'date-fns/locale';
import moment, { type Moment } from 'moment';
import React, { useMemo } from 'react';
import type { CalendarFixtureProps } from './_DateCalendar.mui-reference';
import type { DateFieldFixtureProps } from './_DateField.mui-reference';
import { createCalendarAdapter } from './calendar-adapter';
import { DateCalendar } from './DateCalendar';
import { DateField } from './DateField';
import type { LegacyDatePickerProps } from './_DatePicker.mui-reference';
import { DatePicker } from './DatePicker';

const FNS_LOCALES: Record<string, Locale | undefined> = { en: undefined, 'en-gb': enGB, de, ro };

export const fnsLocale = (name: string): Locale | undefined => {
  if (!(name in FNS_LOCALES)) throw new Error(`no date-fns locale mapped for moment locale '${name}'`);
  return FNS_LOCALES[name];
};

const dates = new WeakMap<Moment, Date>();
const moments = new WeakMap<Date, Moment>();

export const asDate = (value: Moment): Date => {
  const known = dates.get(value);
  if (known) return known;
  const date = value.toDate();
  dates.set(value, date);
  moments.set(date, value);
  return date;
};

export const asMoment = (value: Date, locale: string): Moment => {
  const known = moments.get(value);
  if (known) return known;
  const created = moment(value).locale(locale);
  moments.set(value, created);
  dates.set(created, value);
  return created;
};

function optionalDate(value: unknown): Date | null | undefined;
function optionalDate(value: unknown) {
  return value == null ? value : asDate(value as Moment);
}

type Handler = ((...args: never[]) => unknown) | undefined;
const bridge = <F extends Handler>(handler: F, locale: string) =>
  handler &&
  ((value: Date | null, ...rest: unknown[]) =>
    (handler as unknown as (...args: unknown[]) => unknown)(value === null ? null : asMoment(value, locale), ...rest));

export const DateCalendarOwn = ({
  locale,
  value,
  referenceDate,
  minDate,
  maxDate,
  onChange,
  onMonthChange,
  onYearChange,
  ...rest
}: CalendarFixtureProps) => (
  <DateCalendar
    {...rest}
    locale={fnsLocale(locale)}
    value={optionalDate(value)}
    referenceDate={optionalDate(referenceDate) ?? undefined}
    minDate={optionalDate(minDate) ?? undefined}
    maxDate={optionalDate(maxDate) ?? undefined}
    onChange={bridge(onChange as Handler, locale)}
    onMonthChange={bridge(onMonthChange as Handler, locale)}
    onYearChange={bridge(onYearChange as Handler, locale)}
  />
);

export const DateFieldOwn = ({
  locale,
  value,
  referenceDate,
  minDate,
  maxDate,
  onChange,
  onError,
  ...rest
}: DateFieldFixtureProps) => (
  <DateField
    {...rest}
    label={rest.label as React.ReactNode}
    locale={fnsLocale(locale)}
    value={optionalDate(value)}
    referenceDate={optionalDate(referenceDate) ?? undefined}
    minDate={optionalDate(minDate) ?? undefined}
    maxDate={optionalDate(maxDate) ?? undefined}
    onChange={bridge(onChange as Handler, locale)}
    onError={
      onError &&
      ((error, next) =>
        (onError as unknown as (...args: unknown[]) => unknown)(error, next === null ? null : asMoment(next, locale)))
    }
  />
);

/**
 * The Date calendar adapter seen through Moments (same instants), for harnesses written against AdapterMoment. A result
 * gets its input's moment locale name, as a moment operation on a clone would (fixture-supplied, see 3. above).
 */
export const ownAdapterAsMoment = (locale: string) => {
  const adapter = createCalendarAdapter(fnsLocale(locale));
  const like = (input: Moment) => (value: Date) => asMoment(value, input.locale());
  return {
    addDays: (value: Moment, amount: number) => like(value)(adapter.addDays(asDate(value), amount)),
    addMonths: (value: Moment, amount: number) => like(value)(adapter.addMonths(asDate(value), amount)),
    addYears: (value: Moment, amount: number) => like(value)(adapter.addYears(asDate(value), amount)),
    startOfWeek: (value: Moment) => like(value)(adapter.startOfWeek(asDate(value))),
    endOfWeek: (value: Moment) => like(value)(adapter.endOfWeek(asDate(value))),
    getWeekArray: (value: Moment) => adapter.getWeekArray(asDate(value)).map((week) => week.map(like(value))),
    isSameDay: (value: Moment, other: Moment) => adapter.isSameDay(asDate(value), asDate(other)),
  };
};

/** Retains the frozen picker harness's value-only callback on both sides of the comparison. */
export const DatePickerOwnLegacy = ({ onChange, ...props }: LegacyDatePickerProps) => {
  const valueChange = useMemo(() => onChange && ((next: number | null | undefined) => onChange(next)), [onChange]);
  return <DatePicker {...props} onValueChange={valueChange} />;
};
