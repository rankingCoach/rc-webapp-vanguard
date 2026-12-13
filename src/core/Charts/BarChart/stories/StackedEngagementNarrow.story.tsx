import { Story } from './_BarChart.default';
import { StackedEngagementMonth } from './StackedEngagementMonth.story';
import { expectShownXAxisLabelCountAndNoRotation } from './shared/test-helpers';

export const StackedEngagementNarrow: Story = {
  args: {
    ...StackedEngagementMonth.args,
    containerWidth: '358px',
    xaxisTickAmount: 4,
    testId: 'bar-chart-stacked-engagement-narrow',
  },
  play: async ({ canvasElement }) => {
    await expectShownXAxisLabelCountAndNoRotation(canvasElement, { min: 1, max: 6 });
  },
};
