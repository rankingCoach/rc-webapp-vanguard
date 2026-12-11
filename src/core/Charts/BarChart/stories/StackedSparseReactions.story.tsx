import { expect, within } from 'storybook/test';
import { Story } from './_BarChart.default';
import { StackedEngagementWeek } from './StackedEngagementWeek.story';
import { sparseReactionSeries, sparseReactionTopSegments } from './shared/bar-chart-fixtures';
import { expectRoundedColumnTops, expectStackTopsClip } from './shared/test-helpers';

export const StackedSparseReactions: Story = {
  args: {
    ...StackedEngagementWeek.args,
    series: sparseReactionSeries,
    categories: ['Dec 1', 'Dec 2', 'Dec 3'],
    bigLegendProps: { currentNumber: 22 },
    testId: 'bar-chart-stacked-sparse-reactions',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('bar-chart-stacked-sparse-reactions')).toBeInTheDocument();
    await expectStackTopsClip(canvasElement, { columns: 3, seriesCount: 6 });
    await expectRoundedColumnTops(canvasElement, sparseReactionTopSegments);
  },
};
