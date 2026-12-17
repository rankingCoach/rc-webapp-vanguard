import { budgetSeries, defaultProps, expectLegendFontFollowsPage, Story } from './_LineChartLegend.default';

export const DefaultLegend: Story = {
  args: {
    ...defaultProps,
  },
  play: async ({ canvasElement }) => {
    await expectLegendFontFollowsPage(canvasElement, budgetSeries.length);
  },
};
