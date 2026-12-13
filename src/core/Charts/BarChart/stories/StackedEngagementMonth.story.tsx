import { expect, waitFor } from 'storybook/test';
import { Story } from './_BarChart.default';
import { buildJulyLabels, buildReactionSeries } from './shared/bar-chart-fixtures';
import { expectHeaderAbovePlot, expectShownXAxisLabelCountAndNoRotation, getYAxisLabels } from './shared/test-helpers';

export const StackedEngagementMonth: Story = {
  args: {
    series: buildReactionSeries(31),
    categories: buildJulyLabels(31),
    isStacked: true,
    integerYAxis: true,
    xaxisTickAmount: 8,
    showLegend: true,
    customLegendItems: [],
    chartTitle: 'Total post engagements',
    bigLegendProps: { currentNumber: 5320, previousNumber: 4870, showPercentage: true },
    testId: 'bar-chart-stacked-engagement-month',
  },
  play: async ({ canvasElement }) => {
    await expectShownXAxisLabelCountAndNoRotation(canvasElement, { min: 8, max: 11 });
    await waitFor(() => {
      const yLabels = getYAxisLabels(canvasElement);
      expect(yLabels.length).toBeGreaterThanOrEqual(2);
      for (const label of yLabels) {
        expect(label).toMatch(/^\d+$/);
      }
    });
    await expectHeaderAbovePlot(canvasElement);
  },
};
