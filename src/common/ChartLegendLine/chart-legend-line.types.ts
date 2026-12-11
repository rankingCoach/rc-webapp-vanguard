import type { TextReplacements } from '@vanguard/Text/Text';

export interface ChartLegendSeries {
  /** Stable key of the series: React key and the test id suffix (`<testId>-<key>`). */
  key: string;
  /** The series name: a translation key unless `translateLabel` is false. */
  label: string;
  labelReplacements?: TextReplacements;
  /** false for a name that is data (a campaign or a place), not copy. */
  translateLabel?: boolean;
  /** The figure, already formatted in the app's locale (P23: `abbreviateNumberInLocale`, `formatNumberInLocale`). */
  value: string;
  /** The series colour, the one the chart draws (e.g. `var(--sc-charts-01)`). Not shown by the `figure` variant. */
  color?: string;
}
