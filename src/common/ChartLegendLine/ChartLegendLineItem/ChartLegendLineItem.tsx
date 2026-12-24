import styles from '../ChartLegendLine.module.scss';
import { TEXT_INK, TEXT_INK_LIGHT } from '@helpers/text-ink';
import { withChartSeriesFallback } from '@vanguard/Charts/chart-series-colors';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import type { CSSProperties } from 'react';
import type { ChartLegendSeries } from '../chart-legend-line.types';

export interface ChartLegendLineItemProps {
  series: ChartLegendSeries;
  testId: string;
}

/** One series of the legend line: an 8 px dot in the series colour, the name, the figure. */
export const ChartLegendLineItem = (props: ChartLegendLineItemProps) => {
  const { series, testId } = props;
  const { label, labelReplacements, translateLabel = true, value, color } = series;
  // the colour is data (the series), so it travels as a custom property, not as a class
  const dotStyle = { '--chart-legend-dot': withChartSeriesFallback(color ?? 'var(--sc-charts-01)') } as CSSProperties;

  return (
    <li data-slot="chart-legend-line-item" data-testid={testId} className={styles.item}>
      <span className={styles.dot} style={dotStyle} aria-hidden={true} />
      <Text
        type={TextTypes.textCaption}
        fontWeight={FontWeights.regular}
        color={TEXT_INK_LIGHT}
        translate={translateLabel}
        replacements={labelReplacements}
      >
        {label}
      </Text>
      <Text
        type={TextTypes.textHelp}
        fontWeight={FontWeights.bold}
        color={TEXT_INK}
        className={styles.value}
        translate={false}
        testId={`${testId}-value`}
      >
        {value}
      </Text>
    </li>
  );
};
