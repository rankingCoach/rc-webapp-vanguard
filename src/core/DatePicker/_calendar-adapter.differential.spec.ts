/**
 * Date calendar adapter (date-fns) vs the moment adapter it replaces (`_calendar-adapter-moment.reference.ts`), for
 * every operation the DatePicker internals use, in six zones, on DST days, month ends, the leap day and year ends.
 *
 * Locales: shipped code always runs the default (moment `en` ≙ date-fns `enUS`, week starts Sunday): DatePickerShell
 * passes no adapter locale (watchdog ruling 2026-12-04). The ro / de / en-gb rows compare a date-fns locale object
 * (test-only) against moment's locale of the same name; any differing value is reported per operation, not hidden.
 */
import type { Locale } from 'date-fns';
import { de, enGB, ro } from 'date-fns/locale';
import moment from 'moment';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createMomentCalendarAdapter } from './_calendar-adapter-moment.reference';
import { type CalendarUnit, createCalendarAdapter } from './calendar-adapter';

const ZONES = ['UTC', 'Europe/Berlin', 'Europe/Bucharest', 'America/Los_Angeles', 'Asia/Kolkata', 'Pacific/Auckland'];
const LOCALES: Array<[string, Locale | undefined]> = [
  ['en', undefined],
  ['en-gb', enGB],
  ['de', de],
  ['ro', ro],
];
const NOW = '2024-03-31T00:30:00.000Z';

type Ours = ReturnType<typeof createCalendarAdapter>;
type Theirs = ReturnType<typeof createMomentCalendarAdapter>;

/** Local wall-clock samples (built per zone): DST in both hemispheres, month and year ends, leap day, midnight. */
const SAMPLES: Array<[number, number, number, number?, number?, number?, number?]> = [
  [2024, 0, 1],
  [2023, 11, 31, 23, 59, 59, 999],
  [2024, 1, 29, 13, 42, 56, 789],
  [2023, 1, 28],
  [2024, 0, 31, 12, 3, 4, 567],
  [2024, 2, 10, 2, 30],
  [2024, 2, 30, 12],
  [2024, 2, 31, 0, 0],
  [2024, 2, 31, 2, 30],
  [2024, 3, 7, 2, 30],
  [2024, 8, 29, 2, 30],
  [2024, 9, 26, 12],
  [2024, 9, 27, 2, 30],
  [2024, 10, 3, 1, 30],
  [2024, 11, 31, 23, 59],
  [1900, 0, 1],
  [2099, 11, 31],
];
const instants = () =>
  SAMPLES.map(([y, m, d, h = 0, mi = 0, s = 0, ms = 0]) => new Date(y, m, d, h, mi, s, ms).getTime());

const FORMAT_PATTERNS = [
  'D',
  'MMMM YYYY',
  'dddd',
  'ddd',
  'YYYY-MM',
  'MM',
  'DD',
  'YYYY',
  'MMMM',
  'MMM D, YYYY',
  'ddd, MMM D',
];
const FIELD_FORMATS = ['MM/DD/YYYY', 'DD/MM/YYYY', 'DD.MM.YYYY', 'DD-MM-YYYY', 'YYYY-MM-DD', 'YYYY/MM/DD'];
/** Day/month/year parts typed into a field; rendered in each field format. */
const PARSE_PARTS: Array<[string, string, string]> = [
  ['15', '03', '2024'],
  ['29', '02', '2024'],
  ['29', '02', '2023'],
  ['31', '04', '2024'],
  ['00', '03', '2024'],
  ['15', '00', '2024'],
  ['15', '13', '2024'],
  ['01', '01', '0000'],
  ['31', '12', '9999'],
  ['5', '03', '2024'],
  ['15', '3', '2024'],
  ['15', '03', '24'],
  ['15', '03', '02024'],
  ['DD', '03', '2024'],
  ['15', 'MM', 'YYYY'],
  ['31', '03', '2024'],
  ['27', '10', '2024'],
];
const PARSE_EXTRA = [
  '',
  ' ',
  'garbage',
  '03/15/2024 ',
  ' 03/15/2024',
  '03/15/2024x',
  'x03/15/2024',
  '03-15-2024',
  '2024',
];

const render = (format: string, [d, m, y]: [string, string, string]) =>
  format.replace('DD', d).replace('MM', m).replace('YYYY', y);

