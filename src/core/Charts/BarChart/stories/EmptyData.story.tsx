import { expect, within } from 'storybook/test';
import { Story } from './_BarChart.default';

export const EmptyData: Story = {
  args: {
    series: [{ name: 'a', data: [] }],
    categories: [],
    showLegend: false,
    customLegendItems: [],
    height: '260px',
    testId: 'bar-chart-empty-data',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('bar-chart-empty-data')).toBeInTheDocument();
  },
};
