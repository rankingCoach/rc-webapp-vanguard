import React from "react";
import { Story, defaultProps, testCategories, testSeries } from "./_HSBChart.default";
import { within, expect } from "storybook/test";

export const WithApexLegend: Story = {
  args: {
    ...defaultProps,
    showLegend: true,
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);

    // Check that the chart container is rendered
    const chartContainer = canvas.getByTestId("HSBChart_TestId");
    expect(chartContainer).toBeInTheDocument();

    // Check that ApexCharts legend is rendered (it should be in the DOM)
    // The legend is rendered by ApexCharts itself, so we check for the legend container
    const apexLegend = document.querySelector('.apexcharts-legend');
    expect(apexLegend).toBeInTheDocument();

    await step(
      "Legend and axis labels use the page font (Apex class query: no testid or role, names repeat BigLegend)",
      async () => {
        const pageFont = getComputedStyle(canvasElement).fontFamily;
        const legendTexts = canvasElement.querySelectorAll(".apexcharts-legend-text");
        const yAxisLabels = canvasElement.querySelectorAll(".apexcharts-yaxis-label");
        const xAxisLabels = canvasElement.querySelectorAll(".apexcharts-xaxis-label");

        await expect(legendTexts.length).toBe(testSeries.length);
        await expect(yAxisLabels.length).toBe(testCategories.length);
        await expect(xAxisLabels.length).toBeGreaterThan(0);
        for (const node of [...legendTexts, ...yAxisLabels, ...xAxisLabels]) {
          await expect(getComputedStyle(node).fontFamily).toBe(pageFont);
        }
      },
    );
  },
};