/** Comparable form: instants as ms (NaN as 'NaN'), arrays recursively. */
const norm = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(norm);
  if (value instanceof Date || moment.isMoment(value)) {
    const ms = value.valueOf();
    return Number.isNaN(ms) ? 'NaN' : ms;
  }
  if (typeof value === 'number' && Number.isNaN(value)) return 'NaN';
  return value;
};

/** One operation evaluated on both adapters: name → [ours, theirs]. */
const operations = (ours: Ours, theirs: Theirs, localeName: string) => {
  const rows: Record<string, [unknown, unknown]> = {};
  const both = (name: string, fo: () => unknown, ft: () => unknown) => {
    const run = (fn: () => unknown) => {
      try {
        return norm(fn());
      } catch (e) {
        return `throws ${(e as Error).name}`;
      }
    };
    rows[name] = [run(fo), run(ft)];
  };
  const d = (ms: number) => ours.fromTimestamp(ms);
  const m = (ms: number) => theirs.localize(theirs.fromTimestamp(ms));
  const all = [...instants(), Number.NaN];
  const units: CalendarUnit[] = ['day', 'month', 'year'];

  both(
    'now',
    () => ours.now(),
    () => theirs.now(),
  );
  for (const ms of [0, -1, 1_711_845_000_000, Number.NaN, 8.64e15 + 1])
    both(
      `fromTimestamp ${ms}`,
      () => ours.fromTimestamp(ms),
      () => theirs.fromTimestamp(ms),
    );
  for (const s of [0, 1_711_845_000, -86_400, Number.NaN])
    both(
      `fromUnix ${s}`,
      () => ours.fromUnix(s),
      () => theirs.fromUnix(s),
    );

  for (const ms of all) {
    const k = Number.isNaN(ms) ? 'invalid' : new Date(ms).toString().slice(4, 24);
    both(
      `isValid ${k}`,
      () => ours.isValid(d(ms)),
      () => theirs.isValid(m(ms)),
    );
    both(
      `getYear ${k}`,
      () => ours.getYear(d(ms)),
      () => theirs.getYear(m(ms)),
    );
    both(
      `daysInMonth ${k}`,
      () => ours.daysInMonth(d(ms)),
      () => theirs.daysInMonth(m(ms)),
    );
    for (const p of FORMAT_PATTERNS)
      both(
        `format ${p} ${k}`,
        () => ours.format(d(ms), p),
        () => theirs.format(m(ms), p),
      );
    for (const n of [1, -1, 7, -35])
      both(
        `addDays ${n} ${k}`,
        () => ours.addDays(d(ms), n),
        () => theirs.addDays(m(ms), n),
      );
    for (const n of [1, -1, 12, 13])
      both(
        `addMonths ${n} ${k}`,
        () => ours.addMonths(d(ms), n),
        () => theirs.addMonths(m(ms), n),
      );
    for (const n of [1, -1, 4])
      both(
        `addYears ${n} ${k}`,
        () => ours.addYears(d(ms), n),
        () => theirs.addYears(m(ms), n),
      );
    for (const n of [0, 1, 5, 11])
      both(
        `setMonth ${n} ${k}`,
        () => ours.setMonth(d(ms), n),
        () => theirs.setMonth(m(ms), n),
      );
    for (const n of [0, 1, 15, 29, 31, 32])
      both(
        `setDayOfMonth ${n} ${k}`,
        () => ours.setDayOfMonth(d(ms), n),
        () => theirs.setDayOfMonth(m(ms), n),
      );
    for (const n of [1900, 2023, 2024, 2025, 2099])
      both(
        `setYear ${n} ${k}`,
        () => ours.setYear(d(ms), n),
        () => theirs.setYear(m(ms), n),
      );
    for (const u of units) {
      both(
        `start ${u} ${k}`,
        () => ours.start(d(ms), u),
        () => theirs.start(m(ms), u),
      );
      both(
        `end ${u} ${k}`,
        () => ours.end(d(ms), u),
        () => theirs.end(m(ms), u),
      );
    }
    both(
      `startOfWeek ${k}`,
      () => ours.startOfWeek(d(ms)),
      () => theirs.startOfWeek(m(ms)),
    );
    both(
      `endOfWeek ${k}`,
      () => ours.endOfWeek(d(ms)),
      () => theirs.endOfWeek(m(ms)),
    );
    both(
      `getWeekArray ${k}`,
      () => ours.getWeekArray(d(ms)),
      () => theirs.getWeekArray(m(ms)),
    );
  }

  // pairwise: comparisons by unit, same day, date + time merge
  const pairs = instants();
  for (const a of [...pairs.slice(0, 9), Number.NaN]) {
    for (const b of [...pairs.slice(4, 14), Number.NaN]) {
      const k = `${Number.isNaN(a) ? 'invalid' : new Date(a).toISOString()} ${Number.isNaN(b) ? 'invalid' : new Date(b).toISOString()}`;
      for (const u of units) {
        both(
          `isBefore ${u} ${k}`,
          () => ours.isBefore(d(a), d(b), u),
          () => theirs.isBefore(m(a), m(b), u),
        );
        both(
          `isAfter ${u} ${k}`,
          () => ours.isAfter(d(a), d(b), u),
          () => theirs.isAfter(m(a), m(b), u),
        );
        both(
          `isSame ${u} ${k}`,
          () => ours.isSame(d(a), d(b), u),
          () => theirs.isSame(m(a), m(b), u),
        );
        both(
          `isSameOrBefore ${u} ${k}`,
          () => ours.isSameOrBefore(d(a), d(b), u),
          () => theirs.isSameOrBefore(m(a), m(b), u),
        );
        both(
          `isSameOrAfter ${u} ${k}`,
          () => ours.isSameOrAfter(d(a), d(b), u),
          () => theirs.isSameOrAfter(m(a), m(b), u),
        );
        for (const c of [pairs[0], pairs[8], pairs[13], Number.NaN])
          both(
            `isBetweenInclusive ${u} ${k} ${c}`,
            () => ours.isBetweenInclusive(d(c), d(a), d(b), u),
            () => theirs.isBetweenInclusive(m(c), m(a), m(b), u),
          );
      }
      both(
        `isSameDay ${k}`,
        () => ours.isSameDay(d(a), d(b)),
        () => theirs.isSameDay(m(a), m(b)),
      );
      both(
        `mergeDateAndTime ${k}`,
        () => ours.mergeDateAndTime(d(a), d(b)),
        () => theirs.mergeDateAndTime(m(a), m(b)),
      );
    }
  }

  // strict field parsing (locale-independent tokens MM / DD / YYYY)
  for (const format of FIELD_FORMATS) {
    for (const parts of PARSE_PARTS) {
      const text = render(format, parts);
      both(
        `parse ${format} '${text}'`,
        () => ours.parse(text, format),
        () => theirs.parse(text, format),
      );
    }
    for (const text of PARSE_EXTRA)
      both(
        `parse ${format} '${text}'`,
        () => ours.parse(text, format),
        () => theirs.parse(text, format),
      );
  }
  void localeName;
  return rows;
};

