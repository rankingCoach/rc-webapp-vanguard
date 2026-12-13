import { render } from '@test-utils/test-utils';
import { getDefaultOptions, setDefaultOptions } from 'date-fns';
import { enGB } from 'date-fns/locale';
import type { CalendarProps } from 'react-date-range';
import { expect, it, vi } from 'vitest';

import { DateRangePickerNavigator } from './DateRangePickerNavigator';

const sundayFirst = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const readWeekdays = (props: CalendarProps) => {
  const { container } = render(DateRangePickerNavigator(new Date(2026, 2, 1), vi.fn(), props));
  const weekdays = container.querySelector('[data-slot="date-range-weekdays"]')!;
  return [...weekdays.children].map(label => label.textContent?.trim());
};

it.each<{
  props: CalendarProps;
  expected: string[];
}>([
  { props: {}, expected: sundayFirst },
  { props: { locale: enGB }, expected: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] },
  { props: { locale: enGB, weekStartsOn: 5 }, expected: ['Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'] },
])('uses the calendar week start for weekday labels ($props.weekStartsOn)', ({ props, expected }) => {
  expect(readWeekdays(props)).toEqual(expected);
});

it('uses date-fns defaults when the calendar and its locale omit the week start', () => {
  const { weekStartsOn, locale }: Parameters<typeof setDefaultOptions>[0] = getDefaultOptions();
  const calendar = { locale: { ...enGB, options: {} } };
  try {
    setDefaultOptions({ weekStartsOn: 3, locale: enGB });
    expect(readWeekdays(calendar)).toEqual(['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue']);
    setDefaultOptions({ weekStartsOn: undefined });
    expect(readWeekdays(calendar)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  } finally {
    setDefaultOptions({ weekStartsOn, locale });
  }
});
