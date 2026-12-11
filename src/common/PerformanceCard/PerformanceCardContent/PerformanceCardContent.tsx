import React from 'react';
import styles from './PerformanceCardContent.module.scss';
import { ChartLegendLine } from '@common/ChartLegendLine/ChartLegendLine';
import { AccentPill } from '@common/DesignLanguageAccent';
import { LineChart } from '@common/LineChart/LineChart';
import { useDesignLanguageLineChartOptions } from '@custom-hooks/use-design-language-line-chart-options';
import { useFormatNumberInLocale } from '@custom-hooks/use-format-number-in-locale';
import { DESIGN_LANGUAGE_LINE_CHART_Y_AXIS } from '@helpers/design-language-line-chart-options';
import { PerformanceCardItem } from '../PerformanceCard';
import { PerformanceCardFooter } from './PerformanceCardFooter/PerformanceCardFooter';
import { PerformanceCardLinks } from './PerformanceCardLinks/PerformanceCardLinks';

export interface PerformanceCardContentProps {
  item: PerformanceCardItem;
  /** The link with the most clicks of the list: the accent pill "Best result" under its total (GST-33, SWP-16). */
  isBestResult?: boolean;
  isEmailRender?: boolean;
}

/**
 * A link performance card under the design language (SWP-16): the post text and the two links at the left, the clicks
 * chart (one line in the accent, P15), the total as the figure of P16 at the right, the footer under a hairline (the
 * quiet link at the left, "Created on" at the right). Stacks on narrow widths as today.
 */
export const PerformanceCardContent = (props: PerformanceCardContentProps) => {
  const { item, isBestResult = false, isEmailRender = false } = props;
  const { id, performance, performanceTotal } = item;
  const { format } = useFormatNumberInLocale();
  const chartOptions = useDesignLanguageLineChartOptions(performance?.length ?? 0);
  const allZero = performance?.every(([, value]) => !value);

  return (
    <div data-testid={`PerformanceCard_${id}`} className={styles.card}>
      <div className={styles.top}>
        <PerformanceCardLinks item={item} />
        <div className={styles.chart}>
          <LineChart
            series={[{ name: 'Clicks', data: performance ?? [] }]}
            colors={['--sc-charts-01']}
            showLegend={false}
            height={'176px'}
            width={'100%'}
            showBigLegend={false}
            showChartHeader={false}
            options={{
              ...chartOptions,
              yaxis: {
                ...DESIGN_LANGUAGE_LINE_CHART_Y_AXIS,
                forceNiceScale: true,
                min: 0,
                ...(allZero ? { max: 1 } : {}),
              },
            }}
          />
        </div>
        <div className={styles.total}>
          <ChartLegendLine
            variant={'figure'}
            testId={'performance-card-total'}
            series={[{ key: 'clicks', label: 'Clicks', value: format(performanceTotal ?? 0, 0) }]}
          />
          {isBestResult && <AccentPill kind={'bestResult'} testId={'link-performance-best-result'} />}
        </div>
      </div>
      <PerformanceCardFooter item={item} isEmailRender={isEmailRender} />
    </div>
  );
};
