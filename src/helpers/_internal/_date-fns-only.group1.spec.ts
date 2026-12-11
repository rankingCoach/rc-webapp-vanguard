/**
 * moment → date-fns only, group 1 (formatting/parsing helpers).
 *
 * 1. Pins: every helper's output for edge inputs in 4 time zones, with the clock frozen on a DST change day. The
 *    expected values in `__pins__/date-fns-only.group1.json` were generated from the moment implementation
 *    (55e17988) with `PIN_GEN=1` and are never regenerated after the conversion.
 * 2. Source check: the group-1 files import no moment (red until each file is converted).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DEFAULT_LIST_PAGE_HEADER_RANGES } from '@common/ListPage/default-list-page-header-ranges';
import { useGetFirstDayOfWeekFrom0Locale } from '@custom-hooks/use-get-first-day-of-week-from0locale';
import { secondsToTimeDuration } from '@helpers/data-formatters';
import * as dh from '@helpers/date-helpers';
import { formatDate, formatDateAndTime, formatHours } from '@helpers/format-utils';
import { dateService } from '@services/date.service';
import { convertToODataQuery } from '@services/odata.service';
import { dateRangePickerFormatter } from '@vanguard/DateRangePicker/DateRangePicker.formatter';
import {
  areDatesEqual,
  createDatePickerRange,
  ensureIsRealDate,
  formatDateForComparison,
} from '@vanguard/DateRangePicker/date-range-picker-utils/date-range-picker-utils';
import * as dtp from '@vanguard/DateTimePicker/DateTimePicker.helpers';
import moment from 'moment';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const ROOT = resolve(__dirname, '../..');
const PIN_FILE = resolve(__dirname, '__pins__/date-fns-only.group1.json');
const ZONES = ['Europe/Berlin', 'America/Los_Angeles', 'Asia/Kolkata', 'UTC'];
/** 00:30 UTC on 2024-03-31: Berlin springs forward at 01:00 UTC the same night. */
const NOW = new Date('2024-03-31T00:30:00.000Z');

const GROUP1_FILES = [
  'helpers/date-helpers.ts',
  'helpers/format-utils.ts',
  'helpers/data-formatters.ts',
  'services/date.service.ts',
  'services/odata.service.ts',
  'custom-hooks/use-get-first-day-of-week-from0locale.ts',
  'core/DateRangePicker/DateRangePicker.formatter.ts',
  'core/DateRangePicker/date-range-picker-utils/date-range-picker-utils.ts',
  'core/DateTimePicker/DateTimePicker.helpers.ts',
  'core/Charts/LineChart/use-line-chart-options.ts',
  'common/ListPage/default-list-page-header-ranges.tsx',
  'common/ComingSoonCard/illustrations/engagement/ChatIllustration/ChatIllustration.tsx',
  'common/ComingSoonCard/illustrations/engagement/EventsIllustration/EventsIllustration.tsx',
  'app-loaders/load-component/moment.config.ts',
];

/** Dates as numbers so the JSON is exact; Invalid Date → 'NaN'. */
const t = (d: Date | undefined | null) => (d == null ? String(d) : Number.isNaN(d.getTime()) ? 'NaN' : d.getTime());
const safe = (fn: () => unknown) => {
  try {
    return fn();
  } catch (e) {
    return `throws: ${(e as Error).message}`;
  }
};

const STRINGS = ['2024-03-31', '2024-03-31T02:30:00', '2024-10-27 02:30:00', '2024-02-29T23:59:59Z', 'garbage', ''];
const DATES = (): Record<string, Date> => ({
  berlinDstGap: new Date(2024, 2, 31, 2, 30),
  monthEnd: new Date(2024, 0, 31, 23, 59, 59),
  leap: new Date(2024, 1, 29, 0, 0),
  midnight: new Date(2024, 9, 27, 0, 0),
  utcEdge: new Date(Date.UTC(2024, 11, 31, 23, 30)),
});
const UNIX_SECONDS = [1711843200, 1711846800, 1729987200, 1709164800];
const UNIX_MS = [1711843200000, 1729990800123];
const TIMES = ['00:00', '02:30', '23:59', '12:00', '', '7:5'];

