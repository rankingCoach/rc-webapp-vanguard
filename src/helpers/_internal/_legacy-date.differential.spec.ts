/**
 * legacy-date vs moment 2.30.1 (devDependency, reference only). Every case compares against moment itself, in each
 * time zone the V2 time-zone cells use plus half-hour and southern-hemisphere zones, on DST change days, month ends,
 * the leap day, midnight and invalid input.
 */
import { addDays, addHours, addMonths, addWeeks, addYears, subDays, subMonths } from 'date-fns';
import moment from 'moment';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { formatLegacy, monthsShortEn, parseLegacy, parseWithFormat, weekdaysShortEn } from './legacy-date';

const ZONES = ['UTC', 'Europe/Berlin', 'Europe/Bucharest', 'America/Los_Angeles', 'Asia/Kolkata', 'Pacific/Auckland'];

/** Instants around the edges that move formatting: DST days in both hemispheres, month ends, leap day, midnight. */
const instants = (): Date[] => {
  const local: Array<[number, number, number, number?, number?, number?, number?]> = [
    [2024, 0, 1],
    [2023, 11, 31, 23, 59, 59, 999],
    [2024, 1, 29],
    [2024, 1, 29, 12, 30],
    [2023, 1, 28, 23, 59],
    [2024, 2, 31, 0, 0],
    [2024, 2, 31, 1, 30],
    [2024, 2, 31, 2, 30],
    [2024, 2, 31, 3, 30],
    [2024, 2, 10, 2, 30],
    [2024, 3, 7, 2, 30],
    [2024, 8, 29, 2, 30],
    [2024, 9, 27, 0, 0],
    [2024, 9, 27, 2, 30],
    [2024, 9, 27, 3, 30],
    [2024, 10, 3, 1, 30],
    [2024, 3, 30, 23, 59, 59],
    [2024, 5, 30, 12],
    [2024, 11, 31, 12],
    [2025, 0, 1, 0, 0, 0, 1],
    [2021, 0, 3, 9, 5, 7, 45],
    [2026, 11, 28, 13, 0],
    [2027, 0, 1, 11, 59],
    [2000, 0, 1],
    [1999, 11, 31, 22],
    [2015, 11, 31, 18, 7],
  ];
  return [
    ...local.map(([y, m, d, h = 0, mi = 0, s = 0, ms = 0]) => new Date(y, m, d, h, mi, s, ms)),
    new Date(Date.UTC(2024, 2, 31, 1, 0)),
    new Date(Date.UTC(2024, 9, 27, 1, 0)),
    new Date(Date.UTC(2024, 1, 29, 23, 30)),
    new Date(0),
    new Date(1_700_000_000_123),
  ];
};

const PATTERNS = [
  // in use in Vanguard
  'YYYY-MM-DD',
  'YYYY-MM-DDTHH:mm:ss',
  'YYYY-MM-DD HH:mm:ss',
  'YYYY-MM-DD HH:mm',
  'HH:mm',
  'hh:mm A',
  'MM/DD/yyyy h:mm a',
  'MM/DD/yyyy ',
  'DD',
  'm:ss',
  'H:mm:ss',
  'MM/DD/YYYY',
  'DD MMM, HH:MM',
  'DD MMM',
  'DD-MMM-YY',
  'D',
  'MM',
  'MMM',
  'DD/MM/YYYY HH:mm',
  'DD.MM.YYYY hh:mm A',
  'DD-MM-YYYY HH:mm',
  'YYYY/MM/DD hh:mm A',
  // token sweep: the supported tokens (group 4 cut F1–F7; see the guard spec)
  'MM MMM MMMM',
  'D DD',
  'ddd dddd',
  'YY YYYY yyyy',
  'a A H HH h hh',
  'm mm ss',
  'Z',
  '',
];

