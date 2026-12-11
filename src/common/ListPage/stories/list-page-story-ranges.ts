import { createDatePickerRange } from '@vanguard/DateRangePicker';
import { endOfDay, endOfMonth, startOfDay, startOfMonth, subDays, subMonths } from 'date-fns';

/** rc-webapp's engagement list ranges (`ENGAGEMENT_LIST_PAGE_RANGES`), copied for the ListPage stories. */
const createTimeRange = (value?: number, unit?: 'day' | 'month', isDefault = false) => {
  if (value === undefined || unit === undefined) {
    return createDatePickerRange({
      startDate: undefined,
      endDate: undefined,
      label: 'Full timeline',
      isSelected: (range) => {
        return !range.startDate || !range.endDate;
      },
      isDefault: true,
      adjustStartDate: false,
    });
  }

  const now = new Date();
  const startDate = unit === 'day' ? startOfDay(subDays(now, value)) : startOfMonth(subMonths(now, value));
  const endDate = unit === 'day' ? endOfDay(now) : endOfMonth(now);

  return createDatePickerRange({
    startDate,
    endDate,
    label: `Last %${unit}_value% ${unit}s`,
    replacements: {
      [`${unit}_value`]: value,
    },
    isDefault,
    adjustStartDate: false,
  });
};

export const LIST_PAGE_STORY_RANGES = [
  createTimeRange(14, 'day'),
  createTimeRange(30, 'day'),
  createTimeRange(6, 'month'),
  createTimeRange(12, 'month'),
  createTimeRange(18, 'month'),
  createTimeRange(),
];
