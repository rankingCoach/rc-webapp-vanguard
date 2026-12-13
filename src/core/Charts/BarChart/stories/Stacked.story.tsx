import { expect, waitFor, within } from 'storybook/test';
import { Story } from './_BarChart.default';
import { stackedSeries } from './shared/bar-chart-fixtures';

export const Stacked: Story = {
  args: {
    series: stackedSeries,
    categories: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    isStacked: true,
    showLegend: true,
    chartTitle: 'Engagement',
    customLegendItems: [],
    height: '260px',
    testId: 'bar-chart-stacked',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('bar-chart-stacked')).toBeInTheDocument();
    await waitFor(() => expect(canvasElement.querySelectorAll('.apexcharts-bar-area')).toHaveLength(15));
  },
};
