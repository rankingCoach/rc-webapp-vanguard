/**
 * Consumer compatibility (watchdog, 2026-12-04): `DateRangeInitialProps` (`DateRange` / `DateRangeModal`
 * `initialValue`) was typed `Date | Moment`. Vanguard no longer ships moment, but a consumer (rc-webapp) may still
 * hand in its own moment instance. It must give the same range as the equivalent Date.
 * moment is a devDependency here, standing in for the consumer's copy.
 */
import moment from 'moment';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../../../test-utils/test-utils';
import { DateRange, type DateRangeInitialProps } from './DateRange';

const lastSelection = (initialValue: DateRangeInitialProps) => {
  const onChange = vi.fn();
  const { unmount } = render(<DateRange initialValue={initialValue} onChange={onChange} />);
  const { startDate, endDate } = onChange.mock.calls.at(-1)?.[0].selection ?? {};
  unmount();
  const ms = (d: unknown) => (d instanceof Date ? d.getTime() : String(d));
  return [ms(startDate), ms(endDate), startDate instanceof Date, endDate instanceof Date];
};

describe('DateRange initialValue: a consumer moment gives the same range as a Date', () => {
  const cases: Array<[string, () => moment.Moment]> = [
    ['local midnight', () => moment('2024-03-10T00:00:00')],
    ['local, DST change day', () => moment('2024-03-31T02:30:00')],
    ['utc mode', () => moment.utc('2024-10-27T01:30:00Z')],
    ['leap day, ms', () => moment('2024-02-29T23:59:59.999')],
    ['with a foreign locale', () => moment('2024-01-15T12:00:00').locale('de')],
  ];

  it.each(cases)('%s', (_name, asMoment) => {
    const start = asMoment();
    const end = asMoment().add(5, 'days');
    const fromMoment = lastSelection({ startDate: start, endDate: end });
    const fromDate = lastSelection({ startDate: start.toDate(), endDate: end.toDate() });
    expect(fromMoment).toEqual(fromDate);
    expect(fromMoment).toEqual([start.valueOf(), end.valueOf(), true, true]);
  });

  it('an invalid moment fails exactly like an invalid Date (react-date-range rejects the interval)', () => {
    const silence = vi.spyOn(console, 'error').mockImplementation(() => {});
    const outcome = (initialValue: DateRangeInitialProps) => {
      try {
        return lastSelection(initialValue);
      } catch (e) {
        return `${(e as Error).name}: ${(e as Error).message}`;
      }
    };
    const fromMoment = outcome({ startDate: moment.invalid(), endDate: moment.invalid() });
    expect(fromMoment).toEqual(outcome({ startDate: new Date(Number.NaN), endDate: new Date(Number.NaN) }));
    expect(fromMoment).toBe('RangeError: Invalid interval');
    silence.mockRestore();
  });

  it('null / undefined bounds stay undefined', () => {
    expect(lastSelection({ startDate: null, endDate: undefined })).toEqual(['undefined', 'undefined', false, false]);
  });
});
