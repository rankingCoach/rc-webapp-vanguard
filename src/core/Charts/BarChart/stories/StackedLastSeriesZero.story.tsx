import { expect, within } from 'storybook/test';
import { Story } from './_BarChart.default';
import { lastSeriesZeroSeries } from './shared/bar-chart-fixtures';
import { expectRoundedColumnTops, expectStackTopsClip } from './shared/test-helpers';

export const StackedLastSeriesZero: Story = {
  args: {
    series: lastSeriesZeroSeries,
    categories: ['Mon', 'Tue', 'Wed'],
    isStacked: true,
    showLegend: true,
    chartTitle: 'Engagement',
    customLegendItems: [],
    height: '260px',
    testId: 'bar-chart-stacked-last-zero',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('bar-chart-stacked-last-zero')).toBeInTheDocument();
    await expectStackTopsClip(canvasElement, { columns: 3, seriesCount: 3 });
    await expectRoundedColumnTops(canvasElement, [
      { series: 1, category: 0 },
      { series: 1, category: 1 },
      { series: 1, category: 2 },
    ]);
  },
};
