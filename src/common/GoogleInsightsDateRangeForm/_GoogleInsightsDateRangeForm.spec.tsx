import { render } from '@testing-library/react';
import { DateRangePicker } from '@vanguard/DateRangePicker/DateRangePicker';
import { createDatePickerRange } from '@vanguard/DateRangePicker/date-range-picker-utils/date-range-picker-utils';
import { expect, test, vi } from 'vitest';
import { GoogleInsightsDateRangeForm } from './GoogleInsightsDateRangeForm';

vi.mock('@vanguard/DateRangePicker/DateRangePicker', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@vanguard/DateRangePicker/DateRangePicker')>();
  return { ...actual, DateRangePicker: vi.fn(actual.DateRangePicker) };
});

test('renders a date picker with the host bounds, presets and change handler', () => {
  const minDate = new Date(2026, 0, 1);
  const maxDate = new Date(2026, 11, 11);
  const ranges = [
    createDatePickerRange({
      id: 'recent',
      startDate: new Date(2026, 11, 1),
      endDate: maxDate,
      label: 'Recent',
      isDefault: true,
    }),
  ];
  const onChange = vi.fn();

  const { container } = render(
    <GoogleInsightsDateRangeForm minDate={minDate} maxDate={maxDate} ranges={ranges} onChange={onChange} />,
  );
  expect(container.querySelector('[data-slot="date-range-picker"]')).toBeInTheDocument();
  const pickerProps = vi.mocked(DateRangePicker).mock.lastCall?.[0];
  expect(pickerProps).toEqual({ minDate, maxDate, ranges, onValueChange: expect.any(Function) });
  onChange.mockClear();
  const selected = { startDate: minDate, endDate: maxDate };
  pickerProps?.onValueChange?.(selected, { origin: 'MANUAL', reason: 'item-press', source: 'mouse' });
  expect(onChange).toHaveBeenCalledExactlyOnceWith(selected);
});