/** Each entry: case name → value. Computed in one zone with the clock at NOW. */
const compute = (): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  const put = (name: string, fn: () => unknown) => {
    out[name] = safe(fn);
  };
  const dates = DATES();

  // helpers/date-helpers.ts
  const pairs: Array<[string, unknown, unknown]> = [
    ['undef-undef', undefined, undefined],
    ['undef-date', undefined, dates.leap],
    ['date-undef', dates.leap, undefined],
    ['gap-midnight', dates.berlinDstGap, dates.midnight],
    ['midnight-gap', dates.midnight, dates.berlinDstGap],
    ['same', dates.leap, new Date(dates.leap)],
    ['str-date', '2024-03-31', dates.berlinDstGap],
    ['str-str', '2024-02-29T23:59:59Z', '2024-03-01'],
    ['garbage-date', 'garbage', dates.leap],
    ['moment-date', moment.utc('2024-02-29T23:30:00Z'), dates.leap],
  ];
  for (const [name, a, b] of pairs) {
    put(`datesAreDifferent ${name}`, () => dh.datesAreDifferent(a as never, b as never));
    put(`dateIsBefore ${name}`, () => dh.dateIsBefore(a as never, b as never));
    put(`dateIsSameDay ${name}`, () => dh.dateIsSameDay(a as never, b as never));
  }
  for (const [name, d] of Object.entries(dates)) {
    put(`formatForStore ${name}`, () => dh.formatForStore(d));
  }
  put('formatForStore moment.utc', () => dh.formatForStore(moment.utc('2024-03-31T02:30:00Z')));
  put('formatForStore moment.parseZone', () => dh.formatForStore(moment.parseZone('2024-03-31T02:30:00+05:30')));

  // helpers/format-utils.ts
  for (const v of [
    '09:30',
    '9:5',
    '21:30',
    '12:00',
    '00:15',
    '09:30 AM',
    '09:30 pm',
    '12:00 AM',
    '12:00 PM',
    '',
    ' ',
    'x',
  ]) {
    put(`formatHours '${v}' 24h`, () => formatHours(v, false));
    put(`formatHours '${v}' ampm`, () => formatHours(v, true));
  }
  put('formatHours non-string', () => formatHours(5 as never));
  for (const v of [...STRINGS, '  ', 5, null]) {
    put(`formatDate ${String(v)}`, () => formatDate(v, false));
    put(`formatDateAndTime ${String(v)} hours`, () => formatDateAndTime(v, false, true));
  }
  put('formatDateAndTime moment.utc', () => formatDateAndTime(moment.utc('2024-03-31T02:30:00Z'), false, true));
  put('formatDate moment local', () => formatDate(moment('2024-03-31T02:30:00'), false));

  // helpers/data-formatters.ts
  for (const s of [undefined, 0, 1, 59, 60, 61, 3599, 3600, 3661, 86399, 86400, 90061, 2678400, 12.7]) {
    put(`secondsToTimeDuration ${s}`, () => secondsToTimeDuration(s));
  }

  // services/date.service.ts
  put('dateService.now', () => dateService.now());
  for (const [amount, unit] of [
    [1, 'day'],
    [14, 'day'],
    [6, 'month'],
    [1, 'year'],
    [3, 'hour'],
    [2, 'week'],
  ] as const)
    put(`dateService.subtract ${amount} ${unit}`, () => dateService.subtract(amount, unit));
  for (const [name, d] of Object.entries(dates)) {
    put(`dateService.serverFormat ${name}`, () => dateService.serverFormat(d));
    put(`dateService.dateFormat ${name}`, () => dateService.dateFormat(d));
    put(`dateService.dateAndTimeFormat ${name}`, () => dateService.dateAndTimeFormat(d));
    put(`dateService.dayAndMonthFormat ${name}`, () => dateService.dayAndMonthFormat(d));
  }
  put('dateService.serverFormat undefined', () => dateService.serverFormat(undefined as never));

  // services/odata.service.ts (the `le` → `lt` + 1 day rewrite runs on any moment-valid string)
  for (const v of ['2024-03-30', '2024-03-31', '2024-10-26', '2024-02-29T23:00:00Z', 'abc', '1', 'Dec 25 2024']) {
    put(`odata le ${v}`, () => convertToODataQuery({ date: { le: v, ge: v } } as never));
  }

  // core/DateRangePicker
  for (const [name, d] of Object.entries(dates)) {
    put(`formatDateForComparison ${name}`, () => formatDateForComparison(d));
    put(`dateRangePickerFormatter.formatDate ${name}`, () => dateRangePickerFormatter.formatDate(d));
    for (const adjust of [true, false]) {
      put(`createDatePickerRange ${name} adjust=${adjust}`, () => {
        const r = createDatePickerRange({ label: 'x', startDate: d, endDate: dates.leap, adjustStartDate: adjust });
        const range = r.range();
        return [
          t(range.startDate as Date),
          t(range.endDate as Date),
          r.isSelected({ startDate: d, endDate: dates.leap }),
        ];
      });
    }
  }
  put('formatDateForComparison undefined', () => formatDateForComparison(undefined));
  put('formatDateForComparison moment.utc', () => formatDateForComparison(moment.utc('2024-03-31T23:30:00Z') as never));
  put('areDatesEqual', () => [
    areDatesEqual(dates.leap, new Date(2024, 1, 29, 23)),
    areDatesEqual(dates.leap, dates.monthEnd),
    areDatesEqual(undefined, dates.leap),
  ]);
  for (const v of [...STRINGS, 1711846800000, 0, dates.leap, undefined])
    put(`ensureIsRealDate ${String(v instanceof Date ? 'leap' : v)}`, () => t(ensureIsRealDate(v as never) ?? null));
  put('dateRangePickerFormatter.formatDate undefined', () => dateRangePickerFormatter.formatDate(undefined));
  put('dateRangePickerFormatter.formatDate string', () => dateRangePickerFormatter.formatDate('2024-03-31T02:30:00'));
  put('formatDateRangePickerInput', () =>
    dateRangePickerFormatter.formatDateRangePickerInput(dates.leap, dates.berlinDstGap),
  );
  for (const v of [
    '15 Dec-20 Jan',
    '29 Feb-01 Mar',
    '31 Feb-01 Mar',
    '_5 Dec-20 Jan',
    '15 Dec',
    'x Foo-y Bar',
    '5 dec-6 DECEMBER',
  ])
    put(`formatStringToDates ${v}`, () => dateRangePickerFormatter.formatStringToDates(v));

  // core/DateTimePicker/DateTimePicker.helpers.ts
  for (const s of [
    '2024-03-31 00:30:00',
    '2024-03-31 01:30:00',
    '2024-10-27 00:30:00',
    '2024-02-29 23:59:59',
    '2024-03-31',
    '',
    'x',
  ])
    put(`mapBackendDateToDateTimePicker ${s}`, () => dtp.mapBackendDateToDateTimePicker(s));
  for (const s of ['2024-03-31 00:29:00', '2024-03-31 00:31:00', '2024-03-31 02:30:00', '2025-01-01 00:00:00', '', 'x'])
    put(`isBackendDateAfterNow ${s}`, () => dtp.isBackendDateAfterNow(s));
  for (const d of [...UNIX_SECONDS, ...UNIX_MS]) {
    for (const time of TIMES) {
      put(`mapToBackendDate ${d} ${time}`, () => dtp.mapToBackendDate(d, time));
      put(`mapDateTimePickerToBackendDate ${d} ${time}`, () => dtp.mapDateTimePickerToBackendDate(d, time));
      put(`mapDateTimePickerToBackendDatePlusOneDay ${d} ${time}`, () =>
        dtp.mapDateTimePickerToBackendDatePlusOneDay(d, time),
      );
    }
    put(`mapToBackendDate ${d} default`, () => dtp.mapToBackendDate(d));
  }
  for (const d of UNIX_SECONDS) {
    for (const time of TIMES) {
      put(`mapDateTimePickerToUnix ${d} ${time}`, () => dtp.mapDateTimePickerToUnix(d, time));
      put(`isDateTimePickerAfterNow ${d} ${time}`, () => dtp.isDateTimePickerAfterNow(d, time));
    }
  }

  return out;
};

