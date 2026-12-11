import styles from './ChartLegendLine.module.scss';
import { classNames } from '@helpers/classNames';
import { ChartLegendFigure } from './ChartLegendFigure/ChartLegendFigure';
import { ChartLegendLineItem } from './ChartLegendLineItem/ChartLegendLineItem';
import type { ChartLegendSeries } from './chart-legend-line.types';

export interface ChartLegendLineProps {
  /** One entry per chart series, in the chart's series order. */
  series: ChartLegendSeries[];
  /**
   * `lines` (default): one line per series, a dot, the name and the figure, wrapping at the card's top right.
   * `figure`: a single-series card's total, the label above the figure (28 / 700), no tile; only the first series shows.
   */
  variant?: 'lines' | 'figure';
  className?: string;
  testId?: string;
}

/**
 * The design language's chart legend (sweep batch 2, P16; boards SWP-15 and SWP-16): it replaces Vanguard's big legend
 * under a chart. Render it only while the design language is on (`useHasDesignLanguageAttribute()`); with the switch
 * off each chart keeps its own legend.
 */
export const ChartLegendLine = (props: ChartLegendLineProps) => {
  const { series, variant = 'lines', className, testId = 'chart-legend-line' } = props;

  if (variant === 'figure') {
    const firstSeries = series[0];
    if (!firstSeries) {
      return null;
    }
    return <ChartLegendFigure series={firstSeries} className={className} testId={testId} />;
  }

  return (
    <ul data-slot="chart-legend-line" data-testid={testId} className={classNames(styles.lines, className)}>
      {series.map((seriesEntry) => (
        <ChartLegendLineItem key={seriesEntry.key} series={seriesEntry} testId={`${testId}-${seriesEntry.key}`} />
      ))}
    </ul>
  );
};