const ISO_AND_OTHER_STRINGS = [
  '2024-01-15',
  '2024-01-15T10:30',
  '2024-01-15T10:30:45',
  '2024-01-15 10:30:45',
  '2024-01-15T10:30:45.123',
  '2024-01-15T10:30:45,5',
  '2024-01-15T10:30:45.123456',
  '2024-01-15T10:30:45.29',
  '2024-01-15T10:30:45Z',
  '2024-01-15T10:30:45.000Z',
  '2024-01-15T10:30:45+02:00',
  '2024-01-15T10:30:45-0530',
  '2024-01-15T10:30:45+05',
  '2024-01-15T10',
  '2024-01-15T24:00',
  '2024-01-15T24:00:01',
  '2024-02-29T00:00:00',
  '2023-02-29',
  '2024-02-30',
  '2024-13-01',
  '2024-03-31T02:30:00',
  '2024-10-27T02:30:00',
  '2024-03-10T02:30:00',
  '2024-09-29T02:30:00',
  '2024-01',
  '2024-01T10:00',
  '2024',
  '20240115',
  '20240115T103045',
  '20240115T1030',
  '2024-W03-2',
  '2024-W03',
  '2024-W53-1',
  '2020-W53-7',
  '2024W032',
  '2024-015',
  '2024-075',
  '2024-366',
  '2023-366',
  '2024015',
  '+002024-01-15',
  '  2024-01-15',
  '2024-01-15T10:30:45 Z',
  'Mon, 15 Jan 2024 10:30:45 +0100',
  'Tue, 15 Jan 2024 10:30:45 +0100',
  '15 Jan 24 10:30 GMT',
  '15 Jan 2024 10:30:45 PST',
  '15 Jan 2024 10:30:45 Z',
  '31 Feb 2024 10:30 GMT',
  'Mon, 15 Jan 2024 (comment) 10:30:45 +0100',
  '/Date(1700000000000)/',
  'Date(-5)',
  'Jan 15 2024',
  'January 15, 2024 10:30',
  '1',
  '12',
  'abc',
  'not a date',
  '2024/01/15',
  '01/15/2024',
  '15.01.2024',
  '2024-1-5',
  'Sun Jan 14 2024 10:00:00 GMT+0100',
];

const FORMAT_PARSE_CASES: Array<[string, string]> = [
  ['2024-01-15 10:30:45', 'YYYY-MM-DD HH:mm:ss'],
  ['2024-02-29 24:00:00', 'YYYY-MM-DD HH:mm:ss'],
  ['2024-02-29 24:00:01', 'YYYY-MM-DD HH:mm:ss'],
  ['2024-02-30 10:00:00', 'YYYY-MM-DD HH:mm:ss'],
  ['2024-03-31 02:30:00', 'YYYY-MM-DD HH:mm:ss'],
  ['2024-10-27 02:30:00', 'YYYY-MM-DD HH:mm:ss'],
  ['2024-03-10 02:30:00', 'YYYY-MM-DD HH:mm:ss'],
  ['2024-01-15', 'YYYY-MM-DD HH:mm:ss'],
  ['2024-01-15 10:30', 'YYYY-MM-DD HH:mm:ss'],
  ['undefined 10:30', 'YYYY-MM-DD HH:mm:ss'],
  ['2024-01-15 undefined', 'YYYY-MM-DD HH:mm:ss'],
  ['24-01-15 10:30:45', 'YYYY-MM-DD HH:mm:ss'],
  ['x2024y01z15 1:2:3', 'YYYY-MM-DD HH:mm:ss'],
  ['', 'YYYY-MM-DD HH:mm:ss'],
  ['garbage', 'YYYY-MM-DD HH:mm:ss'],
  ['09:30', 'HH:mm'],
  ['9:5', 'HH:mm'],
  ['23:59', 'HH:mm'],
  ['24:00', 'HH:mm'],
  ['25:00', 'HH:mm'],
  ['12:60', 'HH:mm'],
  ['09:30 PM', 'HH:mm'],
  ['0930', 'HH:mm'],
  ['', 'HH:mm'],
  ['09:30 AM', 'hh:mm A'],
  ['09:30 pm', 'hh:mm A'],
  ['12:00 AM', 'hh:mm A'],
  ['12:00 PM', 'hh:mm A'],
  ['12:15 am', 'hh:mm A'],
  ['13:00 PM', 'hh:mm A'],
  ['9:5 p.m.', 'hh:mm A'],
  ['AM', 'hh:mm A'],
  ['15 Dec', 'DD MMM'],
  ['15 dec', 'DD MMM'],
  ['15 December', 'DD MMM'],
  ['5 Janu', 'DD MMM'],
  ['31 Feb', 'DD MMM'],
  ['29 Feb', 'DD MMM'],
  ['1 Mrz', 'DD MMM'],
  ['15 _', 'DD MMM'],
  ['2024-01-15 10:30', 'YYYY-MM-DD HH:mm'],
  // group 2 call sites: DateRangePicker typed day ('D M YYYY'), list-page created filter ('YYYY-MM-DD'),
  // TimePicker limits (getHourFormat; an absent limit is the text 'undefined')
  ['15 3 2024', 'D M YYYY'],
  ['29 2 2024', 'D M YYYY'],
  ['29 2 2023', 'D M YYYY'],
  ['31 4 2024', 'D M YYYY'],
  ['31 3 2024', 'D M YYYY'],
  ['15 3 undefined', 'D M YYYY'],
  ['0 3 2024', 'D M YYYY'],
  ['15 13 2024', 'D M YYYY'],
  ['2024-03-31', 'YYYY-MM-DD'],
  ['2024-03-31T10:00:00', 'YYYY-MM-DD'],
  ['2024-03-31 23:59:59', 'YYYY-MM-DD'],
  ['2024-02-30', 'YYYY-MM-DD'],
  ['undefined', 'YYYY-MM-DD'],
  ['', 'YYYY-MM-DD'],
  ['undefined', 'HH:mm'],
  ['undefined', 'hh:mm A'],
  ['08:00 AM', 'HH:mm'],
  ['05:00 PM', 'hh:mm A'],
  ['17:00', 'hh:mm A'],
  ['x', 'hh:mm A'],
];

