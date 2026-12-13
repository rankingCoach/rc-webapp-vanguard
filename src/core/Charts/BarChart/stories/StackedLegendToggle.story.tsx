import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Story } from './_BarChart.default';
import { StackedSparseReactions } from './StackedSparseReactions.story';
import { sparseReactionSeries, sparseReactionTopSegments } from './shared/bar-chart-fixtures';
import { expectNoStackTopsClip, expectRoundedColumnTops, expectStackTopsClip } from './shared/test-helpers';

export const StackedLegendToggle: Story = {
  args: {
    ...StackedSparseReactions.args,
    testId: 'bar-chart-stacked-legend-toggle',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('bar-chart-stacked-legend-toggle')).toBeInTheDocument();
    await expectStackTopsClip(canvasElement, { columns: 3, seriesCount: 6 });
    await expectRoundedColumnTops(canvasElement, sparseReactionTopSegments);

    await userEvent.click(canvas.getByText('Love'));
    await expectStackTopsClip(canvasElement, { columns: 3, seriesCount: 6 });
    await expectRoundedColumnTops(canvasElement, [
      { series: 0, category: 0 },
      { series: 0, category: 1 },
      { series: 0, category: 2 },
    ]);

    for (const { name } of sparseReactionSeries.filter((reaction) => reaction.name !== 'Love')) {
      await userEvent.click(canvas.getByText(name));
    }
    await expectNoStackTopsClip(canvasElement, { seriesCount: 6 });
    await waitFor(() => {
      const bars = Array.from(canvasElement.querySelectorAll<SVGGraphicsElement>('.apexcharts-bar-area'));
      expect(bars.filter((bar) => bar.getBBox().height > 0)).toHaveLength(0);
    });

    for (const { name } of sparseReactionSeries) {
      await userEvent.click(canvas.getByText(name));
    }
    await expectStackTopsClip(canvasElement, { columns: 3, seriesCount: 6 });
    await expectRoundedColumnTops(canvasElement, sparseReactionTopSegments);
  },
};