const diffsOf = (rows: Record<string, [unknown, unknown]>) =>
  Object.entries(rows)
    .filter(([, [ours, theirs]]) => JSON.stringify(ours) !== JSON.stringify(theirs))
    .map(([name, [ours, theirs]]) => ({ name, dateFns: ours, moment: theirs }));

/**
 * ro short names: [token, moment 2.30.1 `ro`, date-fns 2.30.0 `ro`]. MMMM and dddd are identical in both.
 * Unreachable in shipped code: Shell passes no locale.
 */
const RO_SHORT_NAMES: Array<['ddd' | 'MMM', string, string]> = [
  ['ddd', 'Dum', 'dum'],
  ['ddd', 'Lun', 'lun'],
  ['ddd', 'Mar', 'mar'],
  ['ddd', 'Mie', 'mie'],
  ['ddd', 'Joi', 'joi'],
  ['ddd', 'Vin', 'vin'],
  ['ddd', 'Sâm', 'sâm'],
  ['MMM', 'ian.', 'ian'],
  ['MMM', 'feb.', 'feb'],
  ['MMM', 'mart.', 'mar'],
  ['MMM', 'apr.', 'apr'],
  ['MMM', 'mai', 'mai'],
  ['MMM', 'iun.', 'iun'],
  ['MMM', 'iul.', 'iul'],
  ['MMM', 'aug.', 'aug'],
  ['MMM', 'sept.', 'sep'],
  ['MMM', 'oct.', 'oct'],
  ['MMM', 'nov.', 'noi'],
  ['MMM', 'dec.', 'dec'],
];

