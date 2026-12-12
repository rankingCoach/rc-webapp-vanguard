import { isValidDate } from '@helpers/date-helpers';
import { createDatePickerRange } from '@vanguard/DateRangePicker/date-range-picker-utils/date-range-picker-utils';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

import { parseLegacy } from './legacy-date';

it('parses a Date from a different JavaScript realm', () => {
  const instant = Date.UTC(2026, 0, 9, 12, 30);
  const input = runInNewContext('new Date(instant)', { instant }) as Date;

  expect(input).not.toBeInstanceOf(Date);
  expect.soft(parseLegacy(input).getTime()).toBe(instant);
  expect.soft(isValidDate(input)).toBe(true);
});

it('preserves host Date values and builds a preset after the host swaps Date', () => {
  const RealDate = globalThis.Date;
  const startDate = new RealDate(2026, 0, 9, 12, 30);
  const endDate = new RealDate(2026, 0, 13, 12, 30);
  const preset = createDatePickerRange({ startDate, endDate, label: 'Host preset' });

  vi.stubGlobal('Date', class FrozenDate extends RealDate {});
  try {
    expect(startDate).not.toBeInstanceOf(Date);
    expect.soft(parseLegacy(startDate).getTime()).toBe(startDate.getTime());
    expect.soft(isValidDate(startDate)).toBe(true);
    expect.soft(isValidDate(new RealDate(NaN))).toBe(false);
    const range = preset.range();
    expect(range.startDate?.getTime()).toBe(new RealDate(2026, 0, 10, 12, 30).getTime());
    expect(range.endDate?.getTime()).toBe(endDate.getTime());
  } finally {
    vi.unstubAllGlobals();
  }
});

it('parses a Date subclass that reports its own toStringTag', () => {
  class HostDate extends Date {
    get [Symbol.toStringTag]() {
      return 'HostDate';
    }
  }

  expect(parseLegacy(new HostDate(0)).getTime()).toBe(0);
});

it('treats an object that only claims the Date tag as invalid', () => {
  const impostor = { [Symbol.toStringTag]: 'Date' };

  expect(Number.isNaN(parseLegacy(impostor).getTime())).toBe(true);
  expect(isValidDate(impostor as unknown as Date)).toBe(false);
});
