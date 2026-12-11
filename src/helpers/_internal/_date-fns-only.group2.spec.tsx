/**
 * moment → date-fns only, group 2 (components that held a Moment in state or props).
 *
 * 1. Pins (`__pins__/date-fns-only.group2.json`, generated from the moment code, one process per zone with
 *    `TZ=<zone> PIN_GEN=1 PIN_ZONE=<zone>`; never regenerated after the conversion).
 * 2. DateTimePicker's combined value is a Date (watchdog ruling 2026-12-04; it was a Moment).
 * 3. Source check: the group-2 files import no moment.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  createdFilterBound,
  createdFilterDate,
} from '@common/ListPage/ListPageDateRangePicker/ListPageDateRangePicker';
import { generateHoursList } from '@helpers/hours-list';
import { DateRangePickerNavigator } from '@vanguard/DateRangePicker/DateRangePickerBase/DateRangePickerNavigator';
import { DateTimePicker } from '@vanguard/DateTimePicker/DateTimePicker';
import { isTimeOptionDisabled } from '@vanguard/TimePicker/TimePicker';
import moment from 'moment';
import React from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { render } from '../../../test-utils/test-utils';

const ROOT = resolve(__dirname, '../..');
const PIN_FILE = resolve(__dirname, '__pins__/date-fns-only.group2.json');
const ZONES = ['Europe/Berlin', 'America/Los_Angeles', 'Asia/Kolkata', 'UTC'];
const NOW = new Date('2024-03-31T00:30:00.000Z');

const GROUP2_FILES = [
  'core/DateTimePicker/DateTimePicker.tsx',
  'core/DateRange/DateRange.tsx',
  'core/DateRangeInput/DateRangeInput.tsx',
  'core/TimePicker/TimePicker.tsx',
  'core/DateRangePicker/DateRangePicker.tsx',
  'core/DateRangePicker/DateRangePicker.config.tsx',
  'core/DateRangePicker/DateRangePickerBase/DateRangePickerNavigator.tsx',
  'core/DateRangePicker/DateRangePickerIMaskInput.tsx',
  'common/ListPage/ListPageDateRangePicker/ListPageDateRangePicker.tsx',
];

const t = (d: { valueOf(): number } | undefined | null) => {
  if (d == null) return String(d);
  const v = d.valueOf();
  return Number.isNaN(v) ? 'NaN' : v;
};
const safe = (fn: () => unknown) => {
  try {
    return fn();
  } catch (e) {
    return `throws: ${(e as Error).message}`;
  }
};

const unixSeconds = (y: number, m: number, d: number) => Math.floor(new Date(y, m - 1, d).getTime() / 1000);

const compute = (): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  const put = (name: string, fn: () => unknown) => {
    out[name] = safe(fn);
  };

  // TimePicker option rule
  const limits = [undefined, '', '00:00', '08:00', '09:30', '17:00', '23:30', '08:00 AM', '05:00 PM', 'x'];
  for (const ampm of [false, true]) {
    const hours = generateHoursList('half', ampm);
    for (const min of limits) {
      for (const max of limits) {
        if (min === undefined && max === undefined) continue;
        put(`TimePicker disabled ampm=${ampm} min=${min} max=${max}`, () =>
          hours.filter((h) => isTimeOptionDisabled(h, min, max, ampm)).join(','),
        );
      }
    }
  }

  // ListPageDateRangePicker
  const dates: Record<string, Date> = {
    berlinDstGap: new Date(2024, 2, 31, 2, 30),
    monthEnd: new Date(2024, 0, 31, 23, 59, 59, 999),
    leap: new Date(2024, 1, 29, 0, 0),
    fallBack: new Date(2024, 9, 27, 2, 30),
    invalid: new Date(Number.NaN),
  };
  for (const [name, d] of Object.entries(dates)) {
    put(`createdFilterBound ${name} from`, () => createdFilterBound(d, 'from'));
    put(`createdFilterBound ${name} to`, () => createdFilterBound(d, 'to'));
  }
  for (const v of ['2024-03-31', '2024-03-31T10:00:00', '2024-03-31 23:59:59', '2024-02-30', '', undefined, 'garbage'])
    put(`createdFilterDate ${String(v)}`, () => t(createdFilterDate(v)));

  // DateRangePickerNavigator header: month name, year, weekday row
  for (const [name, d] of Object.entries(dates)) {
    if (name === 'invalid') continue;
    put(`navigator ${name}`, () => {
      const { container, unmount } = render(DateRangePickerNavigator(d, () => {}, {}));
      const text = container.textContent;
      unmount();
      return text;
    });
  }

  // The Moment-era pins use the legacy argument order and an undefined placeholder for an incomplete value.
  const cases: Array<[string, number | undefined, string | undefined]> = [
    ['dst-day 09:00', unixSeconds(2024, 3, 31), '09:00'],
    ['dst-day 02:30', unixSeconds(2024, 3, 31), '02:30'],
    ['fall-day 02:30', unixSeconds(2024, 10, 27), '02:30'],
    ['leap 23:30', unixSeconds(2024, 2, 29), '23:30'],
    ['noon seconds', unixSeconds(2024, 3, 15) + 12 * 3600, '12:00'],
    ['no time', unixSeconds(2024, 3, 15), undefined],
    ['no date', undefined, '10:00'],
    ['bad time', unixSeconds(2024, 3, 15), 'xx'],
    ['epoch', 0, '10:00'],
  ];
  for (const [name, date, time] of cases) {
    put(`DateTimePicker onChange ${name}`, () => {
      const onValueChange = vi.fn();
      const { unmount } = render(<DateTimePicker locale={'en_US'} date={date} time={time} onValueChange={onValueChange} />);
      const calls = onValueChange.mock.calls.map(([dt, { date: d, time: tm }]) => [
        d === undefined ? 'undefined' : t(d),
        tm ?? 'undefined',
        t(dt ?? undefined),
      ]);
      unmount();
      return calls;
    });
  }
  return out;
};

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

describe('group 2: outputs pinned from the moment implementation (55e17988)', () => {
  afterAll(() => {
    if (generating) writeFileSync(PIN_FILE, `${JSON.stringify({ ...readPins(), ...generated }, null, 1)}\n`);
  });

  for (const zone of ZONES.filter((z) => !onlyZone || z === onlyZone)) {
    describe(`TZ=${zone}, now=${NOW.toISOString()}`, () => {
      const previous = process.env.TZ;
      beforeAll(() => {
        process.env.TZ = zone;
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(NOW);
      });
      afterAll(() => {
        vi.useRealTimers();
        if (previous === undefined) delete process.env.TZ;
        else process.env.TZ = previous;
      });

      it('every case equals its pin', () => {
        const actual = JSON.parse(
          JSON.stringify(compute(), (_k, v) => (typeof v === 'number' && Number.isNaN(v) ? 'NaN' : v)),
        );
        if (generating) {
          generated[zone] = actual;
          return;
        }
        expect(Object.keys(actual).length).toBeGreaterThan(200);
        expect(actual).toEqual(pinned[zone]);
      });
    });
  }
});

describe('DateTimePicker: the combined value is a Date (was a Moment)', () => {
  it('a Date at the picked day and time, local', () => {
    const onValueChange = vi.fn();
    render(<DateTimePicker locale={'en_US'} date={unixSeconds(2024, 3, 15)} time={'09:30'} onValueChange={onValueChange} />);
    const dateTime = onValueChange.mock.calls[0][0];
    expect(dateTime).toBeInstanceOf(Date);
    expect(dateTime.getTime()).toBe(new Date(2024, 2, 15, 9, 30).getTime());
    expect(moment.isMoment(dateTime)).toBe(false);
  });
});

describe('group 2 files import no moment', () => {
  for (const file of GROUP2_FILES) {
    it(file, () => {
      expect(readFileSync(resolve(ROOT, file), 'utf8')).not.toMatch(/from ['"]moment['"]|require\(['"]moment['"]\)/);
    });
  }
});
