import { expect, waitFor, within } from 'storybook/test';
import { Story } from './_BarChart.default';
import { StackedSparseReactions } from './StackedSparseReactions.story';
import { allZeroReactionSeries } from './shared/bar-chart-fixtures';
import { expectNoStackTopsClip } from './shared/test-helpers';

export const StackedAllZero: Story = {
  args: {
    ...StackedSparseReactions.args,
    series: allZeroReactionSeries,
    bigLegendProps: { currentNumber: 0 },
    testId: 'bar-chart-stacked-all-zero',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('bar-chart-stacked-all-zero')).toBeInTheDocument();
    await waitFor(() => expect(canvasElement.querySelectorAll('.apexcharts-bar-area')).toHaveLength(18));
    await expectNoStackTopsClip(canvasElement, { seriesCount: 6 });
  },
};
