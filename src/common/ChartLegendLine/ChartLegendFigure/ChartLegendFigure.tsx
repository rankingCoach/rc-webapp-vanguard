import styles from '../ChartLegendLine.module.scss';
import { classNames } from '@helpers/classNames';
import { TEXT_INK, TEXT_INK_LIGHT } from '@helpers/text-ink';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import type { ChartLegendSeries } from '../chart-legend-line.types';

export interface ChartLegendFigureProps {
  series: ChartLegendSeries;
  className?: string;
  testId: string;
}

/** A single-series card's total: the label above the figure (28 / 700), no tile and no dot. */
export const ChartLegendFigure = (props: ChartLegendFigureProps) => {
  const { series, className, testId } = props;
  const { label, labelReplacements, translateLabel = true, value } = series;

  return (
    <div data-slot="chart-legend-figure" data-testid={testId} className={classNames(styles.figure, className)}>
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
        type={TextTypes.heading4}
        role="presentation"
        fontWeight={FontWeights.bold}
        color={TEXT_INK}
        className={styles.figureValue}
        translate={false}
        testId={`${testId}-value`}
      >
        {value}
      </Text>
    </div>
  );
};
