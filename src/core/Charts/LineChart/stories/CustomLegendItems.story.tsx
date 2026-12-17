import { expect, within } from 'storybook/test';
import { budgetSeries, defaultProps, expectLegendFontFollowsPage, Story } from './_LineChartLegend.default';

export const CustomLegendItems: Story = {
  args: {
    ...defaultProps,
    customLegendItems: [
      ['Daily used budget', 'Average {avg} per day'],
      ['Daily configured budget', '{budget} per day'],
    ],
    replacements: { avg: '29,94 RON', budget: '30,00 RON' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expectLegendFontFollowsPage(canvasElement, budgetSeries.length);

    const usedTotal = await canvas.findByTestId('legendTotalValue0');
    const configuredTotal = await canvas.findByTestId('legendTotalValue1');
    await expect(usedTotal.parentElement!.firstChild!.textContent).toBe('Daily used budget');
    await expect(usedTotal.textContent).toBe('Average 29,94 RON per day');
    await expect(configuredTotal.parentElement!.firstChild!.textContent).toBe('Daily configured budget');
    await expect(configuredTotal.textContent).toBe('30,00 RON per day');
  },
};
