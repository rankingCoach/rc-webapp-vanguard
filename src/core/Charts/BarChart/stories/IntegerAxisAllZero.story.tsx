import { expect, waitFor, within } from 'storybook/test';
import { Story } from './_BarChart.default';
import { getYAxisLabels } from './shared/test-helpers';

export const IntegerAxisAllZero: Story = {
  args: {
    series: [{ name: 'a', data: [0, 0, 0] }],
    categories: ['Mon', 'Tue', 'Wed'],
    integerYAxis: true,
    showLegend: false,
    customLegendItems: [],
    height: '260px',
    testId: 'bar-chart-integer-axis-all-zero',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('bar-chart-integer-axis-all-zero')).toBeInTheDocument();
    await waitFor(() => expect(getYAxisLabels(canvasElement)).toEqual(['0', '1', '2', '3', '4']));
  },
};
