import type { StaticRangeWithDefault } from '@vanguard/DateRangePicker/DateRangePicker.config';
import { DateRangePicker, type DateRangePickerReturn } from '@vanguard/DateRangePicker/DateRangePicker';
import { useRef } from 'react';

export interface PresenceInsightsDateRangeFilterFormProps {
  onChange: (dates: DateRangePickerReturn) => void;
  ranges: StaticRangeWithDefault[];
  minDate: Date;
  maxDate: Date;
}

/** The Visitor analytics date range picker, shown in the section header. */
export const GoogleInsightsDateRangeForm = (props: PresenceInsightsDateRangeFilterFormProps) => {
  const { onChange } = props;
  const { ranges, minDate, maxDate } = useRef(props).current;

  return <DateRangePicker onValueChange={(value) => onChange?.(value)} ranges={ranges} minDate={minDate} maxDate={maxDate} />;
};
