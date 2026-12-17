import { StoryObj } from '@storybook/react';
import { LineChartBase, LineChartBaseProps, lineChartBaseSeriesType } from '@vanguard/Charts/LineChart/LineChart';
import { expect, within } from 'storybook/test';

export type Story = StoryObj<typeof LineChartBase>;

export const budgetSeries: lineChartBaseSeriesType[] = [
  {
    name: 'Used',
    data: [
      [1735776000000, 28],
      [1735862400000, 30],
      [1735948800000, 29],
      [1736035200000, 31],
      [1736121600000, 30],
    ],
  },
  {
    name: 'Configured',
    data: [
      [1735776000000, 30],
      [1735862400000, 30],
      [1735948800000, 30],
      [1736035200000, 30],
      [1736121600000, 30],
    ],
  },
];

export const defaultProps: LineChartBaseProps = {
  series: budgetSeries,
  chartTitle: 'Budget history',
  showLegend: true,
  isLoading: false,
  showBigLegend: true,
  showChartHeader: true,
};

export const expectLegendFontFollowsPage = async (canvasElement: HTMLElement, seriesCount: number): Promise<void> => {
  const canvas = within(canvasElement);
  const pageFont = getComputedStyle(canvasElement).fontFamily;

  for (let index = 0; index < seriesCount; index++) {
    const totalValue = await canvas.findByTestId(`legendTotalValue${index}`);
    const legendText = totalValue.parentElement!;

    await expect(legendText).toHaveClass('apexcharts-legend-text');
    await expect(getComputedStyle(legendText).fontFamily).toBe(pageFont);
  }

  // Apex axis labels have no testid or role: class query, scoped to the canvas
  const axisLabels = canvasElement.querySelectorAll('.apexcharts-xaxis-label, .apexcharts-yaxis-label');
  await expect(axisLabels.length).toBeGreaterThan(0);
  for (const label of axisLabels) {
    await expect(getComputedStyle(label).fontFamily).toBe(pageFont);
  }
};
