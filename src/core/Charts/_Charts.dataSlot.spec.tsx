import { render } from '@test-utils/test-utils';
import { IconNames } from '@vanguard/Icon/IconNames';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { AreaChart } from './AreaChart/AreaChart';
import { BarChart } from './BarChart/BarChart';
import { BigLegend } from './BigLegend/BigLegend';
import { BigLegendItem } from './BigLegend/BigLegendItem/BigLegendItem';
import { ChartsPlaceholder } from './ChartsPlaceholder/ChartsPlaceholder';
import { ChartTabs } from './ChartTabs/ChartTabs';
import { DonutChartDirectories } from './DonutChart/Custom/DonutChartDirectories/DonutChartDirectories';
import { DonutChartStatistics } from './DonutChart/Custom/DonutChartStatistics/DonutChartStatistics';
import { DonutChart } from './DonutChart/DonutChart';
import { HSBChart } from './HSBChart/HSBChart';
import { LineChartBase } from './LineChart/LineChart';

// apexcharts cannot lay out in jsdom; the contract under test is Vanguard's own root DOM around the chart.
vi.mock('react-apexcharts', () => ({ default: () => null }));

const slot = (container: HTMLElement, name: string) =>
  container.querySelector(`[data-slot="${name}"]`) as HTMLElement | null;

describe('Charts data-slot contract', () => {
  it('slots each chart root', () => {
    const roots: [string, React.ReactElement][] = [
      ['area-chart', <AreaChart key={'a'} series={[{ name: 'a', data: [1, 2] }]} />],
      [
        'bar-chart',
        <BarChart
          key={'b'}
          series={[{ name: 'a', data: [1, 2] }]}
          categories={['x', 'y']}
          showLegend={false}
          customLegendItems={[]}
        />,
      ],
      ['big-legend', <BigLegend key={'c'} bigLegendData={[{ currentNumber: 1 }]} />],
      ['big-legend-item', <BigLegendItem key={'d'} currentNumber={1} />],
      ['charts-placeholder', <ChartsPlaceholder key={'e'} />],
      ['donut-chart', <DonutChart key={'f'} series={[1, 2]} />],
      ['donut-chart-directories', <DonutChartDirectories key={'g'} series={[1, 2]} />],
      [
        'hsb-chart',
        <HSBChart key={'h'} series={[{ name: 'a', data: [1, 2], color: 'red' }]} categories={['x', 'y']} />,
      ],
      ['line-chart', <LineChartBase key={'i'} series={[{ name: 'a', data: [[1, 2]] }]} />],
    ];
    for (const [name, element] of roots) {
      const { container, unmount } = render(element);
      expect(slot(container, name)?.tagName, name).toBe('DIV');
      expect(container.firstElementChild, name).toBe(slot(container, name));
      unmount();
    }
  });

  it('DonutChartStatistics keeps the DonutChart-owned root slot', () => {
    const { container } = render(
      <DonutChartStatistics series={[1, 2]} badgeText={['a', 'b']} total={3} totalBadgeText={'t'} />,
    );
    expect(slot(container, 'donut-chart-statistics')).toBeNull();
    expect(slot(container, 'donut-chart')?.tagName).toBe('DIV');
  });

  it('slots ChartTabs and its tabs, with selected as state', () => {
    const { container } = render(
      <ChartTabs
        tabs={[
          { name: 'One', icon: IconNames.add },
          { name: 'Two', icon: IconNames.add, defaultSelected: true },
        ]}
      />,
    );
    expect(slot(container, 'chart-tabs')?.tagName).toBe('DIV');
    const tabs = Array.from(container.querySelectorAll('[data-slot="chart-tabs-tab"]'));
    expect(tabs).toHaveLength(2);
    expect(tabs.map((tab) => tab.hasAttribute('data-selected'))).toEqual([false, true]);
  });
});