/** The moment fallback of the first-day-of-week hook (only reached without Intl weekInfo, e.g. Firefox). */
const computeFirstDay = (): Record<string, unknown> => {
  const original = Intl.Locale;
  const intl = Intl as unknown as { Locale: unknown };
  // test stub: an Intl.Locale without weekInfo
  intl.Locale = class {
    weekInfo = undefined;
  };
  try {
    return Object.fromEntries(
      ['xx-yy', 'qq', 'en-us', 'de-de', ''].map((l) => [
        `firstDay ${l}`,
        safe(() => useGetFirstDayOfWeekFrom0Locale(l)),
      ]),
    );
  } finally {
    intl.Locale = original;
  }
};

/**
 * Pins are generated one process per zone (`TZ=<zone> PIN_GEN=1 PIN_ZONE=<zone>`): moment caches its en era start in
 * the zone of first use, so one process switching zones would pin a `yyyy` a browser never shows.
 */
const generating = process.env.PIN_GEN === '1';
const onlyZone = process.env.PIN_ZONE;
const readPins = (): Record<string, Record<string, unknown>> => {
  try {
    return JSON.parse(readFileSync(PIN_FILE, 'utf8'));
  } catch {
    return {};
  }
};
const pinned = readPins();
const generated: Record<string, Record<string, unknown>> = {};

