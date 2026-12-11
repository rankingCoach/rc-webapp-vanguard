import React from 'react';
import { BigLegendItem } from '@vanguard/Charts/BigLegend/BigLegendItem/BigLegendItem';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { abbreviateNumber } from '@helpers/round-number';
import { LineChart } from '@common/LineChart/LineChart';
import { PerformanceCardProps } from '@common/PerformanceCard/PerformanceCard';
import styles from './PerformanceCardChartData.module.scss';

export const PerformanceCardChartData = (props: PerformanceCardProps) => {
  const { item } = props;
  const { performance, performanceTotal } = item;
  const allZero = performance?.every(([_, val]) => !val);

  /**
   * Return view
   * ---
   */
  return (
    <ComponentContainer className={styles.rightSide}>
      <div className={styles.chart}>
        <LineChart
          series={[
            {
              name: 'Clicks',
              data: performance ?? [],
            },
          ]}
          showLegend={false}
          height={'176px'}
          width={'100%'}
          showBigLegend={false}
          showChartHeader={false}
          options={{
            yaxis: {
              forceNiceScale: true,
              min: 0,
              ...(allZero ? { max: 1 } : {}),
              opposite: true,
              labels: {
                formatter: function (val) {
                  return abbreviateNumber(val);
                },
              },
            },
          }}
        />
      </div>
      <BigLegendItem currentNumber={performanceTotal ?? 0} topTitle={'Clicks'} roundNumbers={true} />
    </ComponentContainer>
  );
};
