import { useFormatDateBasedOnLocale } from '@custom-hooks/use-format-date-based-on-locale';
import {
  type BigLegendDataTypeBase as BigLegendDataType,
  LineChartBase,
  type LineChartBaseProps,
  type lineChartBaseSeriesType as lineChartSeriesType,
} from '@vanguard/Charts/LineChart/LineChart';
import React from 'react';

export type LineChartProps = LineChartBaseProps;

export const LineChart = (props: LineChartProps) => {
  const formatDateBasedOnLocale = useFormatDateBasedOnLocale();

  const {
    tooltipDateFormatter = (date) => formatDateBasedOnLocale(date, 'date'),
    labelDateFormatter = (date) => formatDateBasedOnLocale(date, 'date-line-chart-xaxis'),
    ...rest
  } = props;

  return (
    <LineChartBase {...rest} tooltipDateFormatter={tooltipDateFormatter} labelDateFormatter={labelDateFormatter} />
  );
};

export type { BigLegendDataType, lineChartSeriesType };
