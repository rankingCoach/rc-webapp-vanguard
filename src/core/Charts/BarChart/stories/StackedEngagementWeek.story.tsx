import { expect, within } from 'storybook/test';
import { Story } from './_BarChart.default';
import { buildJulyLabels, buildReactionSeries } from './shared/bar-chart-fixtures';

export const StackedEngagementWeek: Story = {
  args: {
    series: buildReactionSeries(7),
    categories: buildJulyLabels(7),
    isStacked: true,
    integerYAxis: true,
    xaxisTickAmount: 8,
    showLegend: true,
    customLegendItems: [],
    chartTitle: 'Total post engagements',
    bigLegendProps: { currentNumber: 1240, previousNumber: 1180, showPercentage: true },
    testId: 'bar-chart-stacked-engagement-week',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('bar-chart-stacked-engagement-week')).toBeInTheDocument();
  },
};
