import { createDatePickerRange } from '@vanguard/DateRangePicker/date-range-picker-utils/date-range-picker-utils';
import { subDays, subMonths } from 'date-fns';

export const DEFAULT_LIST_PAGE_HEADER_RANGES = [
  createDatePickerRange({
    startDate: subDays(new Date(), 14),
    endDate: new Date(),
    label: 'Last %day_value% days',
    replacements: {
      day_value: 14,
    },
  }),
  createDatePickerRange({
    startDate: subDays(new Date(), 30),
    endDate: new Date(),
    label: 'Last %day_value% days',
    replacements: {
      day_value: 30,
    },
  }),
  createDatePickerRange({
    startDate: subMonths(new Date(), 6),
    endDate: new Date(),
    label: 'Last %month_value% months',
    replacements: {
      month_value: 6,
    },
  }),
  createDatePickerRange({
    startDate: subMonths(new Date(), 12),
    endDate: new Date(),
    label: 'Last %month_value% months',
    replacements: {
      month_value: 12,
    },
  }),
  createDatePickerRange({
    startDate: subMonths(new Date(), 18),
    endDate: new Date(),
    label: 'Last %month_value% months',
    replacements: {
      month_value: 18,
    },
  }),
  createDatePickerRange({
    startDate: undefined, //moment().subtract(5, "year").toDate(),
    endDate: undefined, //moment().toDate(),
    label: 'Full timeline',
    isSelected: (range) => {
      return !range.startDate || !range.endDate;
    },
    isDefault: true,
  }),
];