describe('ro short names: both libraries pinned literally (unreachable in shipped code: Shell passes no locale)', () => {
  it('moment ro and date-fns ro give exactly the pinned names', () => {
    const ours = createCalendarAdapter(ro);
    const theirs = createMomentCalendarAdapter('ro');
    const days = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 7 + i, 12).getTime());
    const months = Array.from({ length: 12 }, (_, i) => new Date(2024, i, 15, 12).getTime());
    const actual = [
      ...days.map((ms) => [
        'ddd',
        theirs.format(theirs.localize(theirs.fromTimestamp(ms)), 'ddd'),
        ours.format(ours.fromTimestamp(ms), 'ddd'),
      ]),
      ...months.map((ms) => [
        'MMM',
        theirs.format(theirs.localize(theirs.fromTimestamp(ms)), 'MMM'),
        ours.format(ours.fromTimestamp(ms), 'MMM'),
      ]),
    ];
    expect(actual).toEqual(RO_SHORT_NAMES);
  });
});

describe('Date calendar adapter = moment calendar adapter', () => {
  it('returns Date instances, never Moments', () => {
    const adapter = createCalendarAdapter();
    const value = adapter.fromTimestamp(1_711_845_000_000);
    expect(value).toBeInstanceOf(Date);
    expect(adapter.addDays(value, 1)).toBeInstanceOf(Date);
    expect(adapter.parse('03/15/2024', 'MM/DD/YYYY')).toBeInstanceOf(Date);
    expect(
      adapter
        .getWeekArray(value)
        .flat()
        .every((day) => day instanceof Date),
    ).toBe(true);
    expect(moment.isMoment(value)).toBe(false);
  });

  for (const zone of ZONES) {
    describe(`TZ=${zone}`, () => {
      const previous = process.env.TZ;
      beforeAll(() => {
        process.env.TZ = zone;
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(NOW));
      });
      afterAll(() => {
        vi.useRealTimers();
        if (previous === undefined) delete process.env.TZ;
        else process.env.TZ = previous;
      });

      for (const [localeName, locale] of LOCALES) {
        const rowsOf = () => {
          if (zone === 'UTC') expect(new Date(2024, 6, 1).getTimezoneOffset()).toBe(0);
          if (zone === 'Asia/Kolkata') expect(new Date(2024, 6, 1).getTimezoneOffset()).toBe(-330);
          const rows = operations(createCalendarAdapter(locale), createMomentCalendarAdapter(localeName), localeName);
          expect(Object.keys(rows).length).toBeGreaterThan(2000);
          return rows;
        };
        /** Short month / weekday names (`MMM`, `ddd`): kept apart so a locale's name table is reported on its own. */
        const isShortName = (name: string) => /^format .*(\bMMM\b|\bddd\b)/.test(name);

        it(`${localeName}: every operation except short names equals moment`, () => {
          const rows = rowsOf();
          expect(diffsOf(rows).filter(({ name }) => !isShortName(name))).toEqual([]);
        });

        if (localeName !== 'ro') {
          it(`${localeName}: short month and weekday names (MMM, ddd) equal moment`, () => {
            const rows = rowsOf();
            expect(diffsOf(rows).filter(({ name }) => isShortName(name))).toEqual([]);
          });
        } else {
          // PINNED DIFFERENCE (watchdog ruling 2026-12-04). Unreachable in shipped code: Shell passes no locale.
          it('ro: short names differ from moment exactly as pinned in RO_SHORT_NAMES, nothing else', () => {
            const rows = rowsOf();
            const toDateFns = (text: string) =>
              RO_SHORT_NAMES.reduce(
                (out, [, momentName, dateFnsName]) =>
                  out.replace(
                    new RegExp(`(^|[^\\p{L}.])${momentName.replace('.', '\\.')}(?![\\p{L}.])`, 'u'),
                    `$1${dateFnsName}`,
                  ),
                text,
              );
            for (const { name, dateFns, moment: theirs } of diffsOf(rows).filter((row) => isShortName(row.name)))
              expect({ name, dateFns: toDateFns(String(theirs)) }).toEqual({ name, dateFns });
          });
        }
      }
    });
  }
});
