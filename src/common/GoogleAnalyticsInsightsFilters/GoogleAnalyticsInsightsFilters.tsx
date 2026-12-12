import { DateRangePicker, type DateRangePickerProps } from '@vanguard/DateRangePicker/DateRangePicker';
import { Select } from '@vanguard/Select/Select';
import styles from './GoogleAnalyticsInsightsFilters.module.scss';

export interface GoogleAnalyticsPropertyOption {
  id: number;
  title: string;
  description?: string;
}

export interface GoogleAnalyticsInsightsFiltersProps {
  properties: readonly GoogleAnalyticsPropertyOption[];
  selectedPropertyId?: number;
  onPropertyChange: (id: number) => void;
  ranges: NonNullable<DateRangePickerProps['ranges']>;
  onDateRangeChange: NonNullable<DateRangePickerProps['onValueChange']>;
}

export const GoogleAnalyticsInsightsFilters = ({
  properties,
  selectedPropertyId,
  onPropertyChange,
  ranges,
  onDateRangeChange,
}: GoogleAnalyticsInsightsFiltersProps) => (
  <>
    {properties.length > 0 && (
      <Select
        value={selectedPropertyId ?? ''}
        valueAsDefaultValue={false}
        options={properties.map(({ id, title, description }) => ({ key: id, value: id, title, description }))}
        onValueChange={(id: string | number) => {
          if (typeof id === 'number') onPropertyChange(id);
        }}
        ellipsis
        descriptionUnderTitle
        containToSelectWidth
      />
    )}
    <DateRangePicker
      ranges={ranges.length > 0 ? ranges : undefined}
      onValueChange={onDateRangeChange}
      className={styles.dateRangePicker}
    />
  </>
);
