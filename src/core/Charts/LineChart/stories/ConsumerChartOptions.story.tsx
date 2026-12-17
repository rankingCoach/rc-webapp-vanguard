import { budgetSeries, defaultProps, expectLegendFontFollowsPage, Story } from './_LineChartLegend.default';

export const ConsumerChartOptions: Story = {
  args: {
    ...defaultProps,
    options: { chart: { toolbar: { show: false } } },
  },
  play: async ({ canvasElement }) => {
    await expectLegendFontFollowsPage(canvasElement, budgetSeries.length);
  },
};