const withZone = (zone: string, fn: () => void) => {
  describe(`TZ=${zone}`, () => {
    const previous = process.env.TZ;
    beforeAll(() => {
      process.env.TZ = zone;
      // moment caches the en era start (0001-01-01 local) as a number in the time zone of its first use. A browser
      // never changes zone, so reset it here to what a page in this zone computes.
      const eras = (moment.localeData() as unknown as { _eras: Array<{ since: unknown }> })._eras;
      eras[0].since = '0001-01-01';
      eras[1].since = '0000-12-31';
    });
    afterAll(() => {
      if (previous === undefined) delete process.env.TZ;
      else process.env.TZ = previous;
    });
    fn();
  });
};

describe('legacy-date matches moment 2.30.1 (en, as bundled: initMoment never ran)', () => {
  it('the time zone really switches inside this file', () => {
    const previous = process.env.TZ;
    process.env.TZ = 'Asia/Kolkata';
    const kolkata = new Date(2024, 0, 1).getTimezoneOffset();
    process.env.TZ = 'America/Los_Angeles';
    const la = new Date(2024, 0, 1).getTimezoneOffset();
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
    expect([kolkata, la]).toEqual([-330, 480]);
  });

  it('en name arrays = moment.monthsShort() / moment.weekdaysShort(true), fresh copies', () => {
    expect(monthsShortEn()).toEqual(moment.monthsShort());
    expect(weekdaysShortEn()).toEqual(moment.weekdaysShort(true));
    const first = monthsShortEn();
    first[0] = 'changed';
    expect(monthsShortEn()[0]).toBe('Jan');
  });

  it('bundled moment week rule is en default (Sunday, doy 6), not the Monday of initMoment', () => {
    expect(moment.locale()).toBe('en');
    expect(moment.localeData().firstDayOfWeek()).toBe(0);
    // A locale that is not loaded resolves to the global en. (Under Node, moment would `require('./locale/de')`; the
    // shipped ESM / WordPress bundles guard that with `typeof module`, so in the browser every name resolves to en.)
    expect(moment.localeData('xx-yy').firstDayOfWeek()).toBe(0);
  });

  for (const zone of ZONES) {
    withZone(zone, () => {
      it('formatLegacy (local and utc) = moment(date).format / moment.utc(date).format', () => {
        const diffs: string[] = [];
        for (const date of instants()) {
          for (const pattern of [...PATTERNS, undefined]) {
            const ours = formatLegacy(date, pattern);
            const theirs = moment(date).format(pattern);
            if (ours !== theirs) diffs.push(`local ${date.toISOString()} '${pattern}': ${ours} != ${theirs}`);
            const oursUtc = formatLegacy(date, pattern, true);
            const theirsUtc = moment.utc(date).format(pattern);
            if (oursUtc !== theirsUtc) diffs.push(`utc ${date.toISOString()} '${pattern}': ${oursUtc} != ${theirsUtc}`);
          }
        }
        expect(diffs).toEqual([]);
      });

      it('formatLegacy of an invalid date = moment', () => {
        expect(formatLegacy(new Date(Number.NaN), 'YYYY-MM-DD')).toBe(
          moment(new Date(Number.NaN)).format('YYYY-MM-DD'),
        );
      });

      it('parseLegacy = moment(input) for strings, numbers, Dates, Moments, null', () => {
        const diffs: string[] = [];
        const inputs: unknown[] = [
          ...ISO_AND_OTHER_STRINGS,
          '',
          null,
          0,
          1_700_000_000_000,
          Number.NaN,
          new Date(2024, 1, 29, 13),
          new Date(Number.NaN),
          moment('2024-03-31T02:30:00'),
          moment.utc('2024-03-31T02:30:00'),
          moment.parseZone('2024-03-31T02:30:00+05:00'),
          moment('nope', 'YYYY'),
        ];
        for (const input of inputs) {
          const ours = parseLegacy(input).getTime();
          const theirs = moment(input as never)
            .toDate()
            .getTime();
          if (!Object.is(ours, theirs)) diffs.push(`${String(input)}: ${ours} != ${theirs}`);
        }
        expect(diffs).toEqual([]);
      });

      it('date-fns add/sub = moment add/subtract (local) for the units Vanguard uses', () => {
        const diffs: string[] = [];
        const cases: Array<[string, (d: Date) => Date, (d: Date) => Date]> = [
          ['+1 day', (d) => addDays(d, 1), (d) => moment(d).add(1, 'day').toDate()],
          ['-1 day', (d) => subDays(d, 1), (d) => moment(d).subtract(1, 'day').toDate()],
          ['-14 day', (d) => subDays(d, 14), (d) => moment(d).subtract(14, 'day').toDate()],
          ['-30 day', (d) => subDays(d, 30), (d) => moment(d).subtract(30, 'day').toDate()],
          ['+3 hour', (d) => addHours(d, 3), (d) => moment(d).add(3, 'hour').toDate()],
          ['-3 hour', (d) => addHours(d, -3), (d) => moment(d).subtract(3, 'hour').toDate()],
          ['-6 month', (d) => subMonths(d, 6), (d) => moment(d).subtract(6, 'month').toDate()],
          ['-12 month', (d) => subMonths(d, 12), (d) => moment(d).subtract(12, 'month').toDate()],
          ['-18 month', (d) => subMonths(d, 18), (d) => moment(d).subtract(18, 'month').toDate()],
          ['+1 month', (d) => addMonths(d, 1), (d) => moment(d).add(1, 'month').toDate()],
          ['-1 year', (d) => addYears(d, -1), (d) => moment(d).subtract(1, 'year').toDate()],
          ['-2 week', (d) => addWeeks(d, -2), (d) => moment(d).subtract(2, 'week').toDate()],
        ];
        for (const date of [...instants(), new Date(2024, 7, 31, 2, 30), new Date(2024, 4, 31, 12)]) {
          for (const [name, ours, theirs] of cases) {
            if (ours(date).getTime() !== theirs(date).getTime())
              diffs.push(`${date.toISOString()} ${name}: ${ours(date).toISOString()} != ${theirs(date).toISOString()}`);
          }
        }
        expect(diffs).toEqual([]);
      });

      it('parseLegacy(undefined) is now, as moment()', () => {
        const before = Date.now();
        const ours = parseLegacy(undefined).getTime();
        expect(ours).toBeGreaterThanOrEqual(before);
        expect(ours).toBeLessThanOrEqual(Date.now());
      });

      it('parseWithFormat = moment(input, format) and moment.utc(input, format)', () => {
        const diffs: string[] = [];
        for (const [input, format] of FORMAT_PARSE_CASES) {
          const ours = parseWithFormat(input, format).getTime();
          const theirs = moment(input, format).toDate().getTime();
          if (!Object.is(ours, theirs)) diffs.push(`local '${input}' '${format}': ${ours} != ${theirs}`);
          const oursUtc = parseWithFormat(input, format, true).getTime();
          const theirsUtc = moment.utc(input, format).toDate().getTime();
          if (!Object.is(oursUtc, theirsUtc)) diffs.push(`utc '${input}' '${format}': ${oursUtc} != ${theirsUtc}`);
        }
        expect(diffs).toEqual([]);
      });
    });
  }
});
