import { expect, waitFor, within } from 'storybook/test';
import { Story } from './_BarChart.default';
import { getYAxisLabels } from './shared/test-helpers';

export const IntegerAxisMaxOne: Story = {
  args: {
    series: [{ name: 'a', data: [1, 0, 1] }],
    categories: ['Mon', 'Tue', 'Wed'],
    integerYAxis: true,
    showLegend: false,
    customLegendItems: [],
    height: '260px',
    testId: 'bar-chart-integer-axis-max-one',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('bar-chart-integer-axis-max-one')).toBeInTheDocument();
    await waitFor(() => expect(getYAxisLabels(canvasElement)).toEqual(['0', '1']));
  },
};
