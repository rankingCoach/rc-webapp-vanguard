import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { ChartLegendLine, type ChartLegendLineProps } from './ChartLegendLine';

type Story = StoryObj<typeof ChartLegendLine>;

const meta = SbDecorator({
  title: 'BuildingBlocks/ChartLegendLine',
  component: ChartLegendLine,
  opts: { fullScreen: true },
});
export default { ...meta };

/** The reach card of Social Media › Insights (SWP-15): two series, the dot in the series colour. */
const reachSeries: ChartLegendLineProps['series'] = [
  { key: 'facebook', label: 'Facebook reach', value: '820', color: 'var(--sc-charts-01)' },
  { key: 'instagram', label: 'Instagram reach', value: '1.284', color: 'var(--sc-charts-02)' },
];

/** The followers card: three series that wrap on a narrow card. */
const followerSeries: ChartLegendLineProps['series'] = [
  { key: 'facebook-new', label: 'Facebook new followers', value: '18', color: 'var(--sc-charts-01)' },
  { key: 'facebook-lost', label: 'Facebook lost followers', value: '3', color: 'var(--sc-charts-03)' },
  { key: 'instagram-new', label: 'Instagram new followers', value: '31', color: 'var(--sc-charts-02)' },
];

/** A link card of Link performance (SWP-16): one series, the total as the figure. */
const clicksSeries: ChartLegendLineProps['series'] = [{ key: 'clicks', label: 'Clicks', value: '1.482' }];

const renderInCard = (args: ChartLegendLineProps, width = 720) => (
  <div style={{ padding: 32, maxWidth: width, width: '100%', alignSelf: 'flex-start', boxSizing: 'border-box' }}>
    <SurfaceCard padded>
      <ChartLegendLine {...args} />
    </SurfaceCard>
  </div>
);

/** One line per series at the card's top right. */
export const Lines: Story = {
  render: () => renderInCard({ series: reachSeries, testId: 'engagement-insights-chart-reach-legend' }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const legend = await canvas.findByTestId('engagement-insights-chart-reach-legend');
    await expect(canvas.getByTestId('engagement-insights-chart-reach-legend-instagram-value')).toHaveTextContent(
      '1.284',
    );
    await expectClassicPaint(legend, 'lines');
  },
};

/** A narrow card: three series wrap onto a second line. */
export const LinesWrap: Story = {
  render: () => renderInCard({ series: followerSeries }, 360),
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('chart-legend-line-facebook-lost')).toBeInTheDocument();
  },
};

/** A single-series card's total, the label above the 28 px figure. */
export const Figure: Story = {
  render: () => renderInCard({ series: clicksSeries, variant: 'figure', testId: 'performance-card-total' }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('performance-card-total-value')).toHaveTextContent('1.482');
    await expectClassicPaint(canvas.getByTestId('performance-card-total'), 'figure');
  },
};