describe('group 1 helpers: outputs pinned from the moment implementation (55e17988)', () => {
  afterAll(() => {
    if (generating) writeFileSync(PIN_FILE, `${JSON.stringify({ ...readPins(), ...generated }, null, 1)}\n`);
  });

  for (const zone of ZONES.filter((z) => !onlyZone || z === onlyZone)) {
    describe(`TZ=${zone}, now=${NOW.toISOString()}`, () => {
      const previous = process.env.TZ;
      beforeAll(() => {
        process.env.TZ = zone;
        // The consumer-Moment cases use this file's moment, which caches its en era start in the zone of first use;
        // reset it to what a page in this zone computes (see the PIN_ZONE note above).
        const eras = (moment.localeData() as unknown as { _eras: Array<{ since: unknown }> })._eras;
        eras[0].since = '0001-01-01';
        eras[1].since = '0000-12-31';
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(NOW);
      });
      afterAll(() => {
        vi.useRealTimers();
        if (previous === undefined) delete process.env.TZ;
        else process.env.TZ = previous;
      });

      it('every case equals its pin', () => {
        // JSON round trip (NaN → 'NaN') so the pin file is exact
        const actual = JSON.parse(
          JSON.stringify({ ...compute(), ...computeFirstDay() }, (_k, v) =>
            typeof v === 'number' && Number.isNaN(v) ? 'NaN' : v,
          ),
        );
        if (generating) {
          generated[zone] = actual;
          return;
        }
        expect(Object.keys(actual).length).toBeGreaterThan(350);
        expect(actual).toEqual(pinned[zone]);
      });
    });
  }
});

describe('DEFAULT_LIST_PAGE_HEADER_RANGES (built once at import, so no frozen clock: pinned as a rule)', () => {
  it('start = end minus 14 days, 30 days, 6, 12, 18 months (local calendar, day clamped), then the open range', () => {
    const expectedStart = (end: Date, days: number, months: number) => {
      const d = new Date(end.getTime());
      if (days) d.setDate(d.getDate() - days);
      if (months) {
        const day = d.getDate();
        d.setDate(1);
        d.setMonth(d.getMonth() - months);
        d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
      }
      return d.getTime();
    };
    const r = DEFAULT_LIST_PAGE_HEADER_RANGES;
    const steps: Array<[number, number]> = [
      [14, 0],
      [30, 0],
      [0, 6],
      [0, 12],
      [0, 18],
    ];
    expect(r).toHaveLength(6);
    steps.forEach(([days, months], i) => {
      // start and end come from two separate "now" reads, a few ms apart
      const drift = expectedStart(r[i].endDate as Date, days, months) - (r[i].startDate as Date).getTime();
      expect(drift).toBeGreaterThanOrEqual(0);
      expect(drift).toBeLessThan(1000);
      expect(Math.abs((r[i].endDate as Date).getTime() - Date.now())).toBeLessThan(60_000);
    });
    expect([r[5].startDate, r[5].endDate]).toEqual([undefined, undefined]);
  });
});

describe('group 1 files import no moment', () => {
  for (const file of GROUP1_FILES) {
    it(file, () => {
      expect(readFileSync(resolve(ROOT, file), 'utf8')).not.toMatch(/from ['"]moment['"]|require\(['"]moment['"]\)/);
    });
  }
});